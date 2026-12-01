// What Duo remembers on this phone: whose weather it shows (each person's link, key and names, and who was looked at last),
// whether the install hint was put aside, the name and reminder questions, and each person's last image received, still
// encrypted, for when the phone is offline. Nothing else, and nothing leaves the phone.

import { dropboxImageLink, readDuoHash, type DuoTarget } from '../lib/duoLink'
import { isWeatherImageKey } from '../lib/weatherImageCrypto'

/** Before the « Carnet », the one person followed: read as a list of one. */
const TARGET_KEY = 'ouch-duo:target'
const TARGETS_KEY = 'ouch-duo:targets'
const CURRENT_KEY = 'ouch-duo:current'
const INSTALL_LATER_KEY = 'ouch-duo:install-later'
/** The link last put aside with "Stop following this weather": the app installed on an iPhone keeps it in its own address, and must not take it back. */
const FORGOTTEN_KEY = 'ouch-duo:forgotten'
const NAME_ASKED_KEY = 'ouch-duo:name-asked'
const VISITS_KEY = 'ouch-duo:visits'
const REMINDER_KEY = 'ouch-duo:reminder'
const REMINDER_OFFER_KEY = 'ouch-duo:reminder-offer'
const IMAGE_CACHE = 'ouch-duo-image'
/** Before the « Carnet », one image under one key, with its link in a header. */
const IMAGE_KEY = 'last-image'
const IMAGE_AT_HEADER = 'x-ouch-duo-at'
const IMAGE_LINK_HEADER = 'x-ouch-duo-link'

function readTarget(found: unknown): DuoTarget | null {
  if (!found || typeof found !== 'object') return null
  const f = found as Partial<DuoTarget>
  const link = dropboxImageLink(f.link ?? '')
  if (!link || !isWeatherImageKey(f.key)) return null
  const key = f.key
  const name = typeof f.name === 'string' && f.name ? f.name : undefined
  const alias = typeof f.alias === 'string' && f.alias ? f.alias : undefined
  return { link, key, ...(name ? { name } : {}), ...(alias ? { alias } : {}) }
}

/** Everyone this phone follows, in the order they were added. */
export function loadTargets(): DuoTarget[] {
  try {
    const raw = localStorage.getItem(TARGETS_KEY)
    if (raw) {
      const list = JSON.parse(raw) as unknown
      return Array.isArray(list) ? list.flatMap((t) => readTarget(t) ?? []) : []
    }
    const one = readTarget(JSON.parse(localStorage.getItem(TARGET_KEY) ?? 'null'))
    return one ? [one] : []
  } catch {
    return []
  }
}

function saveTargets(list: DuoTarget[]): void {
  try {
    localStorage.setItem(TARGETS_KEY, JSON.stringify(list))
    localStorage.removeItem(TARGET_KEY)
  } catch {
    // Private browsing: the address after # still holds the one shown, for this visit.
  }
}

/** The person looked at last, else the first one. */
export function loadTarget(): DuoTarget | null {
  const list = loadTargets()
  let current: string | null = null
  try {
    current = localStorage.getItem(CURRENT_KEY)
  } catch {
    // None remembered: the first one.
  }
  return list.find((t) => t.link === current) ?? list[0] ?? null
}

/** Adds someone, or updates them (the same link: a new code, a new name), and makes them the one shown. Returns everyone. */
export function saveTarget(target: DuoTarget): DuoTarget[] {
  const list = loadTargets()
  const at = list.findIndex((t) => t.link === target.link)
  if (at >= 0) list[at] = target
  else list.push(target)
  saveTargets(list)
  setCurrent(target.link)
  try {
    if (localStorage.getItem(FORGOTTEN_KEY) === target.link) localStorage.removeItem(FORGOTTEN_KEY)
  } catch {
    // Nothing put aside.
  }
  return list
}

/** Whose weather was looked at last. */
export function setCurrent(link: string): void {
  try {
    localStorage.setItem(CURRENT_KEY, link)
  } catch {
    // Not remembered: the first one next time.
  }
}

/**
 * Whose weather to show when the app opens.
 *
 * A code just scanned with the phone's camera opens Duo in the browser, with
 * the link after `#`: that one wins, it is the newest, and joins the others. Opened from the home
 * screen, the address is the one the app was installed from, which may be an
 * older code: what this phone remembers wins. On iPhone the installed app
 * does not see what Safari remembered, so when it remembers nothing, the
 * address it was installed from is used (the manifest has no start_url, so
 * the installed app opens the very address it was added from).
 */
export function initialTarget(hash: string, standalone: boolean): DuoTarget | null {
  let fromHash = readDuoHash(hash)
  // Installed, the address is always the one of the install: a link put aside since then stays aside.
  if (standalone && fromHash && fromHash.link === forgottenLink()) fromHash = null
  const kept = loadTarget()
  const known = fromHash ? loadTargets().find((t) => t.link === fromHash.link) : undefined
  const chosen = standalone ? (kept ?? fromHash) : keepAlias(fromHash, known) ?? kept
  if (chosen && chosen !== kept) saveTarget(chosen)
  return chosen
}

/** The same weather scanned again (a new code after the share was restarted): the name the relative chose for them stays. */
export function keepAlias(next: DuoTarget | null, before: DuoTarget | null | undefined): DuoTarget | null {
  if (!next || next.alias || !before?.alias || before.link !== next.link) return next
  return { ...next, alias: before.alias }
}

