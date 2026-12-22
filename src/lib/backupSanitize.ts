// A backup is decrypted with a password, but nothing says the file was made
// by this app: it may be corrupted, or crafted. Whatever it holds ends up in
// IndexedDB and is read back by every screen, so a wrongly typed field
// (`intakes` that is not a list, a `painLevel` that is text…) would crash the
// app at each launch. Everything is rebuilt here field by field: only known
// keys with the right type and range are kept, and an entry or medication
// that cannot stand on its own is skipped rather than half-imported.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import {
  ALL_FACTORS,
  CONSULTATION_KINDS,
  DOSE_UNITS,
  ILLNESSES,
  HEADACHE_DURATIONS,
  ILLNESS_STATUSES,
  JOINTS,
  LEG_PAIN_LEVELS,
  MORNING_STIFFNESS_BANDS,
  NIGHT_WAKINGS,
  PERIOD_FLOWS,
  REFRESHED_LEVELS,
  SYMPTOM_TAGS,
  SENSORY_STIMULI,
  MEDICATION_REGIMENS,
  MEDICATION_MOMENTS,
  MEDICATION_STOP_REASONS,
  PHYSIO_EXERCISES_ANSWERS,
  PHYSIO_SKIP_REASONS,
  PHYSIO_HOME_CHECK_ANSWERS,
} from '../db/types.ts'
import type { PhysioSeries } from '../db/types.ts'
import type {
  DailyEntry,
  Dose,
  Headache,
  JointsFelt,
  LegacyDailyEntry,
  LegacySettings,
  Medication,
  MedicationIntake,
  MedicationPeriod,
  NightWakings,
  ReliefLevel,
  Settings,
  Consultation,
  LastConsultation,
  PastConsultation,
  Prescription,
  MarkedFlare,
  WeatherInfo,
} from '../db/types.ts'
import { cleanZones } from './bodyZones.ts'
import { cleanOtherName, FIRST_DIAGNOSIS_YEAR } from './illnessStatus.ts'
import type { LeadChoices } from './leads.ts'
import { MAX_TRIAL_HISTORY, type LeadTrial, type TrialArm } from './leadTrial.ts'
import { makePrescription } from './prescription.ts'
import { careSheetFromBackup } from './careSheet.ts'
import { cleanSettleDays } from './treatmentReview.ts'
import { cleanGestures } from './gestures.ts'
import { currentActionKey, currentLabel, currentLabels } from './renamedSuggestions.ts'
import { planFromBackup } from './hardDaysPlan.ts'
import { cleanPainWords } from './painWords.ts'
import { cleanMdphGestures } from './mdph.ts'
import { cleanParcours } from './mdphParcours.ts'
import { cleanDecisions } from './decisions.ts'
import { yearWishFromBackup } from './yearReview.ts'
import { isISODate } from './dates.ts'
import { sanitizeOwnIndicators, sanitizeOwnValues } from './ownIndicators.ts'
import { cleanGoalRatings, cleanGoals, cleanHome, cleanPartDone, MAX_SERIES_QUESTION } from './physio.ts'
import { noteFromBackup } from './goodDayNote.ts'
import { cleanPharmacyQuestions } from './pharmacy.ts'
import { cleanPsySections } from './psySession.ts'
import { cleanKept } from './consultation.ts'
import { FLARE_NOTE_MAX } from './sharedFlare.ts'
import { cleanFactors, cleanNote, MAX_MARKED } from './markedFlares.ts'
import { capPast, cleanDoctor, cleanLine, withAsked, MAX_GOAL_LENGTH, MAX_NOTES_LENGTH, MAX_QUESTIONS, MAX_QUESTION_LENGTH } from './consultation.ts'

/** Far above any real journal (a hundred years is ~36 500 days). */
const MAX_ENTRIES = 40_000
const MAX_MEDICATIONS = 2_000
const MAX_TEXT = 10_000
const MAX_SHORT_TEXT = 200
const MAX_LIST = 200

type Raw = Record<string, unknown>

function isRecord(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function num(v: unknown, min: number, max: number): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined
}

function str(v: unknown, max = MAX_SHORT_TEXT): string | undefined {
  return typeof v === 'string' ? v.slice(0, max) : undefined
}

/** An identifier kept as a key or looked up in a map: never one of the names that mean something to JavaScript objects. */
const RESERVED_IDS: readonly string[] = ['__proto__', 'constructor', 'prototype']

function identifier(v: unknown): string | undefined {
  const id = str(v, 100)
  return id && !RESERVED_IDS.includes(id) ? id : undefined
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined
}

