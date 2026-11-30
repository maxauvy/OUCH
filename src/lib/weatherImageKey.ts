// What the day's image for a relative is made from, so the same image is not made and sent twice.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { DailyEntry } from '../db/types.ts'

/** What an image is made from, as far as it shows: a new key means a new image to send. */
export function weatherImageKey(entry: DailyEntry, extra: { displayName?: string; language: string; look: string; flare?: string }): string {
  // The day's measures the card shows (WeatherCard), not the time of the last save: ticking « ce qui a aidé » or writing a note
  // changed that time, so the image was made again 3 s later, the same, holding the page for about a second on a phone.
  const shown = [entry.painLevel, entry.fatigueLevel, entry.moodLevel, entry.brainFog, entry.stressLevel].map((v) => v ?? '').join(',')
  // The flare only when there is one, so the images already sent keep their key and do not go again.
  return [entry.date, shown, extra.displayName ?? '', extra.language, extra.look, ...(extra.flare ? [extra.flare] : [])].join('|')
}
