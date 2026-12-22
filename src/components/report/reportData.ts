import { summarizePainWords, type PainWordsSummary } from '../../lib/painWords'
import type { DailyEntry, FlareFactor, LoggedEntry, Illness, IllnessDetails, MarkedFlare, Medication, OwnIndicator, PastConsultation, PhysioGoal, PhysioHome, PhysioSeries } from '../../db/types'
import type { Language } from '../../i18n'
import { canDetectFlares, detectFlares, flareDayCount, flareDaySet, flaresApply, type FlareEpisode } from '../../lib/flares'
import { flareContext, type FlareContext } from '../../lib/flareContext'
import { medicationReports, painStats, reportPeriods, splitEntries, type MedicationReport, type PainStats, type ReportPeriods, type SymptomKey } from '../../lib/report'
import { loggedEntries } from '../../lib/loggedEntries'
import { contributorDays } from '../../lib/contributors'
import { restDayCount } from '../../lib/restDay'
import { findLeads, keptLeads, type Lead, type LeadChoices, type LeadFactors } from '../../lib/leads'
import { reportTrials, type LeadTrial, type ReportTrial } from '../../lib/leadTrial'
import { DEFAULT_REVIEW_OPTIONS, treatmentReviews, type TreatmentReview } from '../../lib/treatmentReview'
import { weekdayProfile, type WeekdayProfile } from '../../lib/weekdays'
import { beforeGoodDays, type BeforeGoodDays } from '../../lib/beforeGoodDays'
import { reportFormat, type ReportFormat } from './reportFormat'
import { shiftISO } from '../../lib/dates'
import { markedOverlapping, type ResolvedFlare } from '../../lib/markedFlares'
import { comparePeriods, validSpans, type Comparison, type Span } from '../../lib/periodComparison'
import { followDecisions, lastDecided, type DecisionFollow } from '../../lib/decisions'
import { physioReport, type PhysioReport } from '../../lib/physio'

export type ReportVariant = 'gp' | 'painClinic'

interface ReportOptions {
  variant: ReportVariant
  language: Language
  /** Date of the last consultation: start of the reported period */
  consultation: string
  /** That date is the one of the last appointment noted in the app: the period is labelled "since the last appointment" */
  sinceConsultation?: boolean
  /** The day of the appointment before it, of the same kind: the comparison period is the interval between the two */
  previousStart?: string
  /** Last day covered (today) */
  end: string
  patientName: string
  birthDate?: string
  /** As declared in the app's settings; not a diagnosis made by the report */
  illnesses: Illness[]
  /** The statuses and the name typed for "autre", as declared */
  illnessDetails?: IllnessDetails
  agenda: string[]
  /** How the line of the patient's priority starts (« Priorité : », in the app's language): that line is set in bold */
  agendaPriority?: string
  /** Two periods the patient chose to compare; without them, the one before the reported period and the reported one */
  compareSpans?: { a: Span; b: Span }
  /** What the patient noted after the last appointment, and its day: shown when the period starts at that appointment */
  lastNote?: { date: string; text: string }
  /** The difficult periods the patient marked themselves, as stored */
  markedFlares?: MarkedFlare[]
  /** What the patient answered to the leads on Trends; the kept ones go on the report */
  leadChoices?: LeadChoices
  /** Which factors the patient tracks: a kept lead on one they no longer track stays off the report, as it is off Trends */
  leadFactors?: LeadFactors
  /** The appointments that took place (family doctor or pain clinic), for the list of what happened in the period */
  appointments?: PastConsultation[]
  /** « Suivi kiné » is on: the physio sessions and exercises of the period go on the report, with the series under way */
  physio?: { series?: PhysioSeries; goals?: PhysioGoal[]; home?: PhysioHome }
  /** The one-week trials: the weeks closed, and the one under way (kept if it is over) */
  leadTrials?: { history?: LeadTrial[]; current?: LeadTrial }
  /** The patient follows the morning stiffness (and it is offered): its description goes on the report */
  includeStiffness?: boolean
  /** Same for the wakings because of pain */
  includeNightWakings?: boolean
  /** The indicators the patient named in their own words (Settings), retired ones included: those with days in the period go on the report */
  ownIndicators?: OwnIndicator[]
  includeNotes: boolean
  includeCycle: boolean
  /** Made in the demo: every page says the data is made up */
  demo?: boolean
}

// Symptom scales shown next to pain: which way is "better", and the top of the scale.
export const SYMPTOMS: { key: SymptomKey; better: 1 | -1; max: number }[] = [
  { key: 'fatigueLevel', better: -1, max: 10 },
  { key: 'sleepQuality', better: 1, max: 10 },
  { key: 'sleepHours', better: 1, max: 12 },
  { key: 'brainFog', better: -1, max: 10 },
  { key: 'moodLevel', better: 1, max: 10 },
  { key: 'stressLevel', better: -1, max: 10 },
  { key: 'activityLevel', better: 1, max: 10 },
  { key: 'dailyInterference', better: -1, max: 10 },
  { key: 'spasms', better: -1, max: 10 },
  { key: 'sensorySensitivity', better: -1, max: 10 },
]

