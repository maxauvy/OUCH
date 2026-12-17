// The period of the journal measured against the person's own habit, and « Ce qui ressort » from it (the card at the top of the
// journal's reading, components/trends/StandsOutCard.tsx). It was « Mon tableau de bord », in early access. Pure, tested in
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
/** « Ton habitude »: the days before the period that make it, and how many of them must be noted. */
export const USUAL_DAYS = 90
export const USUAL_MIN = 14

export type DashboardMeasure = 'sleep' | 'mood' | 'stress'

/** One cell of a strip: the mean of its days that were noted, undefined when none was. */
export interface Cell {
  from: string
  to: string
  value?: number
}

/** « Ton habitude »: the middle half of the values noted in the USUAL_DAYS before the period (from the lower to the upper quartile). */
export interface Usual {
  low: number
  high: number
  median: number
}

export interface MeasureTile {
  cells: Cell[]
  mean: number
  noted: number
  /** Null when the days before are too few (or for « Tout », which has no before) */
  usual: Usual | null
}

export interface DashboardView {
  from: string
  to: string
  /** Days in the period, today included */
  days: number
  pain: (MeasureTile & { /** The mean of the period just before, as long (null under MIN_NOTED days there, and for « Tout ») */ before: number | null }) | null
  good: { days: number; noted: number } | null
  measures: Partial<Record<DashboardMeasure, MeasureTile>>
  /** Treatments taken every day: days taken out of days noted, all of them together; the as-needed ones: days with an intake. */
  meds: {
    taken: number
    noted: number
    names: string[]
    asNeededDays: number
    /** Each treatment taken as needed: days with an intake, out of the days noted while it was in the list */
    asNeeded: { name: string; days: number; noted: number }[]
    /** Each everyday treatment with doses marked missed */
    missed: { name: string; n: number }[]
  } | null
  /** The flares that touch the period: their days inside it, each clipped to it, and which cells hold a flare day. */
  flares: { count: number; days: number; ongoing: boolean; spans: { start: string; end: string }[]; cells: boolean[] } | null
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

/** The value at `q` (0–1) of sorted values, between two neighbours when it falls between them. */
function quantile(sorted: number[], q: number): number {
  const at = (sorted.length - 1) * q
  const lo = Math.floor(at)
  return sorted[lo]! + (sorted[Math.min(lo + 1, sorted.length - 1)]! - sorted[lo]!) * (at - lo)
}

/** « Ton habitude » from the values noted on the days given: null under USUAL_MIN. */
export function usualOf(values: number[]): Usual | null {
  if (values.length < USUAL_MIN) return null
  const s = [...values].sort((a, b) => a - b)
  return { low: quantile(s, 0.25), high: quantile(s, 0.75), median: quantile(s, 0.5) }
}

function measure(entries: readonly LoggedEntry[], byDate: ReadonlyMap<string, LoggedEntry>, from: string, days: number, get: (e: LoggedEntry) => number | undefined, before: readonly LoggedEntry[] | null): MeasureTile | null {
  const values = entries.map(get).filter((v): v is number => typeof v === 'number')
  if (values.length < MIN_NOTED) return null
  const usual = before ? usualOf(before.map(get).filter((v): v is number => typeof v === 'number')) : null
  return { cells: cells(byDate, from, days, get), mean: mean(values), noted: values.length, usual }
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

  const episodes = input.episodes ?? []
  const flareDays = flareDaySet([...episodes])
  // « Ton habitude »: the 90 days before the period; for the pain, outside the flares (a flare is not the usual).
  const usualFrom = shiftISO(from, -USUAL_DAYS)
  const usualDays = input.days === null ? null : all.filter((e) => e.date >= usualFrom && e.date < from)
  const painTile = measure(entries, byDate, from, days, (e) => e.painLevel, usualDays && usualDays.filter((e) => !flareDays.has(e.date)))
  const beforeFrom = shiftISO(from, -days)
  const beforeValues = all.filter((e) => e.date >= beforeFrom && e.date < from).map((e) => e.painLevel)
  const before = input.days !== null && beforeValues.length >= MIN_NOTED ? mean(beforeValues) : null
  const pain = painTile ? { ...painTile, before } : null

  const goodSet = goodDaySet(all, flareDays)
  const good = entries.length >= MIN_NOTED ? { days: entries.filter((e) => goodSet.has(e.date)).length, noted: entries.length } : null

  const measures: DashboardView['measures'] = {}
  for (const k of ['sleep', 'mood', 'stress'] as const) {
    const m = measure(entries, byDate, from, days, pick[k], usualDays)
    if (m) measures[k] = m
  }

  let meds: DashboardView['meds'] = null
  if (input.medsTracked && input.medications?.length) {
    const view = pharmacyView({ entries: all, medications: input.medications, today, days })
    const scheduled = view.treatments.filter((t) => t.regimen === 'scheduled')
    const asNeeded = view.treatments.filter((t) => t.regimen !== 'scheduled')
    const noted = scheduled.reduce((s, t) => s + t.notedDays, 0)
    const asNeededDays = new Set(asNeeded.flatMap((t) => t.boxes.filter((b) => b.state === 'taken').map((b) => b.date))).size
    if (noted > 0 || asNeededDays > 0)
      meds = {
        taken: scheduled.reduce((s, t) => s + t.takenDays, 0),
        noted,
        names: scheduled.map((t) => t.med.name),
        asNeededDays,
        asNeeded: asNeeded.map((t) => ({ name: t.med.name, days: t.takenDays, noted: t.notedDays })),
        missed: scheduled.filter((t) => t.missed.length > 0).map((t) => ({ name: t.med.name, n: t.missed.length })),
      }
  }

  const inside = flaresOverlapping([...episodes], from, today)
  const spans = inside.map((e) => ({ start: e.start < from ? from : e.start, end: e.end > today ? today : e.end })).sort((a, b) => a.start.localeCompare(b.start))
  const flares = inside.length
    ? {
        count: inside.length,
        days: spans.reduce((s, e) => s + Math.round((Date.parse(e.end) - Date.parse(e.start)) / 86_400_000) + 1, 0),
        ongoing: inside.some((e) => e.end >= today),
        spans,
        cells: cells(new Map(), from, days, () => undefined).map((c) => spans.some((e) => e.start <= c.to && e.end >= c.from)),
      }
    : null

  return { from, to: today, days, pain, good, measures, meds, flares }
}

/** « Mes mesures » has something to draw: the sleep, the mood or the stress noted on MIN_NOTED days at least, in the whole journal. */
export function measuresNoted(entries: readonly LoggedEntry[]): boolean {
  return (['sleep', 'mood', 'stress'] as const).some((k) => entries.filter((e) => typeof pick[k](e) === 'number').length >= MIN_NOTED)
}

// ---- « Ce qui ressort »: at most three findings above the tiles, each with what can be done next. ----

/** A measure is said to stand out when its mean over the period leaves « ton habitude », over this many noted days at least. */
export const FINDING_MIN_DAYS = 5
/** A treatment taken as needed stands out from this share of the days noted (about 10 days a month, the usual mark for painkillers taken
 * too often), over this many days at least. */
export const AS_NEEDED_SHARE = 1 / 3
export const AS_NEEDED_MIN_DAYS = 7
/** Everyday doses marked missed: a finding from this many in the period. */
export const MISSED_MIN = 3
export const MAX_FINDINGS = 3
/** A finding's mean and habit are read rounded, as the card shows them: a tenth of a point on a 0-10 scale, a quarter of an hour for sleep.
 * A mean only just out of its habit (4.96 against a habit from 5) would read « 5,0 sur 10 (habitude 5 à 7) »: said only once the gap shows. */
const SHOWN_STEP: Record<'pain' | DashboardMeasure, number> = { pain: 0.1, sleep: 0.25, mood: 0.1, stress: 0.1 }
const shown = (v: number, step: number) => Math.round(v / step) * step

export type Finding<L> =
  | { kind: 'outside'; measure: 'pain' | DashboardMeasure; way: 'up' | 'down'; mean: number; usual: Usual }
  | { kind: 'lead'; lead: L }
  | { kind: 'asNeeded'; name: string; days: number; noted: number }
  | { kind: 'missed'; name: string; n: number }

/**
 * What stands out in the period, most useful first: the pain out of its habit, then a lead of the journal (an action can be tried),
 * the other measures out of their habit (the furthest first), a treatment taken as needed on most days, doses marked missed. Leads come
 * from Tendances as they are (same bar, same choices); the rest only says where a mean sits against the person's own habit.
 */
export function findings<L>(view: DashboardView, leads: readonly L[]): Finding<L>[] {
  const outside: (Finding<L> & { kind: 'outside'; far: number })[] = []
  const tiles: ['pain' | DashboardMeasure, MeasureTile | null | undefined][] = [['pain', view.pain], ...(['sleep', 'mood', 'stress'] as const).map((k) => [k, view.measures[k]] as ['pain' | DashboardMeasure, MeasureTile | undefined])]
  for (const [measure, m] of tiles) {
    if (!m?.usual || m.noted < FINDING_MIN_DAYS) continue
    const width = Math.max(m.usual.high - m.usual.low, 0.5)
    const step = SHOWN_STEP[measure]
    // Out of the habit as the card writes it: compared once rounded (see SHOWN_STEP).
    const mean = shown(m.mean, step)
    if (mean <= shown(m.usual.high, step) && mean >= shown(m.usual.low, step)) continue
    if (m.mean > m.usual.high) outside.push({ kind: 'outside', measure, way: 'up', mean: m.mean, usual: m.usual, far: (m.mean - m.usual.high) / width })
    else if (m.mean < m.usual.low) outside.push({ kind: 'outside', measure, way: 'down', mean: m.mean, usual: m.usual, far: (m.usual.low - m.mean) / width })
  }
  const strip = ({ far: _far, ...f }: Finding<L> & { far: number }): Finding<L> => f
  const pain = outside.filter((f) => f.measure === 'pain').map(strip)
  const others = outside.filter((f) => f.measure !== 'pain').sort((a, b) => b.far - a.far).map(strip)
  const asNeeded: Finding<L>[] = (view.meds?.asNeeded ?? [])
    .filter((t) => t.days >= AS_NEEDED_MIN_DAYS && t.noted > 0 && t.days / t.noted >= AS_NEEDED_SHARE)
    .sort((a, b) => b.days / b.noted - a.days / a.noted)
    .map((t) => ({ kind: 'asNeeded', ...t }))
  const missed: Finding<L>[] = (view.meds?.missed ?? []).filter((t) => t.n >= MISSED_MIN).map((t) => ({ kind: 'missed', ...t }))
  const lead: Finding<L>[] = leads.slice(0, 1).map((l) => ({ kind: 'lead', lead: l }))
  return [...pain, ...lead, ...others, ...asNeeded, ...missed].slice(0, MAX_FINDINGS)
}
