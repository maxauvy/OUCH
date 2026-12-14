import { useEffect, useRef, useState, type ReactNode } from 'react'
import { IconCircleCheckFilled, IconFileCheck, IconFileImport, IconX } from '@tabler/icons-react'
import { getSettings, updateSettings } from '../../db'
import { importEncryptedBackup } from '../../lib/backup'
import type { DeviceChoices } from '../../lib/backupSanitize'
import { copyAsFile, listCopies, type ListedCopy } from '../../lib/autoBackup'
import { beginRedirectLink, beginRestoreLink, providerFor, setUpAutoBackup } from '../../lib/autoBackupRuntime'
import { askWeatherSharePermission } from '../../lib/weatherShareRuntime'
import { loadLock } from '../../lib/pinLockStore'
import { clearRestoreReturn, peekRestoreReturn } from '../../lib/restoreReturn'
import { restoreSteps, type RestoreStep } from '../../lib/restoreSteps'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { useSettings } from '../../hooks/useSettings'
import { AppLogo } from '../ui/AppLogo'
import { LockSheet } from '../settings/LockSheet'
import { PainFaceIcon } from '../simple/Faces'

const FIELD = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }

export interface Restored {
  imported: number
  steps: RestoreStep[]
  /** Kept in memory only, until the setup closes: linking Dropbox again makes the key of the automatic copies from it. */
  password: string
}

function notificationState(): 'default' | 'granted' | 'denied' | 'unsupported' {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
}

/** What is left to do after the journal came back (see lib/restoreSteps.ts). */
async function stepsAfter(device: DeviceChoices | undefined): Promise<RestoreStep[]> {
  return restoreSteps({ device, settings: await getSettings(), notifications: notificationState(), lockSet: !!loadLock() })
}

/** The doors of the welcome screen, in place of the one button: starting, the « Version simple » (three questions a day, with pictures), or
 * taking one's journal back. */
export function WelcomeDoors({ onStart, onSimple, onResume, byDoctor = false }: { onStart: () => void; onSimple: () => void; onResume: () => void; byDoctor?: boolean }) {
  const t = useTranslation()
  const r = t.restore
  const door = (title: string, hint: string, onClick: () => void, main: boolean, picture?: ReactNode) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-14 flex items-center gap-3.5 rounded-[var(--radius-control)] px-4 py-3 text-left"
      style={{ background: 'var(--color-surface)', boxShadow: main ? 'inset 0 0 0 2px var(--color-brand)' : 'inset 0 0 0 1px var(--color-hairline)' }}
    >
      {picture}
      <span className="flex flex-col items-start gap-0.5">
        <span className="text-body font-semibold">{title}</span>
        <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
          {hint}
        </span>
      </span>
    </button>
  )
  return (
    <div role="group" aria-label={r.doorsLabel} className="flex flex-col gap-2">
      {door(r.startTitle, byDoctor ? t.setup.byDoctorStartHint : r.startHint, onStart, true)}
      {door(t.simple.door, byDoctor ? t.setup.byDoctorSimpleHint : t.simple.doorHint, onSimple, false, <PainFaceIcon face={0} size={44} />)}
      {door(r.resumeTitle, r.resumeHint, onResume, false)}
    </div>
  )
}