function strings(v: unknown, max = MAX_SHORT_TEXT): string[] | undefined {
  if (!Array.isArray(v)) return undefined
  return v.filter((s): s is string => typeof s === 'string').slice(0, MAX_LIST).map((s) => s.slice(0, max))
}

/** Statuses by known illness, each one of the two allowed words. */
function illnessStatus(v: unknown): Settings['illnessStatus'] {
  if (!isRecord(v)) return undefined
  const out: NonNullable<Settings['illnessStatus']> = {}
  for (const illness of ILLNESSES) {
    const status = oneOf(v[illness], ILLNESS_STATUSES)
    if (status) out[illness] = status
  }
  return out
}

/** Diagnosis years by known illness, kept only for an illness declared
 * diagnosed, as a whole year from 1900 to this year. */
function illnessYear(v: unknown, status: unknown): Settings['illnessYear'] {
  if (!isRecord(v) || !isRecord(status)) return undefined
  const thisYear = new Date().getFullYear()
  const out: NonNullable<Settings['illnessYear']> = {}
  for (const illness of ILLNESSES) {
    const year = v[illness]
    if (status[illness] === 'diagnosed' && typeof year === 'number' && Number.isInteger(year) && year >= FIRST_DIAGNOSIS_YEAR && year <= thisYear) out[illness] = year
  }
  return out
}

/** Drops the keys whose value is undefined, so a merge never overwrites
 * something with "nothing". */
function defined<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

function timestamp(v: unknown, fallback: number): number {
  return num(v, 0, 8.64e15) ?? fallback
}

function weather(v: unknown): WeatherInfo | undefined {
  if (!isRecord(v)) return undefined
  const source = oneOf(v.source, ['auto', 'manual'] as const)
  if (!source) return undefined
  return defined({
    source,
    condition: oneOf(v.condition, ['ensoleille', 'variable', 'nuageux', 'pluvieux', 'orageux', 'neige'] as const),
    tempC: num(v.tempC, -100, 100),
    pressureHpa: num(v.pressureHpa, 0, 2000),
    pressureDeltaFromPrevious: num(v.pressureDeltaFromPrevious, -500, 500),
  })
}

function intakes(v: unknown): MedicationIntake[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out: MedicationIntake[] = []
  for (const raw of v.slice(0, MAX_LIST)) {
    if (!isRecord(raw)) continue
    const medicationId = identifier(raw.medicationId)
    if (!medicationId) continue
    out.push(
      defined({
        medicationId,
        doses: num(raw.doses, 0, 1000),
        relief: typeof raw.relief === 'number' && [0, 1, 2, 3].includes(raw.relief) ? (raw.relief as ReliefLevel) : undefined,
        sideEffects: strings(raw.sideEffects),
      })
    )
  }
  return out
}

function bool(v: unknown): boolean | undefined {
  return typeof v === 'boolean' ? v : undefined
}

function jointsFelt(v: unknown): JointsFelt | undefined {
  if (!isRecord(v) || typeof v.yes !== 'boolean') return undefined
  // The joints only go with a "yes"; an unknown one, or a repeat, is dropped.
  const joints = v.yes ? [...new Set(strings(v.joints)?.filter((j) => (JOINTS as readonly string[]).includes(j)))] : []
  return joints.length ? { yes: true, joints: joints as NonNullable<JointsFelt['joints']> } : { yes: v.yes }
}

function headache(v: unknown): Headache | undefined {
  if (!isRecord(v) || typeof v.today !== 'boolean') return undefined
  // The details only go with a headache that day.
  if (!v.today) return { today: false }
  return defined({
    today: true,
    duration: oneOf(v.duration, HEADACHE_DURATIONS),
    aura: bool(v.aura),
    nausea: bool(v.nausea),
    sensitivity: bool(v.sensitivity),
    triggers: strings(v.triggers, 60)?.slice(0, 20),
    acuteMed: bool(v.acuteMed),
  })
}

/** Null when the entry cannot be used (no valid day, or a pain level that is
 * not a number from 0 to 10). */
