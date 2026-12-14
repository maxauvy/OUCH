// « Version simple »: three questions a day, each answered with a picture, for people who find the full form too much (an intellectual
// disability, reading difficulties, brain fog). The answers are written to the same fields as the full form, so the journal, the trends,
// the flares and the reports read them as they read any day; the day carries `simple: true` so the report can say which days were noted
// this way, as a 7 picked from five faces is not a 7 picked from eleven points.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import { MEDICATION_MOMENTS } from '../db/types.ts'
import type { DailyEntry, FactorKey, Medication, MedicationIntake, MedicationMoment, Settings } from '../db/types.ts'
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

/** The moments of the day a medication of the simple setup is taken; their number is its prescribed doses a day. */
export const MOMENTS = MEDICATION_MOMENTS
export type Moment = MedicationMoment

/** A medication typed in the simple setup: taken every day from today, as many doses a day as moments ticked (one when none is). */
export function dailyMedication(input: { id: string; name: string; moments: readonly Moment[]; start: string; now: number }): Medication {
  const moments = MOMENTS.filter((m) => input.moments.includes(m))
  return {
    id: input.id,
    name: input.name.trim(),
    regimen: 'scheduled',
    ...(moments.length ? { moments } : {}),
    periods: [{ start: input.start, perDay: Math.max(1, moments.length) }],
    createdAt: input.now,
    updatedAt: input.now,
  }
}

/** When a medication is taken, said in words (« Le matin et le soir »), for its question: only while its moments still match the doses a
 * day of the course (a later change of posology in the full form would make them wrong); else nothing, and the screen says how often. */
export function momentsText(med: Medication, perDay: number, words: Record<Moment, string>, locale: string): string | undefined {
  const moments = med.moments ?? []
  if (!moments.length || moments.length !== perDay) return undefined
  const text = new Intl.ListFormat(locale, { type: 'conjunction' }).format(moments.map((m) => words[m]))
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
}

/** How many questions the day asks: the pain, one per daily medication, the sleep. */
export function questionCount(dailyMeds: number): number {
  return dailyMeds + 2
}

/**
 * What turning the simple version on changes, on top of the switch: the sleep is followed, as it is one of the questions. Nothing else
 * the person chose is touched (the simple day's page just does not show the suggestions or the card of the hard days), so turning it
 * off gives the app back as it was.
 */
export function simpleOnPatch(enabledFactors: readonly FactorKey[]): Pick<Settings, 'simpleVersion' | 'enabledFactors'> {
  return {
    simpleVersion: true,
    enabledFactors: enabledFactors.includes('sleep') ? [...enabledFactors] : [...enabledFactors, 'sleep'],
  }
}

/** What the simple version still asks or shows from the day's form: the sleep and the daily medications are questions, the body and a note
 * are offered after them, and the weather comes by itself. Every other followed factor is no longer asked. */
export const SIMPLE_KEEPS: readonly FactorKey[] = ['sleep', 'medications', 'painLocations', 'notes', 'weather']

/** « Nouveautés »: what a journal follows today that the simple version would no longer ask, so the note can say it with the person's own
 * words: the factors, in their order, then their own indicators still in use. */
export function notAskedInSimple(settings: Pick<Settings, 'enabledFactors' | 'ownIndicators'>): { factors: FactorKey[]; own: string[] } {
  return {
    factors: settings.enabledFactors.filter((f) => !SIMPLE_KEEPS.includes(f)),
    own: (settings.ownIndicators ?? []).filter((o) => !o.retired).map((o) => o.name),
  }
}

/** « L'écran du jour » in Réglages, one choice for what used to be the lighter form's switch: the full form, the lighter one on hard days,
 * or the simple version. */
export type DayPage = 'full' | 'light' | 'simple'

export function dayPageChoice(settings: Pick<Settings, 'simpleVersion' | 'lightFormEnabled'>): DayPage {
  return settings.simpleVersion ? 'simple' : settings.lightFormEnabled ? 'light' : 'full'
}

export function dayPagePatch(choice: DayPage, enabledFactors: readonly FactorKey[]): Partial<Settings> {
  if (choice === 'simple') return simpleOnPatch(enabledFactors)
  return { simpleVersion: false, lightFormEnabled: choice === 'light' }
}

/** The bands of the day's weather on the 0–10 scale (see `levelForPainValue`), as the report names them. */
export const WEATHER_BANDS = ['0–1', '2–3', '4–5', '6–7', '8–10'] as const

/** A day-by-level share (11 values, 0 to 10) summed into the five bands of the weather, one per face. */
export function byWeatherBand(distribution: readonly number[]): number[] {
  const bands = [0, 0, 0, 0, 0]
  distribution.forEach((share, level) => {
    bands[levelForPainValue(level) - 1] += share
  })
  return bands
}

/** The report's chart of the days by pain groups them by weather band when most days of the period were noted with the faces: an 11-point
 * chart would show gaps where no face lands (1, 3, 4…). */
export function groupByWeather(entries: readonly Pick<DailyEntry, 'simple' | 'painLevel'>[]): boolean {
  const logged = entries.filter((e) => e.painLevel !== undefined).length
  return logged > 0 && simpleDayCount(entries) * 2 > logged
}