/** The backup to take back: a file, or the newest Dropbox copy (after a trip to Dropbox to allow it). */
export function RestoreStepView({ heading, onRestored }: { heading: ReactNode; onRestored: (r: Restored) => void }) {
  const t = useTranslation()
  const r = t.restore
  const { intlLocale } = useLocale()
  // Back from Dropbox: the Dropbox source is the one under way.
  const [back] = useState(peekRestoreReturn)
  const [source, setSource] = useState<'file' | 'dropbox'>(back ? 'dropbox' : 'file')
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(back === 'denied' ? r.dropboxDenied : back === 'failed' ? r.dropboxFailed : null)
  const [copies, setCopies] = useState<ListedCopy[] | 'error' | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const linked = back === 'linked'

  useEffect(() => {
    if (back) clearRestoreReturn()
  }, [back])
  useEffect(() => {
    const provider = linked ? providerFor('dropbox') : null
    if (provider) listCopies(provider).then(setCopies, () => setCopies('error'))
  }, [linked])
  const latest = Array.isArray(copies) ? copies[0] : undefined
  // Not linked yet, or linked but nothing to read (an error, another account): the way to Dropbox is offered (again).
  const offerLink = !linked || copies === 'error' || (Array.isArray(copies) && copies.length === 0)

  const messages = { invalidFile: t.backup.invalidFile, invalidBackup: t.backup.invalidBackup, fileTooLarge: t.backup.fileTooLarge }
  async function submit() {
    if (!password) return
    setBusy(true)
    setError(null)
    try {
      const provider = providerFor('dropbox')
      const picked = source === 'file' ? file : latest && provider ? await copyAsFile(provider, latest.name) : null
      if (!picked) return
      const result = await importEncryptedBackup(picked, password, 'merge', messages, { keepSetupOpen: true })
      // Taken back from the Dropbox copies: the copies go on, with the same password (and a first copy of the journal now back).
      if (source === 'dropbox') await setUpAutoBackup('dropbox', password).catch(() => null)
      onRestored({ imported: result.imported, steps: await stepsAfter(result.device), password })
    } catch (e) {
      setError(e instanceof Error ? e.message : t.backup.importGenericError)
    } finally {
      setBusy(false)
    }
  }

  const choice = (value: 'file' | 'dropbox', title: string, hint: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={source === value}
      onClick={() => {
        setSource(value)
        setError(null)
      }}
      className="w-full flex flex-col items-start gap-0.5 rounded-[var(--radius-control)] px-3.5 py-2.5 text-left"
      style={{ background: 'var(--color-input)', boxShadow: source === value ? 'inset 0 0 0 2px var(--color-brand)' : 'inset 0 0 0 1px var(--color-input-ring)' }}
    >
      <span className="text-body font-semibold">{title}</span>
      <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {hint}
      </span>
    </button>
  )
  const passwordField = (
    <input
      type="password"
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      aria-label={r.passwordLabel}
      placeholder={r.passwordLabel}
      autoComplete="current-password"
      className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none"
      style={FIELD}
    />
  )
  const ready = source === 'file' ? !!file : !!latest

  return (
    <div className="flex flex-col gap-3">
      {heading}
      <p className="text-control leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
        {r.intro}
      </p>
      <div role="radiogroup" aria-label={r.sourceLabel} className="flex flex-col gap-2">
        {choice('file', r.fromFile, r.fromFileHint)}
        {choice('dropbox', r.fromDropbox, r.fromDropboxHint)}
      </div>

      {source === 'file' && (
        <>
          {/* The native input is hidden: browsers draw it as a faint "no file chosen" line. */}
          <input ref={fileRef} type="file" accept="application/json,.json" tabIndex={-1} aria-hidden className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {file ? (
            <div className="flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2.5" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }}>
              <IconFileCheck size={20} aria-hidden className="shrink-0" />
              <span className="flex-1 min-w-0 truncate text-control font-medium">{file.name}</span>
              <button
                type="button"
                aria-label={r.removeFile}
                className="shrink-0 rounded-full p-1"
                onClick={() => {
                  setFile(null)
                  if (fileRef.current) fileRef.current.value = ''
                }}
              >
                <IconX size={18} aria-hidden />
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary w-full">
              <IconFileImport size={20} aria-hidden />
              {r.chooseFile}
            </button>
          )}
          {passwordField}
        </>
      )}

      {source === 'dropbox' && (
        <>
          {linked && (
            <p className="text-control font-medium" role="status">
              {copies === null
                ? r.dropboxLoading
                : copies === 'error'
                  ? r.dropboxFailed
                  : latest
                    ? format(r.dropboxLatest, { date: latest.at.toLocaleString(intlLocale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) })
                    : r.dropboxEmpty}
            </p>
          )}
          {latest && passwordField}
          {offerLink && (
            <>
              <button type="button" onClick={() => void beginRestoreLink()} className="btn-secondary w-full">
                {r.connectDropbox}
              </button>
              <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
                {r.connectHint}
              </p>
            </>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-caption font-medium">
          {error}
        </p>
      )}
      {(source === 'file' || latest) && (
        <button type="button" disabled={busy || !ready || !password} onClick={() => void submit()} className="btn-primary w-full">
          {busy ? r.busy : r.submit}
        </button>
      )}
    </div>
  )
}

