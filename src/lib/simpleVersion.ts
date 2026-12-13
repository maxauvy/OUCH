// « Version simple »: three questions a day, each answered with a picture, for people who find the full form too much (an intellectual
// disability, reading difficulties, brain fog). The answers are written to the same fields as the full form, so the journal, the trends,
// the flares and the reports read them as they read any day; the day carries `simple: true` so the report can say which days were noted
// this way, as a 7 picked from five faces is not a 7 picked from eleven points.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { DailyEntry, Medication, MedicationIntake } from '../db/types.ts'
import { periodOn } from './medications.ts'
import { levelForPainValue } from './painWeather.ts'

/**
 * The pain of each face, from « Pas mal » to « Très très mal »: one value in each band of the day's weather (see `levelForPainValue`), so
 * the calendar, the sky and the shared image show the weather of the face that was touched. In the report's bands, 0 and 2 are mild,
 * 5 moderate, 7 and 9 severe.
 */
export const PAIN_FACES = [0, 2, 5, 7, 9] as const
export type PainFace = 0 | 1 | 2 | 3 | 4

/** The sleep quality (0–10, higher is better) of each face: « Bien », « Moyen », « Mal ». */
export const SLEEP_FACES = [8, 5, 2] as const
export type SleepFace = 0 | 1 | 2

export function painForFace(face: PainFace): number {
  return PAIN_FACES[face]
}

/** The face to show for a day already noted, in either form: the one of its weather, so a 6 noted on the full form shows « Beaucoup mal ». */
export function faceForPain(value: number): PainFace {
  return (levelForPainValue(value) - 1) as PainFace
}

export function sleepForFace(face: SleepFace): number {
  return SLEEP_FACES[face]
}

/** The face to show for a sleep quality already noted: the nearest of the three, halfway values going to the better one. */
export function faceForSleep(value: number): SleepFace {
  if (value >= 6.5) return 0
  if (value >= 3.5) return 1
  return 2
}

/** The medications asked about on that day: the ones taken every day (« scheduled ») with a course under way. Those taken when needed are
 * never asked: « Non » would read as a missed dose. */
export function dailyMedications(meds: readonly Medication[], date: string): Medication[] {
  return meds.filter((m) => m.regimen === 'scheduled' && periodOn(m, date) !== undefined)
}

/**
 * The day's intakes once a daily medication is answered: « Oui » is the prescribed number of doses, as the full form fills it in, and keeps
 * what was already noted for it (relief, side effects, another count); « Non » is a missed dose (`doses: 0`). The other medications'
 * intakes are left as they are.
 */
export function answerIntake(intakes: readonly MedicationIntake[] | undefined, med: Medication, date: string, taken: boolean): MedicationIntake[] {
  const others = (intakes ?? []).filter((i) => i.medicationId !== med.id)
  const before = (intakes ?? []).find((i) => i.medicationId === med.id)
  if (!taken) return [...others, { medicationId: med.id, doses: 0 }]
  if (before && before.doses !== 0) return [...others, before]
  return [...others, { ...before, medicationId: med.id, doses: periodOn(med, date)?.perDay ?? 1 }]
}

/** The days of a period noted in the simple version, among the days with a pain level: what the report says. */
export function simpleDayCount(entries: readonly Pick<DailyEntry, 'simple' | 'painLevel'>[]): number {
  return entries.filter((e) => e.simple === true && e.painLevel !== undefined).length
}
