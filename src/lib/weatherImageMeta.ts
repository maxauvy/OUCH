// What the day's weather image says, as facts, sealed in the same encrypted
// file as the image (see weatherImageCrypto.ts, version OWI2). Every fact is
// already drawn on the image: nothing more leaves the phone. OUCH Duo uses
// them to say when the image was sent, to paint the day's sky behind it, and
// to read the image aloud for a screen reader, in its own language.
//
// Read from a file someone else made: `parseWeatherImageMeta` keeps only what
// it understands and drops the rest, so a newer OUCH can add facts without an
// older Duo failing. Imports carry a `.ts` extension so this file can be tested
// with plain Node.

import type { PainTrend } from './painTrend.ts'

export type WeatherImageGauge = { kind: 'fatigue' | 'mood' | 'brainFog' | 'stress'; value: number }

export type WeatherImageFlare =
  /** Under way: its first day, and the image's day counted from it (the first day is day 1). */
  | { kind: 'harder'; start: string; day: number }
  /** Over: the first day back at the usual level. */
  | { kind: 'easing'; since: string }
  /** Over, still among the image's 14 days. */
  | { kind: 'past'; start: string; end: string }

export type WeatherImageMeta = {
  /** When the image was made, in ms since 1970. */
  madeAt: number
  /** The day the image shows, YYYY-MM-DD. */
  date: string
  /** The day's sky, 1 (clear) to 5 (storm). */
  level: 1 | 2 | 3 | 4 | 5
  /** The day's pain, 0 to 10. */
  pain?: number
  /** The pain against the days before. */
  trend?: PainTrend
  /** Up to three of the other gauges, 0 to 10, in the image's order. */
  gauges?: WeatherImageGauge[]
  /** The last 7 days against the 7 before. */
  week?: PainTrend
  flare?: WeatherImageFlare
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const TRENDS: readonly PainTrend[] = ['lower', 'same', 'higher']
const GAUGES: readonly WeatherImageGauge['kind'][] = ['fatigue', 'mood', 'brainFog', 'stress']

const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v)
const score = (v: unknown): number | undefined => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10 ? v : undefined)
const trend = (v: unknown): PainTrend | undefined => (TRENDS.includes(v as PainTrend) ? (v as PainTrend) : undefined)

function flare(v: unknown): WeatherImageFlare | undefined {
  if (!v || typeof v !== 'object') return undefined
  const f = v as Record<string, unknown>
  if (f.kind === 'harder' && isDay(f.start) && typeof f.day === 'number' && Number.isInteger(f.day) && f.day > 0) return { kind: 'harder', start: f.start, day: f.day }
  if (f.kind === 'easing' && isDay(f.since)) return { kind: 'easing', since: f.since }
  if (f.kind === 'past' && isDay(f.start) && isDay(f.end)) return { kind: 'past', start: f.start, end: f.end }
  return undefined
}

/** The facts from a file's JSON; null when the three that matter (when, which day, which sky) are not all there. */
export function parseWeatherImageMeta(value: unknown): WeatherImageMeta | null {
  if (!value || typeof value !== 'object') return null
  const m = value as Record<string, unknown>
  const level = m.level
  if (typeof m.madeAt !== 'number' || !Number.isFinite(m.madeAt) || m.madeAt <= 0) return null
  if (!isDay(m.date) || (level !== 1 && level !== 2 && level !== 3 && level !== 4 && level !== 5)) return null
  const meta: WeatherImageMeta = { madeAt: m.madeAt, date: m.date, level }
  const pain = score(m.pain)
  if (pain !== undefined) meta.pain = pain
  const t = trend(m.trend)
  if (t) meta.trend = t
  if (Array.isArray(m.gauges)) {
    const gauges = m.gauges.flatMap((g): WeatherImageGauge[] => {
      const kind = (g as Record<string, unknown> | null)?.kind
      const value = score((g as Record<string, unknown> | null)?.value)
      return GAUGES.includes(kind as WeatherImageGauge['kind']) && value !== undefined ? [{ kind: kind as WeatherImageGauge['kind'], value }] : []
    })
    if (gauges.length) meta.gauges = gauges.slice(0, 3)
  }
  const w = trend(m.week)
  if (w) meta.week = w
  const f = flare(m.flare)
  if (f) meta.flare = f
  return meta
}

/** The words for a gauge, as on the image: low (0–2), moderate (3–5), high (6–8), very high (9–10). */
export function gaugeWordIndex(value: number): 0 | 1 | 2 | 3 {
  if (value <= 2) return 0
  if (value <= 5) return 1
  if (value <= 8) return 2
  return 3
}
