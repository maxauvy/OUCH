// Domain types for OUCH — kept in one place because the whole app
// (form, storage, charts, export) speaks this exact shape.

import type { Language } from '../i18n/language'
import type { HardDaysSeen } from '../lib/hardDays'
import type { LeadChoices } from '../lib/leads'
import type { MdphParcours } from '../lib/mdphParcours'
import type { Decision } from '../lib/decisions'
import type { LeadsSeen } from '../lib/leadHints'
import type { LeadTrial } from '../lib/leadTrial'
import type { ForecastCache } from '../lib/forecast'

// Display order for the factor list in Settings. Labels/helpers live in the
// active translation (`t.factors[key]`), not here. The one list of the
// indicators a person can follow: the key type is read from it.
export const ALL_FACTORS = [
  'fatigue',
  'sleep',
  'stress',
  'brainFog',
  'mood',
  'activity',
  'weather',
  'medications',
  'positiveActions',
  'painLocations',
  'notes',
  'morningStiffness',
  'nightWaking',
  'dailyInterference',
  'unrefreshedWaking',
  'swollenJoints',
  'periodFlow',
  'bowelBladder',
  'headacheEpisode',
  'legPain',
  'symptomTags',
  'spasms',
  'feverInfection',
  'newSymptomMarker',
  'sensorySensitivity',
  'painWords',
] as const

export type FactorKey = (typeof ALL_FACTORS)[number]

const DEFAULT_ENABLED_FACTORS: FactorKey[] = [
  'fatigue',
  'sleep',
  'stress',
  'brainFog',
  'mood',
  'activity',
  'weather',
  'medications',
  'positiveActions',
  'painLocations',
  'notes',
]

// Stable identifiers stored in entries — display labels live in the active
// translation (`t.bodyZones[zone]`), not here.
//
// The zones follow the 19 regions of the Widespread Pain Index (WPI) with the
// left and right side told apart, plus head, hands and feet (not in the WPI).
// A zone is either on the midline (one identifier) or has a side, in which
// case the identifier is the side followed by the region: 'leftShoulder'.
export const MIDLINE_ZONES = ['head', 'neck', 'chest', 'stomach', 'upperBack', 'lowerBack', 'pelvis'] as const
export const SIDED_REGIONS = ['jaw', 'shoulder', 'upperArm', 'lowerArm', 'hand', 'hip', 'upperLeg', 'lowerLeg', 'foot'] as const
export type MidlineZone = (typeof MIDLINE_ZONES)[number]
export type SidedRegion = (typeof SIDED_REGIONS)[number]
export type BodySide = 'left' | 'right'
export type SidedZone = `${BodySide}${Capitalize<SidedRegion>}`

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const sidedZone = (side: BodySide, region: SidedRegion) => `${side}${cap(region)}` as SidedZone
export const SIDED_ZONES: readonly SidedZone[] = SIDED_REGIONS.flatMap((r) => [sidedZone('left', r), sidedZone('right', r)])

// Zones of the first versions, kept as they are: "Arms" does not say which
// arm, which part of it, so nothing is converted by guesswork. They stay
// readable and can be replaced by precise zones whenever the person edits
// the day. 'generalized' is the person saying it hurts everywhere; it does not
// tick every zone.
export const COARSE_ZONES = ['shoulders', 'arms', 'hands', 'hips', 'legs', 'feet'] as const
export const BODY_ZONES = [...MIDLINE_ZONES, ...SIDED_ZONES, ...COARSE_ZONES, 'generalized'] as const
export type BodyZone = (typeof BODY_ZONES)[number]

export type ExternalWeatherCondition =
  | 'ensoleille'
  | 'variable'
  | 'nuageux'
  | 'pluvieux'
  | 'orageux'
  | 'neige'

export interface WeatherInfo {
  source: 'auto' | 'manual'
  condition?: ExternalWeatherCondition
  tempC?: number
  pressureHpa?: number
  /** hPa change vs the previous logged day, when known */
  pressureDeltaFromPrevious?: number
}

/** How long it takes to loosen up on waking, in bands: the duration, not a
 * score. 'none' is an answer (no stiffness), unlike a day left blank. */
export const MORNING_STIFFNESS_BANDS = ['none', 'lt30', '30to60', '1to2h', 'gt2h'] as const
export type MorningStiffness = (typeof MORNING_STIFFNESS_BANDS)[number]

/** Wakings in the night because of pain; 3 stands for "three or more". */
export const NIGHT_WAKINGS = [0, 1, 2, 3] as const
export type NightWakings = (typeof NIGHT_WAKINGS)[number]

/** Whether the person woke rested, in four levels (not validated). */
export const REFRESHED_LEVELS = ['yes', 'fairly', 'little', 'no'] as const
export type Refreshed = (typeof REFRESHED_LEVELS)[number]

