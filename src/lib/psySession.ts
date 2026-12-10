// « Pour ta séance »: a screen to show a psychologist. The days since the last session (pain with mood, stress or sleep on the same curve),
// and over eight weeks the mean pain on the days that factor went least well against those it went best, by the same rule as the leads of
// Trends (the person's own highest and lowest thirds, 14 days at least, a full point apart to be called a difference). Nothing here says
// what causes what, and nothing is shown unless the person ticked it.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { LoggedEntry, PastConsultation } from '../db/types.ts'
import { daysBetween, shiftISO } from './dates.ts'
import { LEAD_MIN_DAYS, LEAD_MIN_GAP, thirds } from './leads.ts'

export const PSY_FACTORS = ['mood', 'stress', 'sleep'] as const
export type PsyFactor = (typeof PSY_FACTORS)[number]

/** What can be ticked before the session. The notes are listed one by one and never ticked by default. */
export const PSY_SECTIONS = ['days', 'compare', 'words', 'helped'] as const
export type PsySection = (typeof PSY_SECTIONS)[number]

/** Days compared for the factors. */
export const COMPARE_DAYS = 56
/** Without a session in this many days, the screen shows the last two weeks. */
export const SESSION_WINDOW_MAX = 42
export const DEFAULT_DAYS = 14

/** A factor's value on a day: mood and stress 0–10, sleep in hours. */
export function factorValue(e: LoggedEntry, f: PsyFactor): number | undefined {
  return f === 'mood' ? e.moodLevel : f === 'stress' ? e.stressLevel : e.sleepHours
}

/** Which side of a factor goes least well: high stress, low mood, short nights. */
export const worseIsHigh = (f: PsyFactor) => f === 'stress'

/** The factor on the pain's 0–10 scale for the curve: sleep from 0 to 12 hours. */
export function onPainScale(f: PsyFactor, v: number): number {
  return f === 'sleep' ? Math.max(0, Math.min(10, (v / 12) * 10)) : v
}

/** The days shown: since the last session with the psychologist (that day included) when there was one in the last six weeks, else the last
 * two weeks. */
export function psyWindow(past: readonly PastConsultation[] | undefined, today: string): { from: string; session?: string } {
  const last = [...(past ?? [])].filter((p) => p.kind === 'psy' && p.date < today).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (last && daysBetween(last.date, today) <= SESSION_WINDOW_MAX) return { from: last.date, session: last.date }
  return { from: shiftISO(today, -(DEFAULT_DAYS - 1)) }
}

export interface FactorSide {
  mean: number
  n: number
}

export interface FactorCompare {
  factor: PsyFactor
  /** The days the factor went least well, and those it went best. */
  worse: FactorSide
  better: FactorSide
  days: number
  /** The two sides sit at least a full point apart. */
  clear: boolean
}

const side = (pains: number[]): FactorSide => ({ mean: pains.reduce((s, v) => s + v, 0) / pains.length, n: pains.length })

/** Mean pain on the days a factor went least well against those it went best, over the last eight weeks. Null under 14 days with both noted. */
export function factorCompare(entries: readonly LoggedEntry[], f: PsyFactor, today: string, days = COMPARE_DAYS): FactorCompare | null {
  const from = shiftISO(today, -(days - 1))
  const pairs: { x: number; pain: number }[] = []
  for (const e of entries) {
    if (e.date < from || e.date > today) continue
    const x = factorValue(e, f)
    if (typeof x === 'number') pairs.push({ x, pain: e.painLevel })
  }
  if (pairs.length < LEAD_MIN_DAYS) return null
  const { low, high } = thirds(pairs)
  if (!low.length || !high.length) return null
  const worse = side(worseIsHigh(f) ? high : low)
  const better = side(worseIsHigh(f) ? low : high)
  return { factor: f, worse, better, days: pairs.length, clear: Math.abs(worse.mean - better.mean) >= LEAD_MIN_GAP }
}

/** The factors with something to show over the window: at least three days noted. */
export function shownFactors(entries: readonly LoggedEntry[], from: string, today: string): PsyFactor[] {
  return PSY_FACTORS.filter((f) => entries.filter((e) => e.date >= from && e.date <= today && factorValue(e, f) !== undefined).length >= 3)
}

/** The words or gestures most noted over the window, most frequent first, as written the first time. */
export function mostNoted(entries: readonly LoggedEntry[], from: string, today: string, pick: (e: LoggedEntry) => readonly string[] | undefined, max = 3): { text: string; n: number }[] {
  const count = new Map<string, { text: string; n: number }>()
  for (const e of [...entries].sort((a, b) => a.date.localeCompare(b.date))) {
    if (e.date < from || e.date > today) continue
    const seen = new Set<string>()
    for (const raw of pick(e) ?? []) {
      const text = raw.trim()
      const k = text.toLocaleLowerCase()
      if (!text || seen.has(k)) continue
      seen.add(k)
      const c = count.get(k) ?? { text, n: 0 }
      c.n++
      count.set(k, c)
    }
  }
  return [...count.values()].sort((a, b) => b.n - a.n || a.text.localeCompare(b.text)).slice(0, max)
}

/** The sections ticked, as kept between two visits (their names only, never their content). An empty list is a choice too. */
export function cleanPsySections(v: unknown): PsySection[] | undefined {
  if (!Array.isArray(v)) return undefined
  return PSY_SECTIONS.filter((s) => v.includes(s))
}