export function sanitizeEntry(raw: unknown, now = Date.now()): LegacyDailyEntry | null {
  if (!isRecord(raw) || !isISODate(raw.date)) return null
  // A day saved without a pain level (a zone tapped, a note typed) is valid;
  // a pain level that is present but unusable is not.
  const painLevel = num(raw.painLevel, 0, 10)
  if (painLevel === undefined && raw.painLevel != null) return null
  return defined({
    date: raw.date,
    // Without a creation time, noon of the day itself: `now` would make every
    // such day look written down late once restored.
    createdAt: timestamp(raw.createdAt, new Date(`${raw.date}T12:00:00`).getTime()),
    updatedAt: timestamp(raw.updatedAt, now),
    painLevel,
    fatigueLevel: num(raw.fatigueLevel, 0, 10),
    sleepQuality: num(raw.sleepQuality, 0, 10),
    sleepHours: num(raw.sleepHours, 0, 24),
    stressLevel: num(raw.stressLevel, 0, 10),
    brainFog: num(raw.brainFog, 0, 10),
    moodLevel: num(raw.moodLevel, 0, 10),
    activityLevel: num(raw.activityLevel, 0, 10),
    morningStiffness: oneOf(raw.morningStiffness, MORNING_STIFFNESS_BANDS),
    morningStiffnessSeverity: num(raw.morningStiffnessSeverity, 0, 10),
    nightWakings: typeof raw.nightWakings === 'number' && (NIGHT_WAKINGS as readonly number[]).includes(raw.nightWakings) ? (raw.nightWakings as NightWakings) : undefined,
    dailyInterference: num(raw.dailyInterference, 0, 10),
    wakingRefreshed: oneOf(raw.wakingRefreshed, REFRESHED_LEVELS),
    jointsFelt: jointsFelt(raw.jointsFelt),
    periodFlow: oneOf(raw.periodFlow, PERIOD_FLOWS),
    offCycleBleeding: bool(raw.offCycleBleeding),
    bowelPain: bool(raw.bowelPain),
    urinary: bool(raw.urinary),
    headache: headache(raw.headache),
    legPain: oneOf(raw.legPain, LEG_PAIN_LEVELS),
    symptomTags: (() => {
      const tags = strings(raw.symptomTags)
      return tags && [...new Set(tags.filter((t) => (SYMPTOM_TAGS as readonly string[]).includes(t)))] as DailyEntry['symptomTags']
    })(),
    spasms: num(raw.spasms, 0, 10),
    feverInfection: bool(raw.feverInfection),
    newSymptom: bool(raw.newSymptom),
    contributors: (() => {
      const list = cleanFactors(strings(raw.contributors))
      return list.length ? list : undefined
    })(),
    restDay: raw.restDay === true ? true : undefined,
    simple: raw.simple === true ? (true as const) : undefined,
    sensorySensitivity: num(raw.sensorySensitivity, 0, 10),
    painWords: (() => {
      const words = cleanPainWords(raw.painWords)
      return words && words.length ? words : undefined
    })(),
    sensoryStimuli: (() => {
      const list = strings(raw.sensoryStimuli)
      return list && ([...new Set(list.filter((s) => (SENSORY_STIMULI as readonly string[]).includes(s)))] as DailyEntry['sensoryStimuli'])
    })(),
    weather: weather(raw.weather),
    intakes: intakes(raw.intakes),
    // Free-text medication names of backups from before the registry existed.
    medications: strings(raw.medications),
    positiveActions: (() => {
      const list = strings(raw.positiveActions)
      return list && currentLabels(list)
    })(),
    physioExercises: oneOf(raw.physioExercises, PHYSIO_EXERCISES_ANSWERS),
    physioSkipReason: oneOf(raw.physioSkipReason, PHYSIO_SKIP_REASONS),
    // « Ça a tiré » with « done » only; the gentle version is a day in part.
    physioStrain: raw.physioStrain === true && raw.physioExercises === 'done' ? (true as const) : undefined,
    physioGoals: cleanGoalRatings(raw.physioGoals),
    physioGentle: raw.physioGentle === true && raw.physioExercises === 'part' ? (true as const) : undefined,
    // « Lesquels ? » on a day in part only (not the gentle version).
    physioPartDone: raw.physioExercises === 'part' && raw.physioGentle !== true ? cleanPartDone(raw.physioPartDone) : undefined,
    // Zones of every version are valid; an unknown one (or a repeat) is dropped.
    painLocations: (() => {
      const zones = strings(raw.painLocations)
      return zones && cleanZones(zones)
    })(),
    periodDay: typeof raw.periodDay === 'boolean' ? raw.periodDay : undefined,
    notes: str(raw.notes, MAX_TEXT),
    own: sanitizeOwnValues(raw.own),
  })
}

function dose(v: unknown): Dose | undefined {
  if (!isRecord(v)) return undefined
  const amount = num(v.amount, 0, 1_000_000)
  const unit = oneOf(v.unit, DOSE_UNITS)
  return amount !== undefined && unit ? { amount, unit } : undefined
}