/** Joints the person can say they feel painful or swollen, with the side. Their own list: the body zones are too broad for an elbow or an ankle. */
export const JOINT_REGIONS = ['wrist', 'hand', 'elbow', 'knee', 'ankle', 'foot'] as const
export type JointRegion = (typeof JOINT_REGIONS)[number]
export type JointKey = `${BodySide}${Capitalize<JointRegion>}`
export const JOINTS: readonly JointKey[] = JOINT_REGIONS.flatMap((r) => (['left', 'right'] as const).map((side) => `${side}${r.charAt(0).toUpperCase()}${r.slice(1)}` as JointKey))

/** What the person felt, never a count by an examiner. */
export interface JointsFelt {
  yes: boolean
  /** Only when `yes`. */
  joints?: JointKey[]
}

export const PERIOD_FLOWS = ['none', 'spotting', 'light', 'heavy'] as const
export type PeriodFlow = (typeof PERIOD_FLOWS)[number]

export const HEADACHE_DURATIONS = ['lt4h', '4to24h', 'gt24h'] as const
export type HeadacheDuration = (typeof HEADACHE_DURATIONS)[number]

/** A headache day, for a condition that comes in episodes. `today: false` is an answer. */
export interface Headache {
  today: boolean
  duration?: HeadacheDuration
  aura?: boolean
  nausea?: boolean
  /** Bothered by light or noise. */
  sensitivity?: boolean
  triggers?: string[]
  /** A medication for the attack was taken. */
  acuteMed?: boolean
}

/** How far the leg pain goes (not validated). 'none' is an answer. */
export const LEG_PAIN_LEVELS = ['none', 'toKnee', 'belowKnee'] as const
export type LegPain = (typeof LEG_PAIN_LEVELS)[number]

/** The signs of the day the person ticks, as they are described in the illnesses that bring them (nerve pain, multiple sclerosis). */
export const SYMPTOM_TAGS = ['tingling', 'numbness', 'burning', 'shocks', 'blurredVision', 'urgency', 'dizziness'] as const
export type SymptomTag = (typeof SYMPTOM_TAGS)[number]

/** What bothers the person on a day of heightened sensitivity: which stimuli, not how much. The ticks are a feeling, not a measure. */
export const SENSORY_STIMULI = ['noise', 'light', 'smells', 'touch'] as const
export type SensoryStimulus = (typeof SENSORY_STIMULI)[number]

export interface DailyEntry {
  id?: number
  /** ISO date 'YYYY-MM-DD', one entry per day, unique index */
  date: string
  createdAt: number
  updatedAt: number

  /** 0–10; missing = the day was not rated, which is not "no pain" */
  painLevel?: number

  fatigueLevel?: number
  sleepQuality?: number
  sleepHours?: number
  stressLevel?: number
  brainFog?: number
  moodLevel?: number
  activityLevel?: number
  /** Not validated: how long the stiffness on waking lasted, in bands. */
  morningStiffness?: MorningStiffness
  /** 0–10, only asked when `Settings.morningStiffnessSeverityEnabled` is on. Not validated. */
  morningStiffnessSeverity?: number
  /** Not validated: wakings because of pain, inside the sleep block. 0 is an answer. */
  nightWakings?: NightWakings
  /** 0–10, not validated: how much the pain got in the way of the day's gestures. */
  dailyInterference?: number
  /** Not validated: waking rested or not, inside the sleep block. */
  wakingRefreshed?: Refreshed
  /** What the person feels in their joints; a report of a feeling. Not validated. */
  jointsFelt?: JointsFelt
  /** The flow of the period; with the cycle tracking on. Not validated. */
  periodFlow?: PeriodFlow
  /** Bleeding outside the period. */
  offCycleBleeding?: boolean
  /** Pain at the toilet, and trouble passing urine, linked to the cycle. */
  bowelPain?: boolean
  urinary?: boolean
  headache?: Headache
  /** Not validated: leg pain, in three levels. */
  legPain?: LegPain
  /** Not validated: the signs of the day ticked; an empty list is an answer (none today). */
  symptomTags?: SymptomTag[]
  /** 0–10, not validated: muscle spasms or stiffness in the legs. */
  spasms?: number
  /** Fever or an infection at the moment: context, nothing more. */
  feverInfection?: boolean
  /** Said by the person: a new or worse symptom for over 24 hours. A declaration, no algorithm reads it. */
  newSymptom?: boolean
  /** What the person thinks may have played a part in the day (the labels of a difficult period: sleep, stress, effort…), in the app's order. Their sense of it, never a cause: no algorithm reads it, the report counts the days. */
  contributors?: FlareFactor[]
  /** The person chose to take this day gently ("journée tranquille"): the day's form is lighter and nothing is suggested. Only ever true; a declaration, no algorithm reads it, and the report counts these days. */
  restDay?: boolean
  /** Noted in the « Version simple »: the pain picked among five faces (0, 2, 5, 7 or 9) and the sleep among three (8, 5 or 2), see
   * lib/simpleVersion.ts. Only ever true; the report says how many days were noted this way, as their values are coarser. */
  simple?: true
  /** 0–10, not validated: sensitivity to noise, light, smells, touch. Asked as a slider until v0.11, now replaced by `sensoryStimuli`; kept so that earlier days still read. */
  sensorySensitivity?: number
  /** The stimuli that bothered on the day. An empty list is an answer (none), unlike a day left blank. */
  sensoryStimuli?: SensoryStimulus[]
  /** « Les mots de ma douleur »: up to three words for what the pain feels like, ids of the palette (lib/painWords.ts) or as typed. Our own everyday words, not a questionnaire; no score. An empty list is not stored. */
  painWords?: string[]

