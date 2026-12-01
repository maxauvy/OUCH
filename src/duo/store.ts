// What Duo remembers on this phone: whose weather it shows (the link, its key
// and the name), whether the install hint was put aside, and the last image
// received, still encrypted, for when the phone is offline. Nothing else, and
// nothing leaves the phone.

import { dropboxImageLink, readDuoHash, type DuoTarget } from '../lib/duoLink'
import { isWeatherImageKey } from '../lib/weatherImageCrypto'

const TARGET_KEY = 'ouch-duo:target'
const INSTALL_LATER_KEY = 'ouch-duo:install-later'
/** The link last put aside with "Stop following this weather": the app installed on an iPhone keeps it in its own address, and must not take it back. */
const FORGOTTEN_KEY = 'ouch-duo:forgotten'
const NAME_ASKED_KEY = 'ouch-duo:name-asked'
const VISITS_KEY = 'ouch-duo:visits'
const REMINDER_KEY = 'ouch-duo:reminder'
const REMINDER_OFFER_KEY = 'ouch-duo:reminder-offer'
const IMAGE_CACHE = 'ouch-duo-image'
const IMAGE_KEY = 'last-image'
const IMAGE_AT_HEADER = 'x-ouch-duo-at'
const IMAGE_LINK_HEADER = 'x-ouch-duo-link'

export function loadTarget(): DuoTarget | null {
  try {
    const raw = localStorage.getItem(TARGET_KEY)
    if (!raw) return null
    const found = JSON.parse(raw) as Partial<DuoTarget>
    const link = dropboxImageLink(found.link ?? '')
    if (!link || !isWeatherImageKey(found.key)) return null
    const key = found.key
    const name = typeof found.name === 'string' && found.name ? found.name : undefined
    const alias = typeof found.alias === 'string' && found.alias ? found.alias : undefined
    return { link, key, ...(name ? { name } : {}), ...(alias ? { alias } : {}) }
  } catch {
    return null
  }
}

export function saveTarget(target: DuoTarget): void {
  try {
    localStorage.setItem(TARGET_KEY, JSON.stringify(target))
    localStorage.removeItem(FORGOTTEN_KEY)
  } catch {
    // Private browsing: the address after # still holds it for this visit.
  }
}

/**
 * Whose weather to show when the app opens.
 *
 * A code just scanned with the phone's camera opens Duo in the browser, with
 * the link after `#`: that one wins, it is the newest. Opened from the home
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
  const chosen = keepAlias(standalone ? (kept ?? fromHash) : (fromHash ?? kept), kept)
  if (chosen && chosen !== kept) saveTarget(chosen)
  return chosen
}

/** The same weather scanned again (a new code after the share was restarted): the name the relative chose for them stays. */
export function keepAlias(next: DuoTarget | null, before: DuoTarget | null): DuoTarget | null {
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

/** "Stop following this weather": the link, its key and the last image received leave this phone. Nothing is sent anywhere: the person's sharing goes on. */
export async function forgetTarget(link: string): Promise<void> {
  try {
    localStorage.removeItem(TARGET_KEY)
    localStorage.removeItem(NAME_ASKED_KEY)
    localStorage.setItem(FORGOTTEN_KEY, link)
  } catch {
    // Private browsing: nothing was kept anyway.
  }
  try {
    await caches.delete(IMAGE_CACHE)
  } catch {
    // No cache to clear.
  }
}

/** Whether « Comment l'appelles-tu ? » was answered for this link (it is asked once, on the first visit). */
export function nameAsked(link: string): boolean {
  try {
    return localStorage.getItem(NAME_ASKED_KEY) === link
  } catch {
    return false
  }
}

export function setNameAsked(link: string): void {
  try {
    localStorage.setItem(NAME_ASKED_KEY, link)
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

/** The last file received from `link` (encrypted, as Dropbox gave it), and when; null when there is none (or it came from another link). */
export async function loadLastImage(link: string): Promise<{ blob: Blob; at: number } | null> {
  try {
    const cache = await caches.open(IMAGE_CACHE)
    const res = await cache.match(IMAGE_KEY)
    if (!res || res.headers.get(IMAGE_LINK_HEADER) !== link) return null
    return { blob: await res.blob(), at: Number(res.headers.get(IMAGE_AT_HEADER)) || 0 }
  } catch {
    return null
  }
}

export async function saveLastImage(link: string, blob: Blob, at: number): Promise<void> {
  try {
    const cache = await caches.open(IMAGE_CACHE)
    await cache.put(IMAGE_KEY, new Response(blob, { headers: { 'content-type': blob.type, [IMAGE_AT_HEADER]: String(at), [IMAGE_LINK_HEADER]: link } }))
  } catch {
    // Not kept: offline, the app will just have nothing to show.
  }
}

