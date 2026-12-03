// What the day's image for relatives says of a flare (early access): « Des jours plus durs depuis dimanche · 5ᵉ jour » while one is
// under way, then « Ça s'apaise depuis mardi » on the first day the image is made once it is over. Same reading as the « Un mot pour toi »
// card (lib/hardDays.ts): the days before the image's day only, so the line is there from the 4th day at the earliest (3 days make a flare)
// and logging the day itself neither adds it nor takes it away. After that, « Des jours plus durs du 21 au 27 novembre » for as long as the
// flare is among the image's 14 days: a relative who does not look every day still sees it, and the bracketed days keep their name.
// Descriptive only: it says what the person noted, never why.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { LoggedEntry } from '../db/types.ts'
import { daysBetween, shiftISO } from './dates.ts'
import { flaresAsOfYesterday } from './goodDayNote.ts'

/** The sentence for relatives on the image, like the share sheet's word. */
export const FLARE_NOTE_MAX = 80

/** Days after the first calm day during which « Ça s'apaise » can still be the first image made. */
export const EASING_WINDOW = 3

/** The image's 14 days (WeatherCard), the image's day included: a past flare is named while one of its days is among them. */
export const CURVE_DAYS = 14

export type SharedFlare =
  /** Under way: its first day, and the image's day counted from it (the first day is day 1). */
  | { kind: 'harder'; start: string; day: number }
  /** Over: the flare's days, and the first day back at the usual level. */
  | { kind: 'easing'; start: string; end: string; since: string }
  /** Over, and still among the 14 days: its first and last days. */
  | { kind: 'past'; start: string; end: string }

export function sharedFlare(entries: readonly LoggedEntry[], date: string): SharedFlare | null {
  // No day, no image: and the date maths below would throw on it, which brought the whole app down at launch.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  // The same reading as the card on the day's page (and the same, shared, result).
  const episodes = flaresAsOfYesterday(entries, date)
  const ongoing = episodes.find((e) => e.ongoing)
  if (ongoing) return { kind: 'harder', start: ongoing.start, day: daysBetween(ongoing.start, date) + 1 }

  const last = episodes.at(-1)
  if (!last) return null
  // The first day back at the usual level: from then on the flare is no longer under way (as for the card on the day's page).
  const since = last.recoveryDays === null || last.endUnknown ? null : shiftISO(last.end, last.recoveryDays)
  // « Ça s'apaise » once only: on the day after, or the first one noted since if that day was skipped.
  if (since && daysBetween(since, date) <= EASING_WINDOW && !entries.some((e) => e.date > since && e.date < date)) {
    return { kind: 'easing', start: last.start, end: last.end, since }
  }
  // Then the flare keeps its name while it is among the 14 days, even when the days after it were not noted.
  if (last.end >= curveStart(date)) return { kind: 'past', start: last.start, end: last.end }
  return null
}

/** The first of the image's 14 days. */
function curveStart(date: string): string {
  return shiftISO(date, -(CURVE_DAYS - 1))
}

/** The days to bracket under the 14 days: every flare with a day on it, the one under way up to the image's day. */
export function sharedFlareBands(entries: readonly LoggedEntry[], date: string): { from: string; to: string }[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return []
  const from = curveStart(date)
  return flaresAsOfYesterday(entries, date)
    .filter((e) => e.ongoing || e.end >= from)
    .map((e) => ({ from: e.start, to: e.ongoing ? date : e.end }))
}

/** What the image shows of it, as part of the key that decides when a new image goes (lib/weatherShareRuntime.ts). */
export function sharedFlareKey(flare: SharedFlare | null, note: string | undefined): string {
  if (!flare) return ''
  if (flare.kind === 'harder') return `harder:${flare.start}:${flare.day}:${note ?? ''}`
  return flare.kind === 'easing' ? `easing:${flare.since}` : `past:${flare.start}:${flare.end}`
}