  weather?: WeatherInfo
  /** What was taken that day, pointing at the Medication registry. */
  intakes?: MedicationIntake[]
  positiveActions?: string[]
  /** « Suivi kiné »: the answer to « Tes exercices du kiné » that evening. « Done » and « part » also put the exercises among the day's
   * actions; « part » counts as half a day in what is done against what was planned (see lib/physio.ts). */
  physioExercises?: PhysioExercisesAnswer
  /** « Suivi kiné »: why the exercises were not done, when the person says so after « Pas aujourd'hui » (never asked twice, never required). */
  physioSkipReason?: PhysioSkipReason
  /** « Suivi kiné »: « Faits, ça a tiré », with « done » only. Felt, not judged: the physio reads it. */
  physioStrain?: true
  /** « Suivi kiné »: the gentle version the physio planned (`Decision.gentle`), done on a day of « Pas aujourd'hui » for pain or tiredness.
   * Stored as « part » (half a day, the exercises among the day's actions) with the reason kept; the card still shows « Pas aujourd'hui ». */
  physioGentle?: true
  /** « Suivi kiné »: on a day « En partie » of the programme kept at home (2 or 3 exercises), the ones done, by their text (« Lesquels ? »,
   * never required). The others were left aside that day. */
  physioPartDone?: string[]
  /** « Suivi kiné »: where the person is with each of their goals (`Settings.physioGoals`, by id), 0 impossible to 10 as before. Asked on session days only. */
  physioGoals?: Record<string, number>
  painLocations?: BodyZone[]
  periodDay?: boolean
  notes?: string
  /** The person's own indicators (`Settings.ownIndicators`), by id: 0–10 for a scale, 0 / 1 / 2 (no, a little, yes) for a presence,
   * 0–3 for a count (3: three or more). Named by the person, not validated, no score. */
  own?: Record<string, number>
}

/** A day on which a pain level was actually given. The analyses (report,
 * flares, trends, reviews) take these only: a day without pain is not a day
 * of no pain, it is a day not logged. */
export type LoggedEntry = DailyEntry & { painLevel: number }

/** Shape of entries saved before schema v3, which stored medication names
 * as free text. Only migration and backup import deal with it. */
export interface LegacyDailyEntry extends DailyEntry {
  medications?: string[]
}

// Medications are a registry (what is prescribed, and how that changed over
// time) plus per-day intakes (what was actually taken). The doctor report
// needs both: dose changes to mark on the timeline, and daily use to count.

/** 'scheduled': background treatment taken every day; 'asNeeded': taken
 * when needed, up to a maximum; 'unspecified': not described yet (every
 * medication typed before schema v3, or added on the fly from the form). */
export type MedicationRegimen = 'scheduled' | 'asNeeded' | 'unspecified'

/** The moments of the day a medication is taken, in the day's order: set in the setup of the « Version simple », which names them on its
 * question (« Le soir »). Their number is the doses a day of the course it was set with. */
export const MEDICATION_MOMENTS = ['morning', 'noon', 'evening'] as const
export type MedicationMoment = (typeof MEDICATION_MOMENTS)[number]
export const MEDICATION_REGIMENS: MedicationRegimen[] = ['scheduled', 'asNeeded', 'unspecified']

export const DOSE_UNITS = ['mg', 'g', 'µg', 'ml', 'drop', 'puff', 'patch'] as const
export type DoseUnit = (typeof DOSE_UNITS)[number]

export interface Dose {
  amount: number
  unit: DoseUnit
}

export const MEDICATION_STOP_REASONS = ['ineffective', 'sideEffects', 'improved', 'other'] as const
export type MedicationStopReason = (typeof MEDICATION_STOP_REASONS)[number]

/** One stretch of time with a given posology. A dose change closes the
 * current period and opens a new one, so the history stays readable. */
export interface MedicationPeriod {
  /** ISO date 'YYYY-MM-DD', inclusive */
  start: string
  /** ISO date, inclusive; absent while the period is ongoing */
  end?: string
  /** Amount per intake */
  dose?: Dose
  /** scheduled: prescribed intakes per day; asNeeded: maximum per day */
  perDay?: number
  stopReason?: MedicationStopReason
}

export interface Medication {
  /** Random UUID rather than an auto-increment, so backups from two
   * devices can be merged without id collisions. */
  id: string
  name: string
  regimen: MedicationRegimen
  /** What it is taken for, in the person's own words */
  reason?: string
  /** Days a change of this treatment is given to settle in before its effects are counted in the before-and-after review (7 when absent; some take 2 to 4 weeks). See lib/treatmentReview.ts. */
  settleDays?: number
  /** When in the day it is taken, if the person said (the setup of the « Version simple » asks). Only named, never asked per moment: the
   * day's answer is one for the whole day. */
  moments?: MedicationMoment[]
  /** Oldest first; the last one is the current or most recent posology */
  periods: MedicationPeriod[]
  createdAt: number
  updatedAt: number
}