function periods(v: unknown): MedicationPeriod[] {
  if (!Array.isArray(v)) return []
  const out: MedicationPeriod[] = []
  for (const raw of v.slice(0, MAX_LIST)) {
    if (!isRecord(raw) || !isISODate(raw.start)) continue
    out.push(
      defined({
        start: raw.start,
        end: isISODate(raw.end) ? raw.end : undefined,
        dose: dose(raw.dose),
        perDay: num(raw.perDay, 0, 1000),
        stopReason: oneOf(raw.stopReason, MEDICATION_STOP_REASONS),
      })
    )
  }
  return out
}

/** Null when the medication has no id or name. */
/** The moments of a medication: known ones only, each once, in the day's order; none is no list. */
function cleanMoments(v: unknown): Medication['moments'] {
  if (!Array.isArray(v)) return undefined
  const list = MEDICATION_MOMENTS.filter((m) => v.includes(m))
  return list.length ? list : undefined
}

export function sanitizeMedication(raw: unknown, now = Date.now()): Medication | null {
  if (!isRecord(raw)) return null
  const id = identifier(raw.id)
  const name = str(raw.name)?.trim()
  if (!id || !name) return null
  return defined({
    id,
    name,
    regimen: oneOf(raw.regimen, MEDICATION_REGIMENS) ?? 'unspecified',
    reason: str(raw.reason),
    settleDays: cleanSettleDays(raw.settleDays),
    moments: cleanMoments(raw.moments),
    periods: periods(raw.periods),
    createdAt: timestamp(raw.createdAt, now),
    updatedAt: timestamp(raw.updatedAt, now),
  })
}

const MAX_LEAD_CHOICES = 100

/** What was answered to each lead: a known answer, when, and the numbers it was given on. */
/** « Suivi kiné »: a series of a sensible size, from a real day. */
function physioSeries(v: unknown): PhysioSeries | undefined {
  if (!isRecord(v) || !isISODate(v.start) || typeof v.total !== 'number' || !Number.isInteger(v.total) || v.total < 1 || v.total > 60) return undefined
  const goalsEnd = cleanGoalRatings(v.goalsEnd)
  const question = typeof v.question === 'string' ? v.question.replace(/\s+/g, ' ').trim().slice(0, MAX_SERIES_QUESTION) : ''
  return { total: v.total, start: v.start, ...(v.kept === true ? { kept: true as const } : {}), ...(goalsEnd ? { goalsEnd } : {}), ...(question ? { question } : {}), ...(v.closed === true ? { closed: true as const } : {}), ...(isISODate(v.closedOn) ? { closedOn: v.closedOn } : {}), ...(v.resultSeen === true ? { resultSeen: true as const } : {}) }
}

/** « Tes séances de kiné sont finies ? » answered « Pas encore »: for which last session, on which day, and whether it was the second time. */
function physioEndAsk(v: unknown): Settings['physioEndAsk'] {
  if (!isRecord(v) || !isISODate(v.last) || !isISODate(v.on)) return undefined
  return { last: v.last, on: v.on, ...(v.again === true ? { again: true as const } : {}) }
}

function leadChoices(v: unknown): LeadChoices | undefined {
  if (!isRecord(v)) return undefined
  const entries = Object.entries(v).slice(0, MAX_LEAD_CHOICES)
  const out: LeadChoices = {}
  for (const [key, raw] of entries) {
    if (key.length > MAX_SHORT_TEXT || !isRecord(raw)) continue
    const choice = oneOf(raw.choice, ['kept', 'dismissed'] as const)
    const at = num(raw.at, 0, Number.MAX_SAFE_INTEGER)
    const gap = num(raw.gap, -10, 10)
    const days = num(raw.days, 0, MAX_ENTRIES)
    if (choice && at !== undefined && gap !== undefined && days !== undefined) out[currentActionKey(key)] = { choice, at, gap, days }
  }
  // Nothing in the file was usable: keep what this device holds, rather than clearing it.
  return entries.length > 0 && Object.keys(out).length === 0 ? undefined : out
}

/** A trial: a known kind of key, its action, a first and last day a few days apart and, when the days were drawn, one arm per day. */
function leadTrial(v: unknown): LeadTrial | undefined {
  if (!isRecord(v)) return undefined
  const key = str(v.key)
  const action = str(v.action)
  if (!key?.startsWith('action:') || !action?.trim() || !isISODate(v.start) || !isISODate(v.end)) return undefined
  const days = (Date.parse(`${v.end}T12:00:00Z`) - Date.parse(`${v.start}T12:00:00Z`)) / 86_400_000
  if (!(days >= 0 && days <= 30)) return undefined
  const trial: LeadTrial = { key: currentActionKey(key), action: currentLabel(action), start: v.start, end: v.end }
  if (v.plan === undefined) return trial
  // A draw that does not cover the days exactly would compare the wrong days: the trial is dropped rather than misread.
  const plan = Array.isArray(v.plan) && v.plan.length === days + 1 && v.plan.every((a) => a === 'with' || a === 'without') ? (v.plan as TrialArm[]) : undefined
  return plan
    ? { ...trial, plan, ...(v.byDoctor === true ? { byDoctor: true as const } : {}), ...(isISODate(v.turned) && v.turned >= v.start && v.turned <= v.end ? { turned: v.turned } : {}) }
    : undefined
}

