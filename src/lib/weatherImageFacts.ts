// What OUCH seals with the day's image for OUCH Duo (weatherImageMeta.ts): the facts the image already shows, read the same way
// as WeatherCard reads them, so that Duo's sky, time line and spoken description never say more, or other, than the image.
// Kept apart from weatherImageMeta.ts, which Duo loads: these readings belong to OUCH. Imports carry a `.ts` extension so this
// file can be tested with plain Node.

import type { LoggedEntry } from '../db/types.ts'
import { computePainWeather } from './painWeather.ts'
import { painTrend, weekVsWeekBefore } from './painTrend.ts'
import type { SharedFlare } from './sharedFlare.ts'
import type { WeatherImageFlare, WeatherImageGauge, WeatherImageMeta } from './weatherImageMeta.ts'

/** The gauges in the image's order (WeatherCard's `others`): the first three noted. */
const GAUGES: [WeatherImageGauge['kind'], keyof LoggedEntry][] = [
  ['fatigue', 'fatigueLevel'],
  ['mood', 'moodLevel'],
  ['brainFog', 'brainFog'],
  ['stress', 'stressLevel'],
]

const score = (v: number) => Math.min(10, Math.max(0, Math.round(v)))

function flareFact(flare: SharedFlare): WeatherImageFlare {
  if (flare.kind === 'harder') return { kind: 'harder', start: flare.start, day: flare.day }
  if (flare.kind === 'easing') return { kind: 'easing', since: flare.since }
  return { kind: 'past', start: flare.start, end: flare.end }
}

/**
 * The facts of the image made from `entry`. `week`: whether the image shows the last 7 days against the 7 before (the « Météo »
 * look does, the light one does not). `flare`: what the image says of a flare, as WeatherCard got it (null when it says nothing).
 */
export function weatherImageFacts(
  entry: LoggedEntry,
  logged: readonly LoggedEntry[],
  { flare, week, madeAt }: { flare: SharedFlare | null; week: boolean; madeAt: number },
): WeatherImageMeta {
  const facts: WeatherImageMeta = { madeAt, date: entry.date, level: computePainWeather(entry).level, pain: score(entry.painLevel) }
  const trend = painTrend(entry, [...logged])
  if (trend) facts.trend = trend
  const gauges = GAUGES.flatMap(([kind, field]): WeatherImageGauge[] => {
    const value = entry[field]
    return typeof value === 'number' ? [{ kind, value: score(value) }] : []
  }).slice(0, 3)
  if (gauges.length) facts.gauges = gauges
  if (week) {
    const w = weekVsWeekBefore(entry.date, logged)
    if (w) facts.week = w
  }
  if (flare) facts.flare = flareFact(flare)
  return facts
}