export interface ReportData {
  /** The words the person chose for the pain, counted in days (lib/painWords.ts). */
  painWords: PainWordsSummary
  options: ReportOptions
  f: ReportFormat
  p: ReportPeriods
  /** Both periods together, for charts and associations */
  all: LoggedEntry[]
  current: LoggedEntry[]
  previous: LoggedEntry[]
  /** Labels the patient noted on days ("what may have played a part"), in the reported period, the most often first */
  contributors: { factor: FlareFactor; days: number }[]
  /** Quiet days the patient chose in the reported period (see lib/restDay.ts) */
  restDays: number
  pain: PainStats | null
  painPrev: PainStats | null
  meds: MedicationReport[]
  medications: Medication[]
  flares: FlareSummary
  /** The periods the patient marked themselves that touch the reported period, oldest first: apart from the detected flares */
  marked: ResolvedFlare[]
  /** The previous period set against the reported one, with the patient's usual gap; null until both have enough logged days */
  compare: Comparison | null
  /** The two periods that `compare` sets side by side */
  compareSpans: { a: Span; b: Span }
  /** Changes of background treatment in the period, or in the 5 weeks before
   * it (their second half is inside it), with what the diary shows around each */
  reviews: TreatmentReview[]
  /** Pain by weekday over the period; null until every weekday has four logged days */
  weekdays: WeekdayProfile | null
  /** The leads the patient kept for the appointment, over both periods, as the diary reads today */
  noticed: Lead[]
  /** What the eve of the good days looked like against chance, over the whole diary; null when too few, and left off when nothing stands out */
  goodDays: BeforeGoodDays | null
  /** The one-week trials that ended in the two periods and can be compared */
  trials: ReportTrial[]
  /** « Ce qu'on a décidé »: the last appointment of the two periods with decisions, and what the journal shows since each one */
  decided: { date: string; follows: DecisionFollow[] } | null
  /** « Suivi kiné »: what the period shows of the physio sessions and the exercises; null when off or with nothing to say. */
  physio: PhysioReport | null
}

/** Flares found in the whole history, since the usual level before one
 * needs entries from before the period it falls in. An episode belongs to
 * the period it starts in; its days are counted where they fall. */
interface FlareSummary {
  /** False when there are too few entries to tell what is usual */
  detectable: boolean
  current: FlareEpisode[]
  /** What came before each of `current`, in the same order */
  context: FlareContext[]
  previous: FlareEpisode[]
  currentDays: number
  previousDays: number
}

export function buildReportData(allEntries: DailyEntry[], medications: Medication[], options: ReportOptions): ReportData {
  // A day without a pain level is not a day of no pain: left out of the report.
  const entries = loggedEntries(allEntries)
  const p = reportPeriods(options.consultation, options.end, options.previousStart)
  const { current, previous } = splitEntries(entries, p)
  const applies = flaresApply(options.illnesses)
  const episodes = applies ? detectFlares(entries, { asOf: options.end }) : []
  const startingIn = (from: string, to: string) => episodes.filter((e) => e.start >= from && e.start <= to)
  const flareDays = flareDaySet(episodes)
  const currentFlares = startingIn(p.start, p.end)
  const detectable = applies && canDetectFlares(entries)
  const { windowDays } = DEFAULT_REVIEW_OPTIONS
  const given = options.compareSpans
  const spans = given && validSpans(given.a, given.b, options.end) ? given : { a: { from: p.prevStart, to: shiftISO(p.start, -1) }, b: { from: p.start, to: p.end } }
  const compared = comparePeriods(entries, spans.a, spans.b, detectable ? flareDays : null, options.end)
  // The words of the pain, counted in days, with the flare days among them when flares can be found.
  const painWords = summarizePainWords(current, detectable ? flareDays : new Set())
  return {
    options,
    painWords,
    f: reportFormat(options.language),
    p,
    all: [...previous, ...current],
    current,
    previous,
    contributors: contributorDays(allEntries, p.start, p.end),
    restDays: restDayCount(allEntries, p.start, p.end),
    pain: painStats(current),
    painPrev: painStats(previous),
    meds: medicationReports(current, medications, p),
    medications,
    flares: {
      detectable,
      current: currentFlares,
      context: currentFlares.map((e) => flareContext(e, entries, medications, flareDays)),
      previous: startingIn(p.prevStart, shiftISO(p.start, -1)),
      currentDays: flareDayCount(episodes, p.start, p.end),
      previousDays: flareDayCount(episodes, p.prevStart, shiftISO(p.start, -1)),
    },
    marked: markedOverlapping(options.markedFlares, p.start, p.end, options.end),
    compare: compared.enough ? compared : null,
    compareSpans: spans,
    weekdays: weekdayProfile(current),
    decided: (() => {
      // A physio appointment's decisions (the exercises) go in the physio block, not here.
      const a = lastDecided(options.appointments?.filter((x) => x.kind !== 'kine'), p.end)
      return a && a.date >= p.prevStart ? { date: a.date, follows: followDecisions(a.decisions!, a.date, p.end, entries, medications, [...(options.leadTrials?.history ?? []), ...(options.leadTrials?.current ? [options.leadTrials.current] : [])]) } : null
    })(),
    physio: options.physio ? physioReport({ entries, allEntries, past: options.appointments, series: options.physio.series, goals: options.physio.goals, home: options.physio.home, from: p.start, to: p.end }) : null,
    goodDays: (() => {
      const reading = beforeGoodDays(
        entries.filter((e) => e.date <= options.end),
        detectable ? flareDays : new Set()
      )
      return reading && reading.above.length > 0 ? reading : null
    })(),
    noticed: keptLeads(findLeads([...previous, ...current], options.leadFactors), options.leadChoices),
    trials: reportTrials(options.leadTrials?.history, options.leadTrials?.current, entries, p.prevStart, p.end),
    reviews: treatmentReviews(entries, medications, detectable ? flareDays : null, options.end).filter(
      // A change with no logged day on either side has nothing to describe
      // (typically a treatment that predates the diary).
      // A change belongs to the period when its window after (its own settling-in days, then 28) reaches it.
      (r) => r.date >= shiftISO(p.start, -(r.settleDays + windowDays)) && r.date <= p.end && r.nBefore + r.nAfter > 0
    ),
  }
}