export type ReliefLevel = 0 | 1 | 2 | 3

export interface MedicationIntake {
  medicationId: string
  /** Number of intakes; 0 = scheduled dose missed; absent = taken, count not
   * recorded (all intakes migrated from the free-text era). */
  doses?: number
  /** How much it helped: none, slight, moderate, strong */
  relief?: ReliefLevel
  sideEffects?: string[]
}

export type ThemePref = 'system' | 'light' | 'dark'

// How the app refers to the tracked parent on the child view (and, once
// gender-agreement is involved, in its generated sentences — see
// lib/childView.ts). Not exposed as a translation key: it drives grammar,
// not just a label.
export type ParentGender = 'maman' | 'papa'

// Stable identifiers for the illnesses the person tracks (asked by the
// setup, shown on the doctor report and explained on the child view).
// Labels and per-age copy live in lib/childView.ts, keyed by language.
// The identifiers are stored in settings and in backups, so they never
// change; the wording does: 'arthrite' stands for rheumatoid arthritis
// (polyarthrite rhumatoïde) and 'spondylarthrite' for spondyloarthritis
// (spondyloarthrite, the current medical spelling).
export type Illness =
  | 'fibromyalgie'
  | 'arthrite'
  | 'spondylarthrite'
  | 'rhumatisme-psoriasique'
  | 'endometriose'
  | 'migraine'
  | 'lombalgie'
  | 'sep'
  | 'myofasciale'
  | 'autre'

export const ILLNESSES: Illness[] = [
  'fibromyalgie',
  'arthrite',
  'spondylarthrite',
  'rhumatisme-psoriasique',
  'endometriose',
  'migraine',
  'lombalgie',
  'sep',
  'myofasciale',
  'autre',
]

/** What the person says of an illness they track: a health professional has
 * confirmed it, or it is only suspected (a diagnosis still being looked for). */
export type IllnessStatus = 'diagnosed' | 'suspected'
export const ILLNESS_STATUSES: IllnessStatus[] = ['diagnosed', 'suspected']

/** The statuses and the typed name that go with the tracked illnesses. */
export interface IllnessDetails {
  /** Per illness, as declared. Nothing is assumed: an illness with no entry is listed with no status. */
  status?: Partial<Record<Illness, IllnessStatus>>
  /** What was typed for "autre", e.g. "Rhumatisme psoriasique". Shown as typed on the report, never on the Kids tab. */
  otherName?: string
  /** The year of the diagnosis, only for an illness declared diagnosed: the date doctors ask for. */
  year?: Partial<Record<Illness, number>>
}

/** Automatic backup on this device: where copies go and how the last one went.
 * Per device, like `lastBackupAt`: not restored from a backup file. */
export interface AutoBackupState {
  provider: 'dropbox' | 'drive' | 'webdav' | 'memory'
  /** The last copy sent, read back and checked. */
  lastCopy?: { name: string; bytes: number; sha256: string; at: number }
  /** The last try, whether or not it worked (ms). */
  lastAttemptAt?: number
  /** Why the last try failed; absent when it worked. */
  lastFailure?: 'auth' | 'network' | 'quota' | 'other' | 'mismatch' | 'unreadable'
  /** What the provider answered, kept to find out what went wrong. Never the person's data. */
  lastFailureDetail?: string
}

/** The day's weather image kept up to date at Dropbox for a relative (per device, never in a backup). Present = turned on. */
export interface WeatherShareState {
  /** The key the image is encrypted with (see lib/weatherImageCrypto.ts), given to the relative in OUCH Duo's address. Made at the first image; a share from before the encryption has none until then. */
  key?: string
  /** The public link to the (encrypted) image file; absent until the first image is there. */
  link?: string
  /** What the last image sent was made from (see `weatherImageKey`), so the same image is not sent twice. */
  sentKey?: string
  /** When the last image went (ms). */
  sentAt?: number
  /** The last try, whether or not it worked (ms). */
  triedAt?: number
  /** Why the last try failed; absent when it worked. `permission`: Dropbox has to be asked for the link. */
  lastFailure?: 'permission' | 'auth' | 'network' | 'quota' | 'other'
}

/** Who the appointment is with: the family doctor ("médecin traitant"), a pain clinic (CETD), or a physiotherapist ("kiné", with « Suivi kiné »,
 * see lib/physio.ts). The two first each have their own report and their own dates; a physio appointment has no report of its own. */
export const CONSULTATION_KINDS = ['gp', 'cetd', 'kine', 'psy'] as const
export type ConsultationKind = (typeof CONSULTATION_KINDS)[number]

/** An appointment being prepared: what the person wants to ask and say. */
export interface Consultation {
  /** The day of the appointment (ISO). */
  date: string
  /** With a family doctor or a pain clinic; the family doctor when absent (appointments noted before the kinds existed). */
  kind?: ConsultationKind
  /** The name of the professional, as the person writes it. */
  doctor?: string
  questions: string[]
  /** The questions ticked as brought up during the appointment, in their own words. They only help to follow the list: they go with it once the appointment is noted. */
  asked?: string[]
  /** What the person most wants to say, in a sentence. */
  goal?: string
}