/** The weeks closed: each one well formed, a cap of them. */
function leadTrialHistory(v: unknown): LeadTrial[] | undefined {
  if (!Array.isArray(v)) return undefined
  const weeks = v.slice(0, MAX_TRIAL_HISTORY).flatMap((t) => leadTrial(t) ?? [])
  // Nothing in the file was usable: keep what this device holds, rather than clearing it.
  return v.length > 0 && weeks.length === 0 ? undefined : weeks
}

/** An appointment being prepared: a real day, and the questions kept as clean lines. */
function consultation(v: unknown): Consultation | undefined {
  if (!isRecord(v) || !isISODate(v.date)) return undefined
  const questions = (strings(v.questions, MAX_QUESTION_LENGTH) ?? []).map((q) => cleanLine(q)).filter(Boolean).slice(0, MAX_QUESTIONS)
  const goal = typeof v.goal === 'string' ? cleanLine(v.goal, MAX_GOAL_LENGTH) : ''
  const kind = oneOf(v.kind, CONSULTATION_KINDS)
  const doctor = typeof v.doctor === 'string' ? cleanDoctor(v.doctor) : undefined
  return withAsked({ date: v.date, ...(kind ? { kind } : {}), ...(doctor ? { doctor } : {}), questions, ...(goal ? { goal } : {}) }, strings(v.asked, MAX_QUESTION_LENGTH) ?? [])
}

/** The appointments that took place: a real day, a known kind (the family doctor's when unsaid), a clean name and note, newest first. */
function pastConsultationList(v: unknown): PastConsultation[] | undefined {
  if (!Array.isArray(v)) return undefined
  const list = v.flatMap((p): PastConsultation[] => {
    if (!isRecord(p) || !isISODate(p.date)) return []
    const kind = oneOf(p.kind, CONSULTATION_KINDS) ?? 'gp'
    const doctor = typeof p.doctor === 'string' ? cleanDoctor(p.doctor) : undefined
    const notes = typeof p.notes === 'string' ? p.notes.trim().slice(0, MAX_NOTES_LENGTH) : ''
    const questions = (strings(p.questions, MAX_QUESTION_LENGTH) ?? []).map((q) => cleanLine(q)).filter(Boolean).slice(0, MAX_QUESTIONS)
    const goal = typeof p.goal === 'string' ? cleanLine(p.goal, MAX_GOAL_LENGTH) : ''
    const decisions = cleanDecisions(p.decisions)
    return [{ date: p.date, kind, ...(doctor ? { doctor } : {}), ...(notes ? { notes } : {}), ...(questions.length ? { questions } : {}), ...(goal ? { goal } : {}), ...(decisions ? { decisions } : {}) }]
  })
  // Nothing in the file was usable: keep what this device holds, rather than clearing it.
  if (v.length > 0 && list.length === 0) return undefined
  return capPast(list)
}

function lastConsultation(v: unknown): LastConsultation | undefined {
  if (!isRecord(v) || !isISODate(v.date)) return undefined
  const notes = typeof v.notes === 'string' ? v.notes.trim().slice(0, MAX_NOTES_LENGTH) : ''
  return notes ? { date: v.date, notes } : { date: v.date }
}

function prescription(v: unknown): Prescription | undefined {
  if (!isRecord(v) || !isISODate(v.start) || typeof v.months !== 'number' || typeof v.remindDays !== 'number') return undefined
  return makePrescription(v.start, v.months, v.remindDays, typeof v.label === 'string' ? v.label : undefined) ?? undefined
}

/** The marked periods: a real first day, an end that does not come before it, the factors the app knows, a short note. */
function markedFlares(v: unknown): MarkedFlare[] | undefined {
  if (!Array.isArray(v)) return undefined
  const list = v.slice(0, MAX_MARKED).flatMap((f): MarkedFlare[] => {
    if (!isRecord(f) || !isISODate(f.start)) return []
    const end = isISODate(f.end) && f.end >= f.start ? f.end : undefined
    if (f.end !== undefined && !end) return []
    const note = typeof f.note === 'string' ? cleanNote(f.note) : undefined
    return [{ start: f.start, ...(end ? { end } : {}), factors: cleanFactors(strings(f.factors)), ...(note ? { note } : {}) }]
  })
  // Nothing in the file was usable: keep what this device holds, rather than clearing it.
  return v.length > 0 && list.length === 0 ? undefined : list
}

