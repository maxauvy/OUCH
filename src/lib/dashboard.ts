// « Mon tableau de bord » (early access): the period of the journal in small pictures, one tile per measure. Pure, tested in
// tests/dashboard.test.ts. Only figures the journal already holds; no score, no streak, nothing that says what causes what.
import type { LoggedEntry, Medication } from '../db/types.ts'
import { shiftISO } from './dates.ts'
import { type FlareEpisode, flareDaySet, flaresOverlapping } from './flares.ts'
import { goodDaySet } from './beforeGoodDays.ts'
import { pharmacyView } from './pharmacy.ts'

/** A strip holds at most this many cells: past it, consecutive days are averaged (90 days → 45 cells of two days). */
export const MAX_CELLS = 45
/** A measure gets its tile from this many noted days in the period. */
export const MIN_NOTED = 3
/** The pain is said lower or higher than the period before from this gap (points out of 10); under it, « about the same ». */
export const SAME_PAIN = 0.5

export type DashboardMeasure = 'sleep' | 'mood' | 'stress'

/** One cell of a strip: the mean of its days that were noted, undefined when none was. */
export interface Cell {
  from: string
  to: string
  value?: number
}

export interface MeasureTile {
  cells: Cell[]
  mean: number
  noted: number
}

export interface DashboardView {
  from: string
  to: string
  /** Days in the period, today included */
  days: number
  pain: (MeasureTile & { /** The mean of the period just before, as long (null under MIN_NOTED days there) */ before: number | null; trend: 'lower' | 'same' | 'higher' | null }) | null
  good: { days: number; noted: number } | null
  measures: Partial<Record<DashboardMeasure, MeasureTile>>
  /** Treatments taken every day: days taken out of days noted, all of them together; the as-needed ones: days with an intake. */
  meds: { taken: number; noted: number; names: string[]; asNeededDays: number } | null
  flares: { count: number; days: number; ongoing: boolean } | null
}

const pick: Record<DashboardMeasure, (e: LoggedEntry) => number | undefined> = {
  sleep: (e) => e.sleepHours,
  mood: (e) => e.moodLevel,
  stress: (e) => e.stressLevel,
}

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length

/** The days of [from, to] as cells, at most MAX_CELLS: each cell the mean of its noted days. */
export function cells(byDate: ReadonlyMap<string, LoggedEntry>, from: string, days: number, get: (e: LoggedEntry) => number | undefined): Cell[] {
  const per = Math.max(1, Math.ceil(days / MAX_CELLS))
  const out: Cell[] = []
  // The last cell ends today; the first one may be shorter.
  for (let end = days - 1; end >= 0; end -= per) {
    const start = Math.max(0, end - per + 1)
    const values: number[] = []
    for (let i = start; i <= end; i++) {
      const e = byDate.get(shiftISO(from, i))
      const v = e && get(e)
      if (typeof v === 'number') values.push(v)
    }
    out.unshift({ from: shiftISO(from, start), to: shiftISO(from, end), value: values.length ? mean(values) : undefined })
  }
  return out
}

function measure(entries: readonly LoggedEntry[], byDate: ReadonlyMap<string, LoggedEntry>, from: string, days: number, get: (e: LoggedEntry) => number | undefined): MeasureTile | null {
  const values = entries.map(get).filter((v): v is number => typeof v === 'number')
  if (values.length < MIN_NOTED) return null
  return { cells: cells(byDate, from, days, get), mean: mean(values), noted: values.length }
}

/**
 * The tiles for the period ending `today`: `days` long, or from the first noted day when null (« Tout »). A tile is null, or left out,
 * when its measure has too few days; the page shows only what there is.
 */
export function dashboardView(input: {
  entries: readonly LoggedEntry[]
  today: string
  days: number | null
  episodes?: readonly FlareEpisode[]
  medications?: readonly Medication[]
  /** Treatments are followed in the journal */
  medsTracked?: boolean
}): DashboardView {
  const { entries: all, today } = input
  const first = all.reduce<string | undefined>((m, e) => (!m || e.date < m ? e.date : m), undefined) ?? today
  const days = input.days ?? Math.round((Date.parse(today) - Date.parse(first)) / 86_400_000) + 1
  const from = shiftISO(today, -(days - 1))
  const entries = all.filter((e) => e.date >= from && e.date <= today)
  const byDate = new Map(entries.map((e) => [e.date, e]))

  const painTile = measure(entries, byDate, from, days, (e) => e.painLevel)
  const beforeFrom = shiftISO(from, -days)
  const beforeValues = all.filter((e) => e.date >= beforeFrom && e.date < from).map((e) => e.painLevel)
  const before = input.days !== null && beforeValues.length >= MIN_NOTED ? mean(beforeValues) : null
  const pain = painTile
    ? { ...painTile, before, trend: before === null ? null : painTile.mean <= before - SAME_PAIN ? ('lower' as const) : painTile.mean >= before + SAME_PAIN ? ('higher' as const) : ('same' as const) }
    : null

  const episodes = input.episodes ?? []
  const flareDays = flareDaySet([...episodes])
  const goodSet = goodDaySet(all, flareDays)
  const good = entries.length >= MIN_NOTED ? { days: entries.filter((e) => goodSet.has(e.date)).length, noted: entries.length } : null

  const measures: DashboardView['measures'] = {}
  for (const k of ['sleep', 'mood', 'stress'] as const) {
    const m = measure(entries, byDate, from, days, pick[k])
    if (m) measures[k] = m
  }

  let meds: DashboardView['meds'] = null
  if (input.medsTracked && input.medications?.length) {
    const view = pharmacyView({ entries: all, medications: input.medications, today, days })
    const scheduled = view.treatments.filter((t) => t.regimen === 'scheduled')
    const asNeeded = view.treatments.filter((t) => t.regimen !== 'scheduled')
    const noted = scheduled.reduce((s, t) => s + t.notedDays, 0)
    const asNeededDays = new Set(asNeeded.flatMap((t) => t.boxes.filter((b) => b.state === 'taken').map((b) => b.date))).size
    if (noted > 0 || asNeededDays > 0) meds = { taken: scheduled.reduce((s, t) => s + t.takenDays, 0), noted, names: scheduled.map((t) => t.med.name), asNeededDays }
  }

  const inside = flaresOverlapping([...episodes], from, today)
  const flares = inside.length
    ? {
        count: inside.length,
        days: inside.reduce((s, e) => s + Math.round((Date.parse(e.end > today ? today : e.end) - Date.parse(e.start < from ? from : e.start)) / 86_400_000) + 1, 0),
        ongoing: inside.some((e) => e.end >= today),
      }
    : null

  return { from, to: today, days, pain, good, measures, meds, flares }
}
