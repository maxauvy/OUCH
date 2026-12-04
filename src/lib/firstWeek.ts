// « Ta première semaine »: something given back before the journal has enough days for its patterns (about two weeks). Chosen from
// the mockups of 2026-12-04 (B and C): once, in « Pour toi », the week told in the weather OUCH already uses (no number); and in the
// Journal, in place of the « wait about two weeks » card, the same week with its spread and its softest day.
//
// The week is the first seven days noted, whatever their dates. It describes, never judges: no series, no « bravo », nothing about
// days left out. Only for a new journal (`newJournal`), and only until the patterns arrive (`CURVE_FROM_DAYS`).
//
// Pure, so plain Node can test it. Imports carry a `.ts` extension for that reason.

import type { PainWeatherLevel } from '../db/types'
import { CURVE_FROM_DAYS, newJournal } from './firstSteps.ts'
import { levelForPainValue } from './painWeather.ts'

/** The week is told from this many days noted. */
export const FIRST_WEEK_DAYS = 7

export interface FirstWeekDay {
  date: string
  pain: number
  level: PainWeatherLevel
}

export interface FirstWeek {
  /** The first seven days noted, oldest first. */
  days: FirstWeekDay[]
  /** The lowest and highest pain of those days. */
  min: number
  max: number
  /** The day of the lowest pain (the first one if several), when the pain moved during the week. */
  softest?: string
  /** The weather seen most often (the lighter one when two are seen as often). */
  mostly: PainWeatherLevel
  /** The day of the clearest sky (the first one if several), when the sky changed during the week. */
  clearest?: string
}

/** The person's first week, or null when there is none to tell: too few days, the patterns already there, or a journal that is not new. */
export function firstWeek(entries: readonly { date: string; painLevel: number }[], today: string): FirstWeek | null {
  if (entries.length < FIRST_WEEK_DAYS || entries.length >= CURVE_FROM_DAYS) return null
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  if (!newJournal(sorted[0]!.date, today)) return null
  const days = sorted.slice(0, FIRST_WEEK_DAYS).map((e) => ({ date: e.date, pain: e.painLevel, level: levelForPainValue(e.painLevel) }))
  const pains = days.map((d) => d.pain)
  const min = Math.min(...pains)
  const max = Math.max(...pains)
  const counts = new Map<PainWeatherLevel, number>()
  for (const d of days) counts.set(d.level, (counts.get(d.level) ?? 0) + 1)
  const mostly = [...counts].sort(([la, a], [lb, b]) => b - a || la - lb)[0]![0]
  const levels = days.map((d) => d.level)
  const lightest = Math.min(...levels)
  return {
    days,
    min,
    max,
    softest: min < max ? days.find((d) => d.pain === min)!.date : undefined,
    mostly,
    clearest: lightest < Math.max(...levels) ? days.find((d) => d.level === lightest)!.date : undefined,
  }
}

/** The key of the week's message in the map of answered messages. */
export const FIRST_WEEK_KEY = 'firstWeek'