/** The appointment that took place last, before the kinds existed: read as a family doctor's. */
export interface LastConsultation {
  date: string
  /** What was said and what changes, as the person wrote it. */
  notes?: string
}

/** An appointment that took place: its day starts the next report of its kind, and the one before it bounds the period compared. */
export interface PastConsultation {
  date: string
  kind: ConsultationKind
  doctor?: string
  /** What was said and what changes, as the person wrote it. */
  notes?: string
  /** What the person had prepared to ask and to say first, kept with the appointment. */
  questions?: string[]
  goal?: string
  /** « Ce qu'on a décidé »: one to four decisions noted after the appointment (see lib/decisions.ts). */
  decisions?: Decision[]
}

/** What the person thinks may have played in a difficult period; they only suggest, nothing is measured. */
export const FLARE_FACTORS = ['sleep', 'stress', 'effort', 'weather', 'period', 'infection', 'treatment'] as const
export type FlareFactor = (typeof FLARE_FACTORS)[number]

/** A difficult period the person marked themselves, whatever the app detected. */
export interface MarkedFlare {
  /** First day (ISO). */
  start: string
  /** Last day, once the person says it is over; without it the period closes by itself after two weeks. */
  end?: string
  factors: FlareFactor[]
  note?: string
}

/** A prescription as the person gave it: its day, its length in months, how many days before the end to be reminded. */
export interface Prescription {
  /** The day it was written (ISO). */
  start: string
  months: number
  remindDays: 7 | 14
  /** What it is for, in a few words (e.g. "Traitement de fond"). */
  label?: string
}

/** Someone to reach for the person: a name or a link ("Alex, conjoint"), and a number. */
export interface CareSheetContact {
  label: string
  phone?: string
}

/** What the sheet for a health professional cannot take from the journal: typed by the person, shown as typed. */
export interface CareSheetInfo {
  allergies: string[]
  contacts: CareSheetContact[]
  /** A free word to the person reading the sheet. */
  note?: string
}

/** "Mon plan des jours difficiles": what the person wrote in a calm moment for a hard day (see lib/hardDaysPlan.ts). */
export interface HardDaysPlan {
  /** What I allow myself. */
  allow?: string
  /** What helps me. */
  helps?: string
  /** Who to tell. */
  who?: string
  /** What not to forget. */
  remember?: string
}

/** « Le mot des bons jours »: a few lines written on a calmer day, for a harder one (see lib/goodDayNote.ts). */
export interface GoodDayNote {
  text: string
  /** The day it was written or last changed. */
  date: string
}

/** One of "Mes gestes": what the person does to feel better, with the time they chose for it. */
export interface ReliefGesture {
  name: string
  minutes: number
}