/** Settings a backup deliberately does not carry: where copies go from this device (its own link to Dropbox or WebDAV, made again
 * by connecting), the day's forecast kept for a few hours, the day the full form was asked for and the day the psy screen was sorted (today only). Every other setting
 * goes in the file and comes back (tests/backupSettings.test.ts checks that each one is in one list or the other). */
export const DEVICE_ONLY_SETTINGS = ['id', 'autoBackup', 'forecastCache', 'fullFormDay', 'psySortedOn'] as const

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

function agendaReminder(v: unknown): Settings['agendaReminder'] {
  if (!isRecord(v) || typeof v.time !== 'string' || !HHMM.test(v.time)) return undefined
  const sequence = typeof v.sequence === 'number' && Number.isInteger(v.sequence) ? num(v.sequence, 0, 100_000) : undefined
  return sequence === undefined ? undefined : { time: v.time, sequence }
}

function hardDaysSeen(v: unknown): Settings['hardDaysSeen'] {
  if (!isRecord(v) || !isISODate(v.start) || !isISODate(v.date) || typeof v.dismissed !== 'boolean') return undefined
  return { start: v.start, date: v.date, dismissed: v.dismissed }
}

function leadsSeen(v: unknown): Settings['leadsSeen'] {
  if (!isRecord(v)) return undefined
  const later: NonNullable<NonNullable<Settings['leadsSeen']>['later']> = {}
  if (isRecord(v.later)) {
    for (const [key, m] of Object.entries(v.later).slice(0, MAX_LIST)) {
      if (RESERVED_IDS.includes(key) || key.length > MAX_SHORT_TEXT || !isRecord(m)) continue
      const count = typeof m.count === 'number' && Number.isInteger(m.count) ? num(m.count, 0, 10) : undefined
      if (count === undefined) continue
      later[key] = defined({ count, until: isISODate(m.until) ? m.until : undefined, done: typeof m.done === 'boolean' ? m.done : undefined, on: isISODate(m.on) ? m.on : undefined })
    }
  }
  const trends = strings(v.trends)
  const declined = strings(v.declined)
  // Nothing usable: what this device has seen stays as it is.
  if (!trends && !declined && !Object.keys(later).length) return undefined
  return { trends: trends ?? [], declined: declined ?? [], ...(Object.keys(later).length ? { later } : {}) }
}

function consultationCardClosed(v: unknown): Settings['consultationCardClosed'] {
  if (!isRecord(v) || !isISODate(v.date)) return undefined
  const kind = oneOf(v.kind, ['soon', 'today', 'after'] as const)
  return kind ? { date: v.date, kind } : undefined
}

function prescriptionCardState(v: unknown): Settings['prescriptionCardState'] {
  if (!isRecord(v) || !isISODate(v.start)) return undefined
  return defined({ start: v.start, closed: typeof v.closed === 'boolean' ? v.closed : undefined, snoozeUntil: isISODate(v.snoozeUntil) ? v.snoozeUntil : undefined })
}

/** The image for relatives: only its key and its link, so that after a reinstall and a new link to Dropbox the same image is updated
 * and the relative's OUCH Duo keeps working. What was last sent, and when, belongs to the device that sent it. */
function weatherShare(v: unknown): Settings['weatherShare'] {
  if (!isRecord(v) || typeof v.key !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(v.key)) return undefined
  let link: string | undefined
  if (typeof v.link === 'string' && v.link.length <= 500) {
    try {
      const u = new URL(v.link)
      if (u.protocol === 'https:' && (u.hostname === 'www.dropbox.com' || u.hostname === 'dropbox.com')) link = u.toString()
    } catch {
      // Not a link: the next image makes one.
    }
  }
  return defined({ key: v.key, link })
}

/** Only what is valid is kept, and nothing is filled in: a setting the file
 * does not (validly) hold stays as it is on this device. */
