// What the person's own indicators (lib/ownIndicators.ts) show over a period, for the Journal and the report alike: the days noted, and,
// by form, the mean of a scale, the days present for a presence (a little, yes), the days with at least one for a count and the total.
// Described, never judged: no threshold, no score, no comparison with anything but the person's own earlier period.
//
// Pure, so plain Node can test it. Imports carry a `.ts` extension for that reason.

import type { DailyEntry, OwnIndicator } from '../db/types.ts'
import { ownValueFits } from './ownIndicators.ts'

export interface OwnSummary {
  o: OwnIndicator
  /** Days with a value for it. */
  noted: number
  /** A scale: the mean of the days noted. */
  mean?: number
  /** A presence: days « a little » and days « yes ». */
  little?: number
  yes?: number
  /** A count: days with at least one, and the total (« 3 or more » counts as 3). */
  atLeastOnce?: number
  total?: number
}

/** The values of one indicator over the entries, as noted, oldest first. Values that do not fit its form are left out. */
export function ownSeries(o: OwnIndicator, entries: readonly DailyEntry[]): { date: string; value: number }[] {
  return entries
    .flatMap((e) => {
      const v = e.own?.[o.id]
      return ownValueFits(o.form, v) ? [{ date: e.date, value: v }] : []
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export function summarizeOwn(o: OwnIndicator, entries: readonly DailyEntry[]): OwnSummary {
  const values = ownSeries(o, entries).map((s) => s.value)
  const noted = values.length
  if (!noted) return { o, noted }
  if (o.form === 'scale') return { o, noted, mean: values.reduce((a, b) => a + b, 0) / noted }
  if (o.form === 'presence') return { o, noted, little: values.filter((v) => v === 1).length, yes: values.filter((v) => v === 2).length }
  return { o, noted, atLeastOnce: values.filter((v) => v > 0).length, total: values.reduce((a, b) => a + b, 0) }
}

/** The ones to show over these entries: those in the form, then retired ones that still have a day noted, in the order they were added. */
export function ownToShow(list: readonly OwnIndicator[] | undefined, entries: readonly DailyEntry[]): OwnIndicator[] {
  return (list ?? []).filter((o) => !o.retired || entries.some((e) => ownValueFits(o.form, e.own?.[o.id])))
}

/** The wording the report lines need, in the report's language. */
export interface OwnWording {
  scale: string
  scaleEnds: string
  scalePrevious: string
  presence: string
  count: string
}

type Format = (template: string, vars: Record<string, string | number>) => string

/** One sentence per indicator with a day noted in the period; a scale says its mean in the period before when there was one. */
export function ownLines(
  list: readonly OwnIndicator[] | undefined,
  current: readonly DailyEntry[],
  previous: readonly DailyEntry[],
  w: OwnWording,
  format: Format,
  nf: (v: number) => string,
): string[] {
  return ownToShow(list, current).flatMap((o) => {
    const s = summarizeOwn(o, current)
    if (!s.noted) return []
    if (o.form === 'scale') {
      const ends = o.low || o.high ? ` ${format(w.scaleEnds, { low: o.low ?? '—', high: o.high ?? '—' })}` : ''
      const before = summarizeOwn(o, previous)
      const prev = before.noted ? ` ${format(w.scalePrevious, { v: nf(before.mean!) })}` : ''
      return [`${format(w.scale, { name: o.name, ends, v: nf(s.mean!), n: s.noted })}${prev}`]
    }
    if (o.form === 'presence') return [format(w.presence, { name: o.name, d: s.little! + s.yes!, n: s.noted, a: s.little!, b: s.yes! })]
    return [format(w.count, { name: o.name, d: s.atLeastOnce!, n: s.noted, total: s.total! })]
  })
}