export interface Settings {
  id: 1
  enabledFactors: FactorKey[]
  theme: ThemePref
  reminderEnabled: boolean
  reminderTime: string // 'HH:MM'
  /** The calendar event the person was offered (see `agendaReminder.ts`): the time it was made for and how many times, so a new file replaces the event. The app cannot see the calendar, so this says what was offered, not what was added. Per device: not restored from a backup. */
  agendaReminder?: { time: string; sequence: number }
  cycleTrackingEnabled: boolean
  displayName: string
  autoWeatherLat?: number
  autoWeatherLon?: number
  autoWeatherLabel?: string
  onboardingDone: boolean
  language: Language
  parentGender: ParentGender
  /** The illnesses being tracked, in the order they were picked; empty
   * until the person says (nothing is assumed). */
  illnesses: Illness[]
  /** Statuses by illness, dropped when the illness is unticked. Optional, and a declaration like the list itself: restored from a backup. */
  illnessStatus?: IllnessDetails['status']
  /** The name typed for "autre", at most `OTHER_ILLNESS_NAME_MAX` characters. */
  otherIllnessName?: string
  /** The year each diagnosed illness was diagnosed, when given. Dropped with the status. */
  illnessYear?: IllnessDetails['year']
  /** When a backup was last exported from this device (ms). Not restored
   * from a backup file: it says nothing about this device's next loss. */
  lastBackupAt?: number
  /** The backup reminder stays quiet until then (ms). */
  backupReminderSnoozedUntil?: number
  /** Set once the person has linked a place to keep copies. Per device. */
  autoBackup?: AutoBackupState
  /** The weather image for a relative, at Dropbox. Per device. */
  weatherShare?: WeatherShareState
  /** The soft message on the day's page when the last days were harder.
   * Switchable on its own, and a preference: restored from a backup. */
  hardDaysCardEnabled: boolean
  /** Everything else the app offers on its own, in one switch: the list on the day's page (leads, Sunday sentence, trials, the invitation), the dot on Trends and the trial offers. A preference, restored from a backup. */
  suggestionsEnabled: boolean
  /** Pain first, the rest on request, while a flare is under way. Switchable, restored from a backup. */
  lightFormEnabled: boolean
  /** « Version simple »: the day's page asks three questions, one per screen, with pictures, and the tab bar keeps two tabs (see
   * lib/simpleVersion.ts). Off unless the person, or someone helping them, chose it. A preference, restored from a backup. */
  simpleVersion?: boolean
  /** How OUCH shows its tools (lib/toolsPace.ts): 'gradual', a little at a time as the journal is ready for them, or 'all' at once.
   * Chosen at the end of the first setup ('gradual' pre-selected); missing means 'all', so a journal begun before the choice
   * existed, a skipped setup or an older backup keeps everything it showed. A preference, restored from a backup. */
  toolsPace?: 'gradual' | 'all'
  /** The day's image for relatives says when a flare is under way, then « Ça s'apaise » (early access, lib/sharedFlare.ts). On unless turned off. Restored from a backup. */
  flareOnImage?: boolean
  /** A sentence the person wrote for their relatives, on the image while a flare is under way. Restored from a backup. */
  flareImageNote?: string
  /** The Kids tab in the tab bar: a page to explain the illness to a child, which not everyone needs. Off until the person says yes (the setup asks), so no answer is a no. A preference, restored from a backup. */
  kidsTabEnabled: boolean
  /** The day the person asked for the full form: it holds for that day only. Per device. */
  fullFormDay?: string
  /** The flare it was last shown for. Per device, like the reminders above. */
  hardDaysSeen?: HardDaysSeen
  /** What the person answered to the leads on Trends ("note it for my appointment", "not really"), by lead. Restored from a backup. */
  leadChoices?: LeadChoices
  /** The one-week trial under way, or just over and waiting to be closed. Restored from a backup. */
  leadTrial?: LeadTrial
  /** The weeks the person closed, so the report can say what each showed. Restored from a backup. */
  leadTrialHistory?: LeadTrial[]
  /** What the lead cards have already shown on this device. Per device. */
  leadsSeen?: LeadsSeen
  /** Under "Morning stiffness": also ask how strong it was (0–10). Off until the person says yes. A preference, restored from a backup. */
  morningStiffnessSeverityEnabled: boolean
  /** The invitation to follow new indicators (existing users, banner on the day's page) is over: they added some, or the person is a new one, who chose in the setup. A preference, restored from a backup. */
  indicatorInviteDone: boolean
  /** The banner waits until this day (ISO) after a cross. Restored from a backup. */
  indicatorInviteSnoozeUntil?: string
  /** How many times the cross was pressed, 0 to 2: at 2 the banner does not come back. Restored from a backup. */
  indicatorInviteDismissCount?: number
  /** The notice about the new body zones was seen on this device (shown once, to a journal that holds zones of the first versions). Per device. */
  zonesNoticeSeen?: boolean
  /** The « Nouveautés » items opened (see lib/news.ts), so the dot on the button goes away and the word of thanks opens only once. */
  newsSeen?: string[]
  /** The weekly anonymous "active this week" signal (see lib/audience.ts). On unless it is `false`, so a journal from before the setting counts as on. A preference, restored from a backup. */
  audienceMeasurementEnabled?: boolean
  /** The appointment being prepared, if any. Restored from a backup. */
  consultation?: Consultation
  /** The last appointment, once it has taken place, as noted before the kinds existed: read by `pastConsultations`, which folds it in. Restored from a backup. */
  lastConsultation?: LastConsultation
  /** The appointments that took place, newest first. Restored from a backup. */
  pastConsultations?: PastConsultation[]
  /** The date of birth the person typed for the report, kept on the device so it need not be typed again. Restored from a backup. */
  birthDate?: string
  /** The card on the day's page was closed for this appointment (and this stage of it). Per device. */
  consultationCardClosed?: { date: string; kind: 'soon' | 'today' | 'after' }
  /** What the person adds to the sheet for a health professional: allergies, people to reach, a word. Restored from a backup. */
  careSheet?: CareSheetInfo
  /** A line in the day's list when tomorrow's pressure falls and the diary shows such days were harder than chance gives (see `forecast.ts`). Off until the person says yes; a preference, restored from a backup. */
  forecastEnabled?: boolean
  /** The forecast fetched on this device, for the day. Per device: not restored from a backup. */
  forecastCache?: ForecastCache
  /** The plan for hard days, written by the person. Restored from a backup. */
  hardDaysPlan?: HardDaysPlan
  /** The note for a harder day, written by the person. Restored from a backup. */
  goodDayNote?: GoodDayNote
  /** First day of the flare whose end the invitation to write was last answered for (written, or « later »). Per device, like `hardDaysSeen`. */
  goodDayNoteAsked?: string
  /** "Mes gestes": a few kept by the person, with the time they chose (see lib/gestures.ts). Restored from a backup. */
  reliefGestures?: ReliefGesture[]
  /** The phone vibrates at each change of the breathing exercise. Per device (a phone may not have a vibrator): not restored from a backup. */
  reliefVibrate?: boolean
  /** A soft sound plays during the breathing exercise. Per device, off until the person says yes; not restored from a backup. */
  reliefMusic?: boolean
  /** The length of the breathing exercise the person chose last (60, 180 or 300 seconds). Per device, like the other choices of the exercise: not restored from a backup. */
  reliefSeconds?: number
  /** The relaxing exercise moves on by itself every 20 seconds. Per device, off until the person says yes; not restored from a backup. */
  reliefAuto?: boolean
  /** The prescription the person noted, if any. Restored from a backup. */
  prescription?: Prescription
  /** The reminder card was closed, or put off, for this prescription (by its start). Per device. */
  prescriptionCardState?: { start: string; closed?: boolean; snoozeUntil?: string }
  /** The difficult periods the person marked, newest first. Restored from a backup. */
  markedFlares?: MarkedFlare[]
  /** « Mon année »: the year whose card on the day's page is done with: its story opened between 15 December and 15 January, or the card put
   * off. Per device. (It replaces `yearReviewSeen`, which an early look with early access also set, so the card never came.) */
  yearCardDone?: number
  /** « Mon année »: the person's own line for the year to come, on the card of the year. Restored from a backup. */
  yearWish?: { year: number; text: string }
  /** « Mon dossier MDPH »: how often the pain gets in the way of each gesture of the form's part B2, as the person answered once (see lib/mdph.ts). Kept for the next renewal; restored from a backup. */
  mdphGestures?: Partial<Record<string, 'often' | 'sometimes' | 'no'>>
  /** « Mon dossier MDPH »: the answers of « Ton parcours » and the documents ticked as ready (see lib/mdphParcours.ts). Restored from a backup. */
  mdphParcours?: MdphParcours
  /** « Suivi kiné » (early access): the physio appointments, the evening question on the exercises, the screen for the physio and the block in
   * the reports. Shown only with the early access on this device; restored from a backup. */
  physioTracking?: boolean
  /** « Pour ton pharmacien » (early access): the screen for the pharmacist, switched on in Réglages › À l'essai. Restored from a backup. */
  pharmacyScreen?: boolean
  /** « Pour ta séance avec ton psy » (early access): the screen for the psychologist and the « Psy » appointment, switched on in Réglages › À l'essai. Restored from a backup. */
  psyScreen?: boolean
  /** « Pour ton pharmacien » (early access): the questions for the pharmacist, in the person's words, shown at the top of the screen. Restored from a backup. */
  pharmacyQuestions?: string[]
  /** « Pour ta séance » (early access): the sections ticked to show the psychologist, kept for the next time (their names only). Restored from a backup. */
  psySections?: ('days' | 'compare' | 'words' | 'helped')[]
  /** « Pour ta séance »: the day the sections were last ticked. That day the screen opens at once, without the sorting step. Not in backups. */
  psySortedOn?: string
  /** « Mon tableau de bord » (early access): lines kept « pour mon médecin », in the order kept. They open « Ce que je veux aborder » in the
   * report for the family doctor or the pain clinic, and are cleared when that appointment is marked as done. Restored from a backup. */
  dashboardKept?: string[]
  /** « Suivi kiné »: the series of sessions under way, how many were planned and the day it started; the sessions are counted from the days
   * marked « Séance de kiné » and the physio appointments noted. Restored from a backup. */
  physioSeries?: PhysioSeries
  /** « Suivi kiné »: what the person would like to be able to do again (« Ton objectif »), up to three, in their words. Rated on session days
   * from 0 (impossible) to 10 (as before), as in the physios' Patient-Specific Functional Scale. Kept from one series to the next; restored from a backup. */
  physioGoals?: PhysioGoal[]
  /** « Suivi kiné »: « Pas encore » answered to « Tes séances de kiné sont finies ? », for the sessions ending on `last`: asked again two weeks
   * after `on`, once (`again` then set), and no more for those sessions. Restored from a backup. */
  physioEndAsk?: { last: string; on: string; again?: true }
  /** « Suivi kiné »: the exercises kept at home after (or without) the sessions, see `PhysioHome`. Restored from a backup. */
  physioHome?: PhysioHome
  /** « Suivi kiné »: « Pas pour l'instant » answered to « Et maintenant, chez toi ? » under the result of the series that started on this day. */
  physioHomeDeclined?: string
  /** « Suivi kiné »: « Pas ce soir » answered to a goal asked during the programme at home, on this day (hides it that evening only). */
  physioGoalSkipped?: string
  /** « Suivi kiné »: the answer to « Ton programme te sert toujours ? », six weeks into the programme that started on `start` (asked once). */
  physioHomeCheck?: { start: string; answer: PhysioHomeCheckAnswer }
  /** The person's own indicators, named with their words (see lib/ownIndicators.ts). A retired one stays listed, so its days still read. Restored from a backup. */
  ownIndicators?: OwnIndicator[]
}

