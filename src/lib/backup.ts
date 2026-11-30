import { db, getSettings, updateSettings, upgradeLegacySettings } from '../db'
import type { DailyEntry, LegacyDailyEntry, LegacySettings, Medication } from '../db/types'
import { decryptJSON, encryptJSON, encryptJSONWithKey, isEncryptedPayload, sha256Hex, type BackupKey } from './crypto'
import { DEVICE_ONLY_SETTINGS, sanitizeBackup, type DeviceChoices } from './backupSanitize'
import { getLook, setLook } from './look'
import { isEarlyAccess, setEarlyAccess } from './earlyAccess'
import { loadLock } from './pinLockStore'
import { createLegacyConverter, sameName } from './medications'

// v1: entries carry medication names as free text (LegacyDailyEntry).
// v2: adds the medication registry; entries carry intakes pointing at it.
interface BackupBundle {
  version: 1 | 2
  exportedAt: string
  entries: LegacyDailyEntry[]
  medications?: Medication[]
  /** Settings exported before app schema v4 hold a single `childIllness`. */
  settings?: LegacySettings
  /** Since 0.20: the look and the early access, kept outside the database on the device. */
  device?: DeviceChoices
}

async function buildBackupBundle(): Promise<BackupBundle> {
  const [entries, medications, settings] = await Promise.all([
    db.entries.toArray(),
    db.medications.toArray(),
    getSettings(),
  ])
  // Everything comes back after a reinstall, except where copies go from this device, the day's forecast and today's full form
  // (DEVICE_ONLY_SETTINGS). The image for relatives keeps only its key and link, so that their OUCH Duo still works afterwards.
  const portable: Record<string, unknown> = { ...settings }
  for (const key of DEVICE_ONLY_SETTINGS) delete portable[key]
  portable.weatherShare = settings.weatherShare?.key ? { key: settings.weatherShare.key, link: settings.weatherShare.link } : undefined
  const provider = settings.autoBackup?.provider
  const device: DeviceChoices = {
    look: getLook(),
    earlyAccess: isEarlyAccess(),
    autoBackup: provider === 'dropbox' || provider === 'webdav' ? provider : undefined,
    lock: loadLock() ? true : undefined,
  }
  return { version: 2, exportedAt: new Date().toISOString(), entries, medications, settings: portable as LegacySettings, device }
}

export async function exportEncryptedBackup(password: string): Promise<Blob> {
  const payload = await encryptJSON(await buildBackupBundle(), password)
  return new Blob([JSON.stringify(payload)], { type: 'application/json' })
}

/** A copy for automatic backups: same file as `exportEncryptedBackup`, made
 * with the key the device keeps. `sha256` is of `text`, the exact bytes to
 * send, so that what comes back can be compared with it. */
export async function exportBackupWithKey(
  backupKey: BackupKey
): Promise<{ text: string; bytes: number; sha256: string }> {
  const text = JSON.stringify(await encryptJSONWithKey(await buildBackupBundle(), backupKey))
  return { text, bytes: new TextEncoder().encode(text).length, sha256: await sha256Hex(text) }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Not at once: some mobile browsers start reading the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

type ImportMode = 'merge' | 'replace'

/** A real backup is a few hundred KB; this only stops a huge file from being
 * read into memory. */
const MAX_BACKUP_BYTES = 25 * 1024 * 1024

interface ImportResult {
  imported: number
  skipped: number
  /** What the file says of the device it was made on (see DeviceChoices); undefined for a file from before 0.20. */
  device?: DeviceChoices
}

/**
 * merge: entries are upserted by date (imported data wins on conflict — this
 *   is meant for restoring onto a fresh device or reconciling two devices).
 * replace: existing entries are wiped first.
 */
export async function importEncryptedBackup(
  file: File,
  password: string,
  mode: ImportMode,
  messages: { invalidFile: string; invalidBackup: string; fileTooLarge: string },
  /** From the welcome screen: the setup stays open (its last screen says what is left to do), so « setup done » is not restored yet. */
  options: { keepSetupOpen?: boolean } = {}
): Promise<ImportResult> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error(messages.fileTooLarge)
  let payload: unknown
  try {
    payload = JSON.parse(await file.text())
  } catch {
    throw new Error(messages.invalidFile)
  }
  if (!isEncryptedPayload(payload)) throw new Error(messages.invalidFile)
  // Decrypted content is not trusted either: it is rebuilt field by field.
  const bundle = sanitizeBackup(await decryptJSON<unknown>(payload, password))
  if (!bundle) throw new Error(messages.invalidBackup)

  let imported = 0
  let skipped = bundle.skipped

  await db.transaction('rw', db.entries, db.medications, async () => {
    if (mode === 'replace') {
      await db.entries.clear()
      await db.medications.clear()
    }

    // Medications first, so intakes can be pointed at the right ones. The
    // same id wins as imported (like entries); a same-named medication made
    // separately on this device keeps its id, and imported intakes are
    // remapped to it.
    const idMap = new Map<string, string>()
    const local = await db.medications.toArray()
    for (const med of bundle.medications) {
      const sameId = local.find((m) => m.id === med.id)
      const namesake = sameId ? undefined : local.find((m) => sameName(m.name, med.name))
      if (namesake) {
        idMap.set(med.id, namesake.id)
        // A description beats none: adopt it, under the local id.
        if (namesake.regimen === 'unspecified' && med.regimen !== 'unspecified') {
          const adopted = { ...med, id: namesake.id }
          await db.medications.put(adopted)
          local[local.indexOf(namesake)] = adopted
        }
      } else {
        await db.medications.put(med)
        if (!sameId) local.push(med)
      }
    }
    const legacy = createLegacyConverter(local)

    for (const entry of [...bundle.entries].sort((a, b) => a.date.localeCompare(b.date))) {
      const existing = await db.entries.where('date').equals(entry.date).first()
      const { medications: legacyNames, ...rest } = entry
      if (legacyNames) rest.intakes = legacy.intakesFor(legacyNames, entry.date)
      else if (rest.intakes) rest.intakes = rest.intakes.map((i) => ({ ...i, medicationId: idMap.get(i.medicationId) ?? i.medicationId }))
      if (existing) {
        await db.entries.update(existing.id!, rest)
      } else {
        await db.entries.add(rest as DailyEntry)
      }
      imported++
    }
    await db.medications.bulkAdd(legacy.created)
  })

  // Merged (not replaced): a backup exported before a setting existed, or
  // from another device, must not erase settings it simply doesn't know about.
  if (bundle.settings) {
    const settings = { ...bundle.settings }
    upgradeLegacySettings(settings)
    // The image for relatives only comes back to a device that shares none: one already shared from here keeps its own link.
    if (settings.weatherShare && (await getSettings()).weatherShare) delete settings.weatherShare
    if (options.keepSetupOpen) {
      delete settings.onboardingDone
      // A whole journal taken back from this file: it is the latest backup (the file holds the date of the one before it).
      if (bundle.exportedAt && bundle.exportedAt > (settings.lastBackupAt ?? 0)) settings.lastBackupAt = bundle.exportedAt
    }
    await updateSettings(settings)
  }
  // The look and the early access, as on the device the backup was made on (early access is only switched on, never off).
  if (bundle.device?.look) setLook(bundle.device.look)
  if (bundle.device?.earlyAccess) setEarlyAccess(true)

  return { imported, skipped, device: bundle.device }
}