export function sanitizeSettings(raw: unknown): LegacySettings | undefined {
  if (!isRecord(raw)) return undefined
  const factors: readonly string[] = [...ALL_FACTORS, 'cycle']
  const time = typeof raw.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.reminderTime)
  const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined)
  return defined({
    enabledFactors: strings(raw.enabledFactors)?.filter((f) => factors.includes(f)) as LegacySettings['enabledFactors'],
    theme: oneOf(raw.theme, ['system', 'light', 'dark'] as const),
    design: oneOf(raw.design, ['health', 'classic'] as const),
    reminderEnabled: bool(raw.reminderEnabled),
    reminderTime: time ? (raw.reminderTime as string) : undefined,
    cycleTrackingEnabled: bool(raw.cycleTrackingEnabled),
    displayName: str(raw.displayName),
    autoWeatherLat: num(raw.autoWeatherLat, -90, 90),
    autoWeatherLon: num(raw.autoWeatherLon, -180, 180),
    autoWeatherLabel: str(raw.autoWeatherLabel),
    onboardingDone: bool(raw.onboardingDone),
    language: oneOf(raw.language, ['fr', 'en'] as const),
    parentGender: oneOf(raw.parentGender, ['maman', 'papa'] as const),
    suggestionsEnabled: bool(raw.suggestionsEnabled),
    hardDaysCardEnabled: bool(raw.hardDaysCardEnabled),
    lightFormEnabled: bool(raw.lightFormEnabled),
    simpleVersion: bool(raw.simpleVersion),
    toolsPace: raw.toolsPace === 'gradual' ? ('gradual' as const) : raw.toolsPace === 'all' ? ('all' as const) : undefined,
    kidsTabEnabled: bool(raw.kidsTabEnabled),
    illnesses: strings(raw.illnesses)?.filter((i) => (ILLNESSES as string[]).includes(i)) as LegacySettings['illnesses'],
    illnessStatus: illnessStatus(raw.illnessStatus),
    otherIllnessName: typeof raw.otherIllnessName === 'string' ? cleanOtherName(raw.otherIllnessName) : undefined,
    illnessYear: illnessYear(raw.illnessYear, raw.illnessStatus),
    childIllness: oneOf(raw.childIllness, ILLNESSES),
    leadChoices: leadChoices(raw.leadChoices),
    leadPromptEnabled: bool(raw.leadPromptEnabled),
    weeklySentenceEnabled: bool(raw.weeklySentenceEnabled),
    leadDotEnabled: bool(raw.leadDotEnabled),
    trialsEnabled: bool(raw.trialsEnabled),
    morningStiffnessSeverityEnabled: bool(raw.morningStiffnessSeverityEnabled),
    indicatorInviteDone: bool(raw.indicatorInviteDone),
    audienceMeasurementEnabled: bool(raw.audienceMeasurementEnabled),
    indicatorInviteSnoozeUntil: isISODate(raw.indicatorInviteSnoozeUntil) ? raw.indicatorInviteSnoozeUntil : undefined,
    indicatorInviteDismissCount: typeof raw.indicatorInviteDismissCount === 'number' && Number.isInteger(raw.indicatorInviteDismissCount) ? num(raw.indicatorInviteDismissCount, 0, 2) : undefined,
    leadTrial: leadTrial(raw.leadTrial),
    leadTrialHistory: leadTrialHistory(raw.leadTrialHistory),
    consultation: consultation(raw.consultation),
    lastConsultation: lastConsultation(raw.lastConsultation),
    pastConsultations: pastConsultationList(raw.pastConsultations),
    birthDate: isISODate(raw.birthDate) && raw.birthDate >= '1900-01-01' && raw.birthDate <= '2100-01-01' ? raw.birthDate : undefined,
    prescription: prescription(raw.prescription),
    careSheet: careSheetFromBackup(raw.careSheet),
    hardDaysPlan: planFromBackup(raw.hardDaysPlan),
    goodDayNote: noteFromBackup(raw.goodDayNote),
    reliefGestures: cleanGestures(raw.reliefGestures),
    forecastEnabled: bool(raw.forecastEnabled),
    markedFlares: markedFlares(raw.markedFlares),
    mdphGestures: cleanMdphGestures(raw.mdphGestures),
    mdphParcours: cleanParcours(raw.mdphParcours),
    yearWish: yearWishFromBackup(raw.yearWish),
    physioTracking: bool(raw.physioTracking),
    pharmacyScreen: bool(raw.pharmacyScreen),
    psyScreen: bool(raw.psyScreen),
    pharmacyQuestions: cleanPharmacyQuestions(raw.pharmacyQuestions),
    psySections: cleanPsySections(raw.psySections),
    dashboardKept: cleanKept(raw.dashboardKept),
    flareOnImage: bool(raw.flareOnImage),
    flareImageNote: str(raw.flareImageNote, FLARE_NOTE_MAX),
    physioSeries: physioSeries(raw.physioSeries),
    physioGoals: cleanGoals(raw.physioGoals),
    physioEndAsk: physioEndAsk(raw.physioEndAsk),
    physioHome: cleanHome(raw.physioHome),
    physioHomeDeclined: isISODate(raw.physioHomeDeclined) ? raw.physioHomeDeclined : undefined,
    physioGoalSkipped: isISODate(raw.physioGoalSkipped) ? raw.physioGoalSkipped : undefined,
    physioHomeCheck: (() => {
      const c = raw.physioHomeCheck as { start?: unknown; answer?: unknown } | undefined
      const answer = oneOf(c?.answer, PHYSIO_HOME_CHECK_ANSWERS)
      return c && isISODate(c.start) && answer ? { start: c.start, answer } : undefined
    })(),
    // Restored since 0.20: what was already seen or closed (so it does not all come back), the breathing screen's choices, the
    // calendar event already offered, the last backup, and the image for relatives.
    agendaReminder: agendaReminder(raw.agendaReminder),
    lastBackupAt: num(raw.lastBackupAt, 0, 8.64e15),
    backupReminderSnoozedUntil: num(raw.backupReminderSnoozedUntil, 0, 8.64e15),
    hardDaysSeen: hardDaysSeen(raw.hardDaysSeen),
    leadsSeen: leadsSeen(raw.leadsSeen),
    zonesNoticeSeen: bool(raw.zonesNoticeSeen),
    newsSeen: strings(raw.newsSeen),
    consultationCardClosed: consultationCardClosed(raw.consultationCardClosed),
    goodDayNoteAsked: isISODate(raw.goodDayNoteAsked) ? raw.goodDayNoteAsked : undefined,
    prescriptionCardState: prescriptionCardState(raw.prescriptionCardState),
    yearCardDone: typeof raw.yearCardDone === 'number' && Number.isInteger(raw.yearCardDone) ? num(raw.yearCardDone, 2000, 2200) : undefined,
    reliefSeconds: typeof raw.reliefSeconds === 'number' && Number.isInteger(raw.reliefSeconds) ? num(raw.reliefSeconds, 1, 3600) : undefined,
    reliefVibrate: bool(raw.reliefVibrate),
    reliefMusic: bool(raw.reliefMusic),
    reliefAuto: bool(raw.reliefAuto),
    weatherShare: weatherShare(raw.weatherShare),
    ownIndicators: sanitizeOwnIndicators(raw.ownIndicators),
  })
}