/** How an indicator of the person's own is noted: 0 to 10, present or not (no, a little, yes), or how many times (0 to 3 or more). */
export const OWN_FORMS = ['scale', 'presence', 'count'] as const
export type OwnForm = (typeof OWN_FORMS)[number]

/** An indicator the person added, with their own name for it. */
export interface OwnIndicator {
  /** Stable key of its values in `DailyEntry.own`. */
  id: string
  name: string
  form: OwnForm
  /** For a scale: the person's words at 0 and at 10, when given. */
  low?: string
  high?: string
  /** The day it was added. */
  createdOn: string
  /** Taken out of the day's form; its days keep their values. */
  retired?: true
}

/** The evening answer on the physio's exercises. */
export const PHYSIO_EXERCISES_ANSWERS = ['done', 'part', 'no'] as const
export type PhysioExercisesAnswer = (typeof PHYSIO_EXERCISES_ANSWERS)[number]
/** Why not today, for the physio: too much pain, too tired, no time, forgot, the physio said to ease off. */
export const PHYSIO_SKIP_REASONS = ['pain', 'tired', 'time', 'forgot', 'advised'] as const
export type PhysioSkipReason = (typeof PHYSIO_SKIP_REASONS)[number]

/** A series of physio sessions: how many were prescribed (or planned without a prescription), from which day. */
export interface PhysioSeries {
  total: number
  start: string
  /** The end-of-series result was kept for the doctor (« Garder pour mon médecin »): it goes in the report's physio block. */
  kept?: true
  /** « Et maintenant, où en es-tu ? », asked once in the end-of-series result: each goal's last rating, by id (0–10). */
  goalsEnd?: Record<string, number>
  /** A question for the doctor, picked or written under the end-of-series result: it goes with the result kept for the doctor. */
  question?: string
  /** The person said the series was over (« C'était ma dernière séance », or yes to « Tes séances de kiné sont finies ? »): `total` is then the
   * sessions done by that day, and a session noted within three weeks of the one before still counts in this series (see lib/physio.ts). */
  closed?: true
  /** The day the person said so: the result is shown for a week from that day when it came after the last session. */
  closedOn?: string
  /** The whole result was opened on « Pour ton kiné »: its card leaves the day's page, without waiting for the end of its week. */
  resultSeen?: true
}