/** « Te revoilà »: what came back, and a button for each thing left to do on this phone. */
export function RestoredView({ heading, restored, onWebdav }: { heading: (text: string) => ReactNode; restored: Restored; onWebdav: () => void }) {
  const r = useTranslation().restore
  const language = useLanguage()
  const settings = useSettings()
  const [done, setDone] = useState<string[]>([])
  const [lockOpen, setLockOpen] = useState(false)
  const mark = (kind: string) => setDone((d) => [...d, kind])
  const name = settings.displayName?.trim()

  // The trips to Dropbox leave the app: the setup is over by then, so the app opens on its return.
  async function leaveFor(go: () => Promise<void>) {
    await updateSettings({ onboardingDone: true })
    await go()
  }
  const act: Record<RestoreStep['kind'], () => void> = {
    lock: () => setLockOpen(true),
    notifications: () => {
      void Notification.requestPermission().then((p) => p === 'granted' && mark('notifications'))
    },
    backup: () => {
      const step = restored.steps.find((s) => s.kind === 'backup')
      if (step?.kind === 'backup' && step.provider === 'webdav') onWebdav()
      else void leaveFor(() => beginRedirectLink('dropbox', restored.password, { withImage: !!settings.weatherShare }))
    },
    image: () => void leaveFor(askWeatherSharePermission),
  }
  const text = (s: RestoreStep): [string, string] => {
    switch (s.kind) {
      case 'lock':
        return [r.lockTitle, r.lockHint]
      case 'notifications':
        return [r.notificationsTitle, s.time ? format(r.notificationsHintTime, { time: s.time }) : r.notificationsHint]
      case 'backup':
        return s.provider === 'webdav' ? [r.backupWebdavTitle, r.backupWebdavHint] : [r.backupDropboxTitle, `${settings.weatherShare ? r.backupDropboxImageHint : r.backupDropboxHint} ${r.leavesApp}`]
      case 'image':
        return [r.imageTitle, `${r.imageHint} ${r.leavesApp}`]
    }
  }
  const row = (key: string, title: string, hint: string, isDone: boolean, action?: () => void) => (
    <li key={key} className="flex items-start gap-3 rounded-[var(--radius-control)] px-3.5 py-3" style={{ background: 'var(--color-surface)', boxShadow: 'var(--card-shadow), inset 0 0 0 1px var(--color-hairline)' }}>
      {isDone ? (
        <IconCircleCheckFilled size={22} aria-hidden className="shrink-0 mt-0.5" style={{ color: 'var(--color-brand)' }} />
      ) : (
        <span aria-hidden className="shrink-0 mt-0.5 w-[22px] h-[22px] rounded-full" style={{ boxShadow: 'inset 0 0 0 2px var(--color-control-off)' }} />
      )}
      <div className="flex-1 min-w-0">
        <p className="text-body font-semibold">
          {title}
          {isDone && <span className="sr-only"> : {r.done}</span>}
        </p>
        <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
          {hint}
        </p>
      </div>
      {!isDone && action && (
        <button type="button" onClick={action} className="btn-secondary shrink-0 !min-h-10 !px-3" aria-label={`${r.doIt} : ${title}`}>
          {r.doIt}
        </button>
      )}
    </li>
  )
  const left = restored.steps.filter((s) => !done.includes(s.kind)).length

  return (
    <div className="flex flex-col gap-3">
      <AppLogo adaptive size={64} className="self-center" />
      <div className="text-center">
        {heading(name ? format(r.doneTitleNamed, { name }) : r.doneTitle)}
        <p className="text-control mt-1" style={{ color: 'var(--color-ink-muted)' }}>
          {left ? format(r.doneIntroSteps, { n: left }, language) : r.doneIntro}
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {row('journal', r.journalTitle, format(r.journalDays, { n: restored.imported }, language), true)}
        {restored.steps.map((s) => {
          const [title, hint] = text(s)
          return row(s.kind, title, hint, done.includes(s.kind), act[s.kind])
        })}
      </ul>
      {lockOpen && (
        <LockSheet
          mode="activate"
          lastBackupAt={settings.lastBackupAt}
          onBackupFirst={() => setLockOpen(false)}
          onClose={() => {
            setLockOpen(false)
            if (loadLock()) mark('lock')
          }}
        />
      )}
    </div>
  )
}