/** What a device keeps outside its database and a backup carries too: the look and the early access. And, so that the welcome
 * screen can say what is left to do after a restore, whether copies went somewhere and a code locked the app (never the code, nor
 * the link: those are made again on the new device). */
export interface DeviceChoices {
  look?: 'meteo' | 'leger'
  earlyAccess?: boolean
  autoBackup?: 'dropbox' | 'webdav'
  lock?: boolean
}

export function sanitizeDeviceChoices(raw: unknown): DeviceChoices | undefined {
  if (!isRecord(raw)) return undefined
  const choices = defined({
    look: oneOf(raw.look, ['meteo', 'leger'] as const),
    earlyAccess: typeof raw.earlyAccess === 'boolean' ? raw.earlyAccess : undefined,
    autoBackup: oneOf(raw.autoBackup, ['dropbox', 'webdav'] as const),
    lock: raw.lock === true ? true : undefined,
  })
  return Object.keys(choices).length ? choices : undefined
}

interface SanitizedBackup {
  entries: LegacyDailyEntry[]
  medications: Medication[]
  settings?: LegacySettings
  /** The look and the early access of the device the backup was made on. */
  device?: DeviceChoices
  /** When the file was made (ms), when it says so. */
  exportedAt?: number
  /** Entries and medications that were left out because they were unusable. */
  skipped: number
}

/** Null when the decrypted content is not a backup at all, or is absurdly large. */
export function sanitizeBackup(raw: unknown, now = Date.now()): SanitizedBackup | null {
  if (!isRecord(raw) || !Array.isArray(raw.entries)) return null
  const rawMedications = Array.isArray(raw.medications) ? raw.medications : []
  if (raw.entries.length > MAX_ENTRIES || rawMedications.length > MAX_MEDICATIONS) return null

  let skipped = 0
  const entries: LegacyDailyEntry[] = []
  for (const r of raw.entries) {
    const entry = sanitizeEntry(r, now)
    if (entry) entries.push(entry)
    else skipped++
  }
  const medications: Medication[] = []
  for (const r of rawMedications) {
    const med = sanitizeMedication(r, now)
    if (med) medications.push(med)
    else skipped++
  }
  const exportedAt = typeof raw.exportedAt === 'string' ? Date.parse(raw.exportedAt) : NaN
  return {
    entries,
    medications,
    settings: sanitizeSettings(raw.settings),
    device: sanitizeDeviceChoices(raw.device),
    ...(Number.isFinite(exportedAt) && exportedAt <= now + 86_400_000 ? { exportedAt } : {}),
    skipped,
  }
}