/**
 * « Ton programme à la maison »: the exercises the physio left to keep doing at home, set from the end-of-series result or in Réglages, with or
 * without a series. Asked each evening like the exercises of a session, with one answer for the whole programme, until the person stops it.
 */
export interface PhysioHome {
  /** One to three exercises, in the person's words. */
  exercises: string[]
  /** The times a week planned for the programme. */
  perWeek?: number
  /** The gentle version for a bad day, « Si ça va mal », in the person's words. */
  gentle?: string
  /** The day it was set: it is asked from that day, and takes over from the exercises given at an appointment before it. */
  start: string
  /** The day the person stopped it: from that day no exercises are asked, those given at an earlier appointment included. */
  stopped?: string
  /** Kept for the doctor (« Garder pour mon médecin » under its weeks): the report then reads it week by week. */
  kept?: true
}

export const PHYSIO_HOME_CHECK_ANSWERS = ['keep', 'lighter', 'stop'] as const
export type PhysioHomeCheckAnswer = (typeof PHYSIO_HOME_CHECK_ANSWERS)[number]

/** « Ton objectif »: something the person would like to be able to do again, in their words. */
export interface PhysioGoal {
  /** Stable key of its ratings in `DailyEntry.physioGoals` and `PhysioSeries.goalsEnd`. */
  id: string
  text: string
}

/** Settings saved before schema v6. Before v4 they held a single illness
 * (then only used by the child view); before v5 the factor list could hold
 * 'cycle', a toggle that did nothing (cycle tracking is `cycleTrackingEnabled`);
 * before v6 they held a choice between two interface designs.
 * Only migration and backup import deal with them. */
export interface LegacySettings extends Omit<Partial<Settings>, 'enabledFactors'> {
  childIllness?: Illness
  design?: 'health' | 'classic'
  /** Before v8 the suggestions were four switches, one for each. */
  leadPromptEnabled?: boolean
  weeklySentenceEnabled?: boolean
  leadDotEnabled?: boolean
  trialsEnabled?: boolean
  enabledFactors?: (FactorKey | 'cycle')[]
}

export const DEFAULT_SETTINGS: Settings = {
  id: 1,
  enabledFactors: DEFAULT_ENABLED_FACTORS,
  theme: 'system',
  reminderEnabled: false,
  reminderTime: '20:00',
  cycleTrackingEnabled: false,
  displayName: '',
  onboardingDone: false,
  language: 'fr',
  parentGender: 'maman',
  illnesses: [],
  hardDaysCardEnabled: true,
  suggestionsEnabled: true,
  lightFormEnabled: true,
  kidsTabEnabled: false,
  morningStiffnessSeverityEnabled: false,
  indicatorInviteDone: false,
  audienceMeasurementEnabled: true,
}

export type PainWeatherLevel = 1 | 2 | 3 | 4 | 5

export interface PainWeather {
  level: PainWeatherLevel
  icon: string
  color: string
  soft: string
  /** Text or icon color on a light background (`soft`, or the exported card). */
  ink: string
  /** Text color on the app's own surfaces, light or dark (a CSS variable). */
  text: string
}
