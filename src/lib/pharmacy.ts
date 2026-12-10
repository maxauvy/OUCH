// « Pour ton pharmacien »: what the person took over the last four weeks, drawn as a pill organiser to show at the counter. One box per day and
// per treatment: taken, marked missed, or not noted (a day without an entry is never read as missed). Taken « si besoin », a box holds as many
// small pills as intakes. Nothing here checks an interaction or a dose: the question goes to the pharmacist as the person wrote it.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { LoggedEntry, Medication, MedicationRegimen, MedicationStopReason, ReliefLevel } from '../db/types.ts'
import { shiftISO } from './dates.ts'
import { cleanLine, MAX_QUESTION_LENGTH } from './consultation.ts'

/** Days shown: four rows of a week. */
export const PHARMACY_DAYS = 28
/** Stopped treatments are listed for this long after their end. */
export const STOPPED_WITHIN_DAYS = 365
export const MAX_PHARMACY_QUESTIONS = 10

/** One day of one treatment: 'taken', 'missed' (marked 0), 'none' (an entry that day, no intake of it), 'blank' (no entry, or not taken then). */
export type BoxState = 'taken' | 'missed' | 'none' | 'blank'

export interface Box {
  date: string
  state: BoxState
  /** Intakes that day; 1 when taken without a count. */
  doses: number
  /** A side effect was noted with it that day. */
  effect: boolean
}

export interface PharmacyTreatment {
  med: Medication
  regimen: MedicationRegimen
  boxes: Box[]
  /** Days with at least one intake. */
  takenDays: number
  /** Scheduled: days marked missed, newest last. */
  missed: string[]
  /** Days the treatment could have been noted: an entry that day while it was being taken. */
  notedDays: number
  doses: number
  /** Intakes rated none / slight / moderate / strong. */
  relief: [number, number, number, number]
  /** Side effect as first written → days it was noted. */
  effects: { name: string; days: number }[]
  /** As needed: mean evening pain on days with an intake, and on the other noted days (each from 3 days). */
  painWith?: number
  painWithout?: number
}

export interface StoppedTreatment {
  med: Medication
  end: string
  reason?: MedicationStopReason
}

export interface PharmacyView {
  from: string
  to: string
  treatments: PharmacyTreatment[]
  stopped: StoppedTreatment[]
}

const activeOn = (med: Medication, date: string) => med.periods.some((p) => p.start <= date && (!p.end || p.end >= date))
const avg = (a: number[]) => (a.length >= 3 ? a.reduce((s, v) => s + v, 0) / a.length : undefined)

export function pharmacyView(input: { entries: readonly LoggedEntry[]; medications: readonly Medication[]; today: string; days?: number }): PharmacyView {
  const { entries, medications, today } = input
  const n = input.days ?? PHARMACY_DAYS
  const from = shiftISO(today, -(n - 1))
  const dates = Array.from({ length: n }, (_, i) => shiftISO(from, i))
  const byDate = new Map(entries.filter((e) => e.date >= from && e.date <= today).map((e) => [e.date, e]))

  const treatments: PharmacyTreatment[] = []
  for (const med of medications) {
    const intakeOn = (d: string) => byDate.get(d)?.intakes?.find((i) => i.medicationId === med.id)
    const active = dates.some((d) => activeOn(med, d))
    if (!active && !dates.some((d) => intakeOn(d))) continue
    const relief: [number, number, number, number] = [0, 0, 0, 0]
    const effects = new Map<string, { name: string; days: number }>()
    const painWith: number[] = []
    const painWithout: number[] = []
    let notedDays = 0
    const boxes = dates.map((date): Box => {
      const entry = byDate.get(date)
      const intake = intakeOn(date)
      const on = activeOn(med, date) || !!intake
      if (entry && on) notedDays++
      if (!intake) {
        if (entry && on && entry.painLevel !== undefined) painWithout.push(entry.painLevel)
        return { date, state: entry && on ? 'none' : 'blank', doses: 0, effect: false }
      }
      if (intake.relief !== undefined) relief[intake.relief as ReliefLevel]++
      const noted = (intake.sideEffects ?? []).map((s) => cleanLine(s, 60)).filter(Boolean)
      for (const s of noted) {
        const k = s.toLocaleLowerCase()
        const e = effects.get(k) ?? { name: s, days: 0 }
        e.days++
        effects.set(k, e)
      }
      const missed = intake.doses === 0
      if (entry?.painLevel !== undefined) (missed ? painWithout : painWith).push(entry.painLevel)
      return { date, state: missed ? 'missed' : 'taken', doses: missed ? 0 : (intake.doses ?? 1), effect: noted.length > 0 }
    })
    const taken = boxes.filter((b) => b.state === 'taken')
    const asNeeded = med.regimen !== 'scheduled'
    treatments.push({
      med,
      regimen: med.regimen,
      boxes,
      takenDays: taken.length,
      missed: boxes.filter((b) => b.state === 'missed').map((b) => b.date),
      notedDays,
      doses: taken.reduce((s, b) => s + b.doses, 0),
      relief,
      effects: [...effects.values()].sort((a, b) => b.days - a.days || a.name.localeCompare(b.name)),
      ...(asNeeded && avg(painWith) !== undefined && avg(painWithout) !== undefined ? { painWith: avg(painWith), painWithout: avg(painWithout) } : {}),
    })
  }
  const order = { scheduled: 0, asNeeded: 1, unspecified: 2 }
  treatments.sort((a, b) => order[a.regimen] - order[b.regimen] || a.med.name.localeCompare(b.med.name))

  const shown = new Set(treatments.map((t) => t.med.id))
  const stopped: StoppedTreatment[] = []
  for (const med of medications) {
    if (shown.has(med.id)) continue
    const last = med.periods[med.periods.length - 1]
    if (!last?.end || last.end > today || last.end < shiftISO(today, -STOPPED_WITHIN_DAYS)) continue
    stopped.push({ med, end: last.end, ...(last.stopReason ? { reason: last.stopReason } : {}) })
  }
  stopped.sort((a, b) => b.end.localeCompare(a.end))
  return { from, to: today, treatments, stopped }
}

/** The questions for the pharmacist, as kept: one line each, no blank, no repeat, within the limit. */
export function cleanPharmacyQuestions(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out: string[] = []
  for (const raw of v) {
    if (typeof raw !== 'string') continue
    const q = cleanLine(raw, MAX_QUESTION_LENGTH)
    if (q && !out.includes(q)) out.push(q)
    if (out.length >= MAX_PHARMACY_QUESTIONS) break
  }
  return out.length ? out : undefined
}