function forgottenLink(): string | null {
  try {
    return localStorage.getItem(FORGOTTEN_KEY)
  } catch {
    return null
  }
}

/** Each person's last image, under their own key (a relative URL, as the cache wants one). */
const imageKey = (link: string) => `${IMAGE_KEY}/${encodeURIComponent(link)}`

/** "Stop following this weather", for one person: their link, key and last image leave this phone; the others stay. Nothing is
 * sent anywhere: the person's sharing goes on. Returns who is left. */
export async function forgetTarget(link: string): Promise<DuoTarget[]> {
  const left = loadTargets().filter((t) => t.link !== link)
  saveTargets(left)
  try {
    localStorage.setItem(FORGOTTEN_KEY, link)
    if (left[0]) localStorage.setItem(CURRENT_KEY, left[0].link)
    else localStorage.removeItem(CURRENT_KEY)
    localStorage.setItem(NAME_ASKED_KEY, JSON.stringify(askedLinks().filter((l) => l !== link)))
  } catch {
    // Private browsing: nothing was kept anyway.
  }
  try {
    const cache = await caches.open(IMAGE_CACHE)
    await cache.delete(imageKey(link))
    const old = await cache.match(IMAGE_KEY)
    if (old?.headers.get(IMAGE_LINK_HEADER) === link) await cache.delete(IMAGE_KEY)
  } catch {
    // No cache to clear.
  }
  return left
}

function askedLinks(): string[] {
  try {
    const raw = localStorage.getItem(NAME_ASKED_KEY)
    if (!raw) return []
    // Before the « Carnet », one link as it is.
    if (!raw.startsWith('[')) return [raw]
    const list = JSON.parse(raw) as unknown
    return Array.isArray(list) ? list.filter((l): l is string => typeof l === 'string') : []
  } catch {
    return []
  }
}

/** Whether « Comment l'appelles-tu ? » was answered for this person (it is asked once, when they are added). */
export function nameAsked(link: string): boolean {
  return askedLinks().includes(link)
}

export function setNameAsked(link: string): void {
  try {
    localStorage.setItem(NAME_ASKED_KEY, JSON.stringify([...new Set([...askedLinks(), link])]))
  } catch {
    // Asked again next time: harmless.
  }
}

/** Counts this opening of Duo, and says how many there were, this one included (the reminder is offered from the third). */
export function countVisit(): number {
  try {
    const n = (Number(localStorage.getItem(VISITS_KEY)) || 0) + 1
    localStorage.setItem(VISITS_KEY, String(n))
    return n
  } catch {
    return 0
  }
}

/** The calendar reminder Duo last made: its time ('HH:MM') and how many times it was made again (the event's SEQUENCE). */
export type DuoReminder = { time: string; sequence: number }

export function loadReminder(): DuoReminder | null {
  try {
    const found = JSON.parse(localStorage.getItem(REMINDER_KEY) ?? 'null') as Partial<DuoReminder> | null
    return found && typeof found.time === 'string' && typeof found.sequence === 'number' ? { time: found.time, sequence: found.sequence } : null
  } catch {
    return null
  }
}

export function saveReminder(reminder: DuoReminder): void {
  try {
    localStorage.setItem(REMINDER_KEY, JSON.stringify(reminder))
    localStorage.setItem(REMINDER_OFFER_KEY, 'done')
  } catch {
    // Not remembered: the menu will offer it again, which is harmless.
  }
}

/** Whether the card under the image offering the reminder was answered (« Non merci », or the reminder made). */
export function reminderOffered(): boolean {
  try {
    return localStorage.getItem(REMINDER_OFFER_KEY) === 'done'
  } catch {
    return true
  }
}

export function setReminderOffered(): void {
  try {
    localStorage.setItem(REMINDER_OFFER_KEY, 'done')
  } catch {
    // Offered again next time: harmless.
  }
}

export function installLater(): boolean {
  try {
    return localStorage.getItem(INSTALL_LATER_KEY) === '1'
  } catch {
    return false
  }
}

export function setInstallLater(): void {
  try {
    localStorage.setItem(INSTALL_LATER_KEY, '1')
  } catch {
    // Not remembered: the hint comes back next time, which is harmless.
  }
}

/** The last file received from `link` (encrypted, as Dropbox gave it), and when; null when there is none. */
export async function loadLastImage(link: string): Promise<{ blob: Blob; at: number } | null> {
  try {
    const cache = await caches.open(IMAGE_CACHE)
    let res = await cache.match(imageKey(link))
    if (!res) {
      const old = await cache.match(IMAGE_KEY)
      if (old?.headers.get(IMAGE_LINK_HEADER) === link) res = old
    }
    if (!res) return null
    return { blob: await res.blob(), at: Number(res.headers.get(IMAGE_AT_HEADER)) || 0 }
  } catch {
    return null
  }
}

export async function saveLastImage(link: string, blob: Blob, at: number): Promise<void> {
  try {
    const cache = await caches.open(IMAGE_CACHE)
    await cache.put(imageKey(link), new Response(blob, { headers: { 'content-type': blob.type, [IMAGE_AT_HEADER]: String(at), [IMAGE_LINK_HEADER]: link } }))
  } catch {
    // Not kept: offline, the app will just have nothing to show.
  }
}
