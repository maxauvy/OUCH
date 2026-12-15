// « Suivi kiné » (early access): the physio sessions and the exercises given for home, as the person notes them. Everything here is counted
// from the journal, never judged: OUCH does not suggest, choose or dose an exercise, and the pain around the sessions is shown as it was noted,
// with no threshold (the studies validate a rule on the next day's pain for tendinopathy only; see docs/soignants/kinesitherapie.md).
//
// - a session is a day marked « Séance de kiné » among the day's actions, or a physio appointment noted in Consultation;
// - the exercises are a habit of « Ce qu'on a décidé » counted by the action « Exercices du kiné »; the evening answer « En partie » counts as
//   half a day in what is done against what was planned: some of the dose was done, so neither a full day nor none (the usual way of counting
//   adherence is the share of the prescribed dose done). The pain on days with and without counts a partial day among the days with.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { Consultation, DailyEntry, LoggedEntry, PastConsultation, PhysioGoal, PhysioHome, PhysioSeries, PhysioSkipReason, Settings } from '../db/types.ts'
import { PHYSIO_SKIP_REASONS } from '../db/types.ts'
import { daysBetween, shiftISO } from './dates.ts'
import { mean } from './stats.ts'
import type { Decision } from './decisions.ts'

/** The action of « ce qui a aidé » for a session, in each language (the old « Kiné / soins » became it). */
export const SESSION_LABELS = { fr: 'Séance de kiné', en: 'Physio session' } as const
/** The action for the exercises given for home. */
export const EXERCISES_LABELS = { fr: 'Exercices du kiné', en: 'Physio exercises' } as const

/** Sessions a series can have: what a prescription usually says, and the 8 of direct access. */
export const SERIES_TOTALS = [6, 8, 10, 12, 15, 20] as const
/** Any other number of sessions, one at a time with − and +. */
export const SERIES_MIN = 1
export const SERIES_MAX = 40
/** Sessions shown around: the last ones before today. */
export const AROUND_SESSIONS = 4
/** Days needed on each side before a mean pain is quoted. */
export const MIN_SIDE = 3

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim().toLocaleLowerCase()
export const isSessionLabel = (s: string) => Object.values(SESSION_LABELS).some((l) => tidy(l) === tidy(s))
export const isExercisesLabel = (s: string) => Object.values(EXERCISES_LABELS).some((l) => tidy(l) === tidy(s))

/** « Suivi kiné » is switched on in the settings (open to everyone since it left the early access). */
export function physioActive(settings: Pick<Settings, 'physioTracking'> | undefined): boolean {
  return !!settings?.physioTracking
}

export const hasSession = (e: Pick<DailyEntry, 'positiveActions'>) => (e.positiveActions ?? []).some(isSessionLabel)
/** The day counts as a day of exercises (done or in part). */
export const exercisesDone = (e: Pick<DailyEntry, 'positiveActions'>) => (e.positiveActions ?? []).some(isExercisesLabel)
/** In part: some of the exercises, half a day. Only when the action is there too (it may have been taken off by hand). */
export const exercisesPart = (e: Pick<DailyEntry, 'positiveActions' | 'physioExercises'>) => e.physioExercises === 'part' && exercisesDone(e)

/** The days of a session, oldest first: the days marked « Séance de kiné » and the physio appointments that took place, up to `to`. */
export function sessionDates(entries: readonly Pick<DailyEntry, 'date' | 'positiveActions'>[], past: readonly PastConsultation[] | undefined, to: string): string[] {
  const days = new Set<string>()
  for (const e of entries) if (e.date <= to && hasSession(e)) days.add(e.date)
  for (const p of past ?? []) if (p.kind === 'kine' && p.date <= to) days.add(p.date)
  return [...days].sort()
}

/** Days without a session after which the next one starts a new series, and after which OUCH asks whether the sessions are over. */
export const SERIES_GAP_DAYS = 21
/** After « Pas encore », the days before « Tes séances de kiné sont finies ? » is asked again (once). */
export const END_ASK_AGAIN_DAYS = 14
/** Past this many days since the last session, the question is not asked any more: too far back for a result to mean much. */
export const END_ASK_MAX_DAYS = 60

/**
 * The sessions of a series the person said was over: those up to the day they said so (`total`), then each one noted within three weeks of
 * the one before, which carries the same series on. A longer gap ends it: the next session belongs to a new series.
 */
function closedRun(series: PhysioSeries, sessions: readonly string[]): string[] {
  const list = sessions.filter((d) => d >= series.start)
  const run = list.slice(0, series.total)
  for (const d of list.slice(series.total)) {
    if (!run.length || daysBetween(run[run.length - 1], d) > SERIES_GAP_DAYS) break
    run.push(d)
  }
  return run
}

/** The sessions the series counts: all of them from its start, or for one said to be over, its sessions as above. */
const seriesSessions = (series: PhysioSeries, sessions: readonly string[]) => (series.closed ? closedRun(series, sessions) : sessions.filter((d) => d >= series.start))

/** How many sessions the series has: those planned, or for one said to be over, those it counted. */
export const seriesTotal = (series: PhysioSeries, sessions: readonly string[]) => (series.closed ? closedRun(series, sessions).length || series.total : series.total)

/** Where the series stands: the sessions since it started (up to today), against those planned. */
export function seriesProgress(series: PhysioSeries | undefined, sessions: readonly string[], today: string): { done: number; total: number; start: string } | null {
  if (!series) return null
  return { done: seriesSessions(series, sessions).filter((d) => d <= today).length, total: seriesTotal(series, sessions), start: series.start }
}

/** The series kept from a choice of how many sessions: the same start when one runs, otherwise from the earliest of today and the appointment. A
 * number chosen by hand opens a series that was said to be over again. */
export function withSeriesTotal(current: PhysioSeries | undefined, total: number, today: string, appointment?: string): PhysioSeries {
  if (current) {
    const { closed: _closed, closedOn: _closedOn, resultSeen: _resultSeen, ...rest } = current
    return { ...rest, total }
  }
  return { total, start: appointment && appointment < today ? appointment : today }
}

/** The exercises given at an appointment: the latest decision up to `to` counted by the action « Exercices du kiné ». */
function givenExercises(past: readonly PastConsultation[] | undefined, to: string): { decision: Decision; date: string } | null {
  const list = [...(past ?? [])].filter((p) => p.date <= to).sort((a, b) => b.date.localeCompare(a.date))
  for (const p of list) {
    const decision = p.decisions?.find((d) => d.kind === 'habit' && d.action && isExercisesLabel(d.action))
    if (decision) return { decision, date: p.date }
  }
  return null
}

/**
 * The exercises under way on `to`: the latest of the exercises given at an appointment and the programme kept at home. The programme takes
 * over from exercises given before it; exercises given at a later appointment (a new series) take over from it. Stopped, it ends them all,
 * except exercises given at an appointment after the stop. `date` is the day after which they are asked: for the programme, the day before it
 * was set, since it is asked from that day (`home` then says so: its action is the person's own label for « Exercices du kiné »).
 */
export function runningExercises(past: readonly PastConsultation[] | undefined, to: string, home?: PhysioHome): { decision: Decision; date: string; home?: true } | null {
  const given = givenExercises(past, to)
  if (!home || home.start > to) return given
  if (home.stopped && home.stopped <= to) return given && given.date >= home.stopped ? given : null
  if (given && given.date >= home.start) return given
  return { decision: homeDecision(home), date: shiftISO(home.start, -1), home: true }
}

/** The programme as a decision of « Ce qu'on a décidé »: a habit on « Exercices du kiné », its exercises in one line. */
export const homeDecision = (home: PhysioHome): Decision => ({
  kind: 'habit',
  text: home.exercises.join(', '),
  action: EXERCISES_LABELS.fr,
  ...(home.perWeek ? { perWeek: home.perWeek } : {}),
  ...(home.gentle ? { gentle: home.gentle } : {}),
})

export const MAX_HOME_EXERCISES = 3
export const MAX_HOME_LENGTH = 80

/** « Lesquels ? » from a backup: up to three exercise texts, trimmed and cut like the programme's, without repeats. */
export function cleanPartDone(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const list = [...new Set(raw.filter((x): x is string => typeof x === 'string').map((x) => x.replace(/\s+/g, ' ').trim().slice(0, MAX_HOME_LENGTH)).filter(Boolean))].slice(0, MAX_HOME_EXERCISES)
  return list.length ? list : undefined
}

/** The programme kept at home from the exercises under way (« Continuer à la maison »), from `today`. */
export const homeFrom = (decision: Decision, today: string): PhysioHome => ({
  exercises: [decision.text.slice(0, MAX_HOME_LENGTH)],
  ...(decision.perWeek ? { perWeek: decision.perWeek } : {}),
  ...(decision.gentle ? { gentle: decision.gentle } : {}),
  start: today,
})

/** The programme as stored or restored: one to three exercises, a real start, the rest only when sensible. */
export function cleanHome(raw: unknown): PhysioHome | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const line = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_HOME_LENGTH) : '')
  const exercises = Array.isArray(r.exercises) ? r.exercises.map(line).filter(Boolean).slice(0, MAX_HOME_EXERCISES) : []
  const iso = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
  if (!exercises.length || !iso(r.start)) return undefined
  const perWeek = typeof r.perWeek === 'number' && Number.isInteger(r.perWeek) && r.perWeek >= 1 && r.perWeek <= 7 ? r.perWeek : undefined
  const gentle = line(r.gentle)
  return { exercises, start: r.start as string, ...(perWeek ? { perWeek } : {}), ...(gentle ? { gentle } : {}), ...(iso(r.stopped) ? { stopped: r.stopped as string } : {}), ...(r.kept === true ? { kept: true as const } : {}) }
}

export interface ExercisesCount {
  /** Days with the exercises, those done in part counted as half. */
  done: number
  /** Of them, the days in part. */
  part: number
  /** Of the days in part, those of the gentle version the physio planned. */
  gentle: number
  /** Of the days fully done, those where « ça a tiré ». */
  strain: number
  /** Times planned over the stretch, from the times a week (whole weeks only); null when unknown or under a week. */
  planned: number | null
}

/** The exercises done from `from` to `to` (both included), against the times planned. */
export function countExercises(entries: readonly DailyEntry[], from: string, to: string, perWeek: number | undefined): ExercisesCount {
  const days = entries.filter((e) => e.date >= from && e.date <= to && exercisesDone(e))
  const part = days.filter(exercisesPart).length
  const gentle = days.filter((e) => exercisesPart(e) && e.physioGentle).length
  const strain = days.filter((e) => !exercisesPart(e) && e.physioStrain).length
  const weeks = Math.floor((daysBetween(from, to) + 1) / 7)
  return { done: days.length - part / 2, part, gentle, strain, planned: perWeek && weeks > 0 ? perWeek * weeks : null }
}

/** The pain on the days with the exercises (done or in part) and without, over a stretch: null on a side with too few days. */
export function painWithExercises(entries: readonly LoggedEntry[], from: string, to: string): { with: number | null; without: number | null; nWith: number; nWithout: number } {
  const span = entries.filter((e) => e.date >= from && e.date <= to)
  const w = span.filter(exercisesDone)
  const wo = span.filter((e) => !exercisesDone(e))
  return {
    with: w.length >= MIN_SIDE ? mean(w.map((e) => e.painLevel)) : null,
    without: wo.length >= MIN_SIDE ? mean(wo.map((e) => e.painLevel)) : null,
    nWith: w.length,
    nWithout: wo.length,
  }
}

/** The pain noted around each of the last sessions before today: the day before, the day, the day after and two days after (undefined when not noted). */
export function aroundSessions(entries: readonly Pick<DailyEntry, 'date' | 'painLevel'>[], sessions: readonly string[], today: string, count = AROUND_SESSIONS): { date: string; pain: (number | undefined)[] }[] {
  const pain = new Map(entries.filter((e) => e.painLevel !== undefined).map((e) => [e.date, e.painLevel!]))
  return sessions
    .filter((d) => d < today)
    .slice(-count)
    .map((date) => ({ date, pain: [-1, 0, 1, 2].map((o) => { const day = shiftISO(date, o); return day <= today ? pain.get(day) : undefined }) }))
}

/** The stretch the screen for the physio covers: from the last session before today (or the last 7 days when there is none) to today. */
export function sinceLastSession(sessions: readonly string[], today: string): { from: string; session: string | null } {
  const last = [...sessions].filter((d) => d < today).pop() ?? null
  const from = last && daysBetween(last, today) <= 30 ? last : shiftISO(today, -6)
  return { from, session: last && from === last ? last : null }
}

/** The median of the pain over a stretch, as a reference for the days around the sessions: null with fewer than 3 days. */
export function medianPain(entries: readonly LoggedEntry[], from: string, to: string): number | null {
  const v = entries.filter((e) => e.date >= from && e.date <= to).map((e) => e.painLevel).sort((a, b) => a - b)
  if (v.length < 3) return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2
}

/** The reports show the pain around the sessions from this many sessions in the period. */
export const AROUND_MIN_SESSIONS = 3

/** What the reports say of the physio over their period: the sessions, the series, the exercises and the pain with and without them. */
export interface PhysioReport {
  sessions: number
  series: { done: number; total: number; start: string } | null
  therapist?: string
  exercises: { text: string; perWeek?: number; since: string; count: ExercisesCount; pain: ReturnType<typeof painWithExercises>; reasons: { reason: PhysioSkipReason; n: number }[] } | null
  /** The pain around the sessions of the period (day before, day, day after, two days after): the mean of the days noted, from 3 sessions. */
  around?: { sessions: number; cols: { mean: number | null; n: number }[] }
  /** The end-of-series result, when the patient kept it for the doctor and the series ended in the period. */
  result?: SeriesResult
  /** The goals rated at least twice, first and last rating. */
  goals?: GoalTrack[]
  /** The patient's question for the doctor, kept with the result. */
  question?: string
  /** « Ton programme à la maison » read week by week, when the patient kept it for the doctor and it ran in the period. */
  home?: HomeReading
}

export function physioReport(input: { entries: readonly LoggedEntry[]; allEntries: readonly DailyEntry[]; past: readonly PastConsultation[] | undefined; series: PhysioSeries | undefined; from: string; to: string; goals?: readonly PhysioGoal[]; home?: PhysioHome }): PhysioReport | null {
  const { from, to } = input
  const sessions = sessionDates(input.allEntries, input.past, to)
  const inPeriod = sessions.filter((d) => d >= from).length
  const running = runningExercises(input.past, to, input.home)
  // Counted from the day after the exercises were given, or from the start of the period when they were given before it.
  const since = running ? (running.date >= from ? shiftISO(running.date, 1) : from) : from
  const exercises =
    running && since <= to
      ? { text: running.decision.text, perWeek: running.decision.perWeek, since, count: countExercises(input.allEntries, since, to, running.decision.perWeek), pain: painWithExercises(input.entries, since, to), reasons: skipReasons(input.allEntries, since, to) }
      : null
  const aroundList = aroundSessions(input.allEntries, sessions.filter((d) => d >= from), shiftISO(to, 1), Infinity)
  const around =
    aroundList.length >= AROUND_MIN_SESSIONS
      ? {
          sessions: aroundList.length,
          cols: [0, 1, 2, 3].map((i) => {
            const v = aroundList.map((s) => s.pain[i]).filter((p): p is number => p !== undefined)
            return { mean: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, n: v.length }
          }),
        }
      : undefined
  const kept = input.series?.kept ? seriesResult({ allEntries: input.allEntries, past: input.past, series: input.series, today: to }) : null
  const result = kept && kept.end >= from ? kept : null
  const goals = goalTracks({ goals: input.goals, allEntries: input.allEntries, sessions, series: input.series, today: to }).filter((g) => g.points.length + (g.end !== undefined ? 1 : 0) >= 2 && (g.points.at(-1)?.date ?? to) >= from)
  // A programme stopped in the period is read up to the day before it stopped.
  const homeTo = input.home?.stopped && input.home.stopped <= to ? shiftISO(input.home.stopped, -1) : to
  const homeRead = input.home?.kept && input.home.start <= homeTo ? homeReading({ allEntries: input.allEntries, past: input.past, series: input.series, home: { ...input.home, stopped: undefined }, today: homeTo, goals: input.goals }) : null
  const home = homeRead && homeRead.weeks.some((w) => shiftISO(w.start, 6) >= from) ? homeRead : null
  if (!inPeriod && !exercises && !result && !goals.length && !home) return null
  const therapist = [...(input.past ?? [])].filter((p) => p.kind === 'kine' && p.doctor).sort((a, b) => b.date.localeCompare(a.date))[0]?.doctor
  const question = result && input.series?.question?.trim()
  return { sessions: inPeriod, series: seriesProgress(input.series, sessions, to), ...(therapist ? { therapist } : {}), exercises, ...(around ? { around } : {}), ...(result ? { result } : {}), ...(goals.length ? { goals } : {}), ...(question ? { question } : {}), ...(home ? { home } : {}) }
}

/** A physio appointment is noted for that day (the next appointment, in Consultation). */
export function appointmentOn(consultation: Pick<Consultation, 'date' | 'kind'> | undefined, date: string): boolean {
  return !!consultation && consultation.kind === 'kine' && consultation.date === date
}

/** Why the exercises were not done, over a stretch, as the person said it: each reason given, with its days, in a fixed order. A day of the
 * gentle version keeps its reason but is stored as « part », so it is not among the days without. */
export function skipReasons(entries: readonly Pick<DailyEntry, 'date' | 'physioExercises' | 'physioSkipReason'>[], from: string, to: string): { reason: PhysioSkipReason; n: number }[] {
  const n = new Map<PhysioSkipReason, number>()
  for (const e of entries) if (e.date >= from && e.date <= to && e.physioExercises === 'no' && e.physioSkipReason) n.set(e.physioSkipReason, (n.get(e.physioSkipReason) ?? 0) + 1)
  return PHYSIO_SKIP_REASONS.filter((r) => n.has(r)).map((reason) => ({ reason, n: n.get(reason)! }))
}

/** What the line under the day's title says. */
export type PhysioBannerLine = 'done' | 'session' | 'sessionNoted' | 'hard' | 'hardNoted' | 'waiting' | 'noted' | 'skipped' | 'series'

export interface PhysioBanner {
  line: PhysioBannerLine
  /** The series, counted with today's session once it is noted; `pending` when a session is due today and not noted yet. */
  series: { done: number; total: number; pending: boolean } | null
  /** A session today, noted or not: the line opens the screen for the physio. */
  sessionToday: boolean
  therapist?: string
}

/**
 * The line under the day's title while the physio follow-up has something for today: a session today, exercises under way, or a series
 * not finished. Null otherwise. A hard day (`quiet`) has its own gentle words; nothing here is a reproach.
 */
export function physioBanner(input: {
  today: string
  entry: Pick<DailyEntry, 'positiveActions' | 'physioExercises'> | undefined
  allEntries: readonly Pick<DailyEntry, 'date' | 'positiveActions'>[]
  past: readonly PastConsultation[] | undefined
  consultation: Pick<Consultation, 'date' | 'kind' | 'doctor'> | undefined
  series: PhysioSeries | undefined
  quiet: boolean
  home?: PhysioHome
}): PhysioBanner | null {
  const { today, entry, quiet } = input
  // Today's own entry may be fresher than the list (the form saves as it goes).
  const others = input.allEntries.filter((e) => e.date !== today)
  const sessions = sessionDates(entry ? [...others, { date: today, positiveActions: entry.positiveActions }] : others, input.past, today)
  const noted = !!entry && hasSession(entry)
  const sessionToday = noted || appointmentOn(input.consultation, today)
  const progress = seriesProgress(input.series, sessions, today)
  const pending = sessionToday && !noted && !sessions.includes(today)
  const seriesOn = !!progress && (progress.done < progress.total || pending || sessions.includes(today))
  // The series ended on an earlier day, not long ago: its result is ready, the ring is full.
  const end = seriesEnd(input.series, sessions)
  const finished = !sessionToday && !!end && !!input.series && resultFresh(input.series, end, today)
  const running = runningExercises(input.past, today, input.home)
  const exercises = !!running && running.date < today
  if (!sessionToday && !exercises && !seriesOn && !finished) return null
  const answer = entry && exercisesDone(entry) ? (entry.physioExercises === 'part' ? 'part' : 'done') : entry?.physioExercises
  let line: PhysioBannerLine
  if (finished) line = 'done'
  else if (sessionToday) line = pending ? 'session' : 'sessionNoted'
  else if (quiet) line = answer === 'no' ? 'hardNoted' : answer ? 'noted' : 'hard'
  else if (exercises) line = answer === 'no' ? 'skipped' : answer ? 'noted' : 'waiting'
  else line = 'series'
  const therapist = physioTherapist(input.past, input.consultation)
  return {
    line,
    series: progress && (seriesOn || finished) ? { done: Math.min(progress.done, progress.total), total: progress.total, pending: pending && progress.done < progress.total } : null,
    sessionToday,
    ...(therapist ? { therapist } : {}),
  }
}

/** The physio's name, as last written: the latest past physio appointment, else the next one. */
export function physioTherapist(past: readonly PastConsultation[] | undefined, consultation: Pick<Consultation, 'kind' | 'doctor'> | undefined): string | undefined {
  const name = [...(past ?? [])].filter((p) => p.kind === 'kine' && p.doctor).sort((a, b) => b.date.localeCompare(a.date))[0]?.doctor ?? (consultation?.kind === 'kine' ? consultation.doctor : undefined)
  return name?.trim() || undefined
}

/** What is still to note on an ended series' result: the goals not rated « et maintenant », and whether a question for the doctor is chosen. */
export function resultLeft(series: Pick<PhysioSeries, 'question'>, goals: readonly Pick<GoalTrack, 'end'>[]): { goals: number; question: boolean } {
  return { goals: goals.filter((g) => g.end === undefined).length, question: !series.question }
}

/** Days after the last session of a series during which the day's page says its result is ready. */
export const RESULT_DAYS = 7
/** The days compared at each end of a series (fewer on a short one: half of it). */
export const RESULT_WINDOW = 14
/** Days noted needed at each end before the two are compared. */
export const RESULT_MIN_DAYS = 5
/** The gap in mean pain from which the end is said lower or higher (as for a trial's answer). */
export const RESULT_GAP = 0.5

/** The day of the series' last planned session, once they are all done; null while it runs or without a series. */
export function seriesEnd(series: PhysioSeries | undefined, sessions: readonly string[]): string | null {
  if (!series) return null
  if (series.closed) return closedRun(series, sessions).at(-1) ?? null
  return sessions.filter((d) => d >= series.start)[series.total - 1] ?? null
}

/** The day from which the result is shown for a week: the series' last session, or the day the person said it was over when that came later. */
export const resultFrom = (series: Pick<PhysioSeries, 'closedOn'>, end: string) => (series.closedOn && series.closedOn > end ? series.closedOn : end)

/** The result is ready and recent: the series ended before today, its week on the day's page is not over, and it was not opened yet. */
export const resultFresh = (series: PhysioSeries, end: string, today: string) => !series.resultSeen && end < today && daysBetween(resultFrom(series, end), today) <= RESULT_DAYS

/**
 * The sessions under way that no ended series counts, up to `to`: those of a series still running (fewer done than planned), or else the
 * last sessions after the end of the last series, each within three weeks of the one before. Null when there are none: nothing to end.
 */
export function openSessions(series: PhysioSeries | undefined, sessions: readonly string[], to: string): { start: string; list: string[] } | null {
  const upTo = sessions.filter((d) => d <= to)
  const end = seriesEnd(series, upTo)
  if (series && !end) {
    const list = upTo.filter((d) => d >= series.start)
    return list.length ? { start: series.start, list } : null
  }
  const after = upTo.filter((d) => !end || d > end)
  if (!after.length) return null
  let i = after.length - 1
  while (i > 0 && daysBetween(after[i - 1], after[i]) <= SERIES_GAP_DAYS) i--
  const list = after.slice(i)
  return { start: list[0], list }
}

/**
 * The series said to be over on `last`, one of its sessions: it counts the sessions under way up to that day. When they belong to the series
 * kept (one still running), its start and what was kept with it stay; otherwise it is a new series from the first of them.
 */
export function closeSeries(series: PhysioSeries | undefined, sessions: readonly string[], last: string, today: string): PhysioSeries | null {
  const open = openSessions(series, sessions, last)
  if (!open) return null
  const same = !!series && series.start === open.start
  const base: PhysioSeries = same ? { ...series! } : { total: 1, start: open.start }
  return { ...base, total: open.list.length, closed: true, closedOn: today }
}

/**
 * « Tes séances de kiné sont finies ? »: the last session of those under way, when it is time to ask. Asked once at least two sessions are
 * noted and three weeks have gone by without one (not past two months), then once more two weeks after « Pas encore »; never by itself.
 */
export function endQuestion(input: { series: PhysioSeries | undefined; sessions: readonly string[]; today: string; asked: { last: string; on: string; again?: true } | undefined }): { last: string; count: number } | null {
  const { today, asked } = input
  const open = openSessions(input.series, input.sessions, today)
  if (!open || open.list.length < 2) return null
  const last = open.list[open.list.length - 1]
  const gap = daysBetween(last, today)
  if (gap < SERIES_GAP_DAYS || gap > END_ASK_MAX_DAYS) return null
  if (asked && asked.last === last && (asked.again || daysBetween(asked.on, today) < END_ASK_AGAIN_DAYS)) return null
  return { last, count: open.list.length }
}

export type SeriesWay = 'lower' | 'same' | 'higher' | 'few'

export interface SeriesResult {
  start: string
  end: string
  total: number
  /** Days compared at each end. */
  window: number
  first: { mean: number | null; n: number }
  last: { mean: number | null; n: number }
  way: SeriesWay
  /** Every day of the series, its pain as noted (undefined when not) and whether it had a session. */
  days: { date: string; pain?: number; session: boolean }[]
  exercises: { count: ExercisesCount; perWeek?: number } | null
  reasons: { reason: PhysioSkipReason; n: number }[]
}

/**
 * The end-of-series result: the series' sessions all done, what the journal saw from its first day to its last session. The mean pain of
 * its first days against its last ones (only with enough days noted on each side), the exercises done against planned, and the reasons
 * given for the days without. Described, never judged: a series often starts when the pain is high, and pain can ease on its own.
 */
export function seriesResult(input: { allEntries: readonly DailyEntry[]; past: readonly PastConsultation[] | undefined; series: PhysioSeries | undefined; today: string }): SeriesResult | null {
  const { series, today } = input
  const sessions = sessionDates(input.allEntries, input.past, today)
  const end = seriesEnd(series, sessions)
  if (!series || !end) return null
  const length = daysBetween(series.start, end) + 1
  const window = Math.max(1, Math.min(RESULT_WINDOW, Math.floor(length / 2)))
  const pain = new Map(input.allEntries.filter((e) => e.painLevel !== undefined).map((e) => [e.date, e.painLevel!]))
  const side = (from: string, to: string) => {
    const v = [...pain].filter(([d]) => d >= from && d <= to).map(([, p]) => p)
    return { mean: v.length >= RESULT_MIN_DAYS ? mean(v) : null, n: v.length }
  }
  const first = side(series.start, shiftISO(series.start, window - 1))
  const last = side(shiftISO(end, -(window - 1)), end)
  const gap = first.mean !== null && last.mean !== null ? last.mean - first.mean : null
  const way: SeriesWay = gap === null ? 'few' : gap <= -RESULT_GAP ? 'lower' : gap >= RESULT_GAP ? 'higher' : 'same'
  const inSeries = new Set(sessions.filter((d) => d >= series.start && d <= end))
  const days = Array.from({ length }, (_, i) => {
    const date = shiftISO(series.start, i)
    return { date, pain: pain.get(date), session: inSeries.has(date) }
  })
  // The exercises given during the series (or before it) count from the day after they were given, up to its last session.
  const running = runningExercises(input.past, end)
  const since = running ? (running.date >= series.start ? shiftISO(running.date, 1) : series.start) : null
  const exercises = running && since && since <= end ? { count: countExercises(input.allEntries, since, end, running.decision.perWeek), perWeek: running.decision.perWeek } : null
  return { start: series.start, end, total: seriesTotal(series, sessions), window, first, last, way, days, exercises, reasons: since && since <= end ? skipReasons(input.allEntries, since, end) : [] }
}

/** What the page to give the physio holds: what « Pour ton kiné » shows, as of `today`. Everything is as noted, nothing read into it. */
export interface PhysioSheet {
  /** The session the page starts from (the last one before today), or null when it covers the last 7 days. */
  session: string | null
  /** The days covered, oldest first, at most 8, with the pain noted (undefined when not). */
  days: { date: string; pain?: number }[]
  nextDay?: number
  median: number | null
  /** The exercises since the last session: done (in part as half), in part, planned over those days (rounded), the reasons for the days without. */
  exercises: { text: string; perWeek?: number; given: string; done: number; part: number; gentle: number; strain: number; planned: number | null; reasons: { reason: PhysioSkipReason; n: number }[] } | null
  around: { date: string; pain: (number | undefined)[] }[]
  /** The series: sessions done before today, the total, its start; `today` when a physio appointment or a session is today. */
  series: { done: number; total: number; start: string; today: boolean } | null
  /** The exercises over the whole series (from the day after they were given). */
  seriesExercises: { done: number; planned: number | null; reasons: { reason: PhysioSkipReason; n: number }[] } | null
  result: SeriesResult | null
  /** The person's goals with at least one rating. */
  goals: GoalTrack[]
  /** « Ton programme à la maison » under way, read week by week (as on the screen, kept for the doctor or not). */
  home: HomeReading | null
}

export function physioSheet(input: { allEntries: readonly DailyEntry[]; past: readonly PastConsultation[] | undefined; consultation: Pick<Consultation, 'date' | 'kind'> | undefined; series: PhysioSeries | undefined; today: string; goals?: readonly PhysioGoal[]; home?: PhysioHome }): PhysioSheet {
  const { allEntries, past, series, today } = input
  const sessions = sessionDates(allEntries, past, today)
  const { from, session } = sinceLastSession(sessions, today)
  const pain = new Map(allEntries.filter((e) => e.painLevel !== undefined).map((e) => [e.date, e.painLevel!]))
  const length = daysBetween(from, today) + 1
  const days = Array.from({ length }, (_, i) => shiftISO(from, i))
    .slice(-8)
    .map((date) => ({ date, pain: pain.get(date) }))
  const logged = allEntries.filter((e): e is LoggedEntry => e.painLevel !== undefined)
  const running = runningExercises(past, today, input.home)
  const exFrom = running ? (running.date >= from ? shiftISO(running.date, 1) : from) : from
  let exercises: PhysioSheet['exercises'] = null
  if (running && exFrom <= today) {
    const count = countExercises(allEntries, exFrom, today, undefined)
    const span = daysBetween(exFrom, today) + 1
    exercises = {
      text: running.decision.text,
      perWeek: running.decision.perWeek,
      given: running.date,
      done: count.done,
      part: count.part,
      gentle: count.gentle,
      strain: count.strain,
      planned: running.decision.perWeek ? Math.round((running.decision.perWeek * span) / 7) : null,
      reasons: skipReasons(allEntries, exFrom, today),
    }
  }
  const before = sessions.filter((d) => d < today)
  const sessionToday = sessions.includes(today) || appointmentOn(input.consultation, today)
  const progress = seriesProgress(series, before, today)
  const series_ = progress ? { ...progress, today: sessionToday } : null
  let seriesExercises: PhysioSheet['seriesExercises'] = null
  if (series && running) {
    const since = running.date >= series.start ? shiftISO(running.date, 1) : series.start
    if (since <= today) {
      const count = countExercises(allEntries, since, today, undefined)
      const span = daysBetween(since, today) + 1
      seriesExercises = { done: count.done, planned: running.decision.perWeek ? Math.round((running.decision.perWeek * span) / 7) : null, reasons: skipReasons(allEntries, since, today) }
    }
  }
  return {
    session,
    days,
    ...(session && pain.has(shiftISO(session, 1)) ? { nextDay: pain.get(shiftISO(session, 1)) } : {}),
    median: medianPain(logged, from, today),
    exercises,
    around: aroundSessions(allEntries, sessions, today),
    series: series_,
    seriesExercises,
    result: seriesResult({ allEntries, past, series, today }),
    goals: goalTracks({ goals: input.goals, allEntries, sessions, series, today }).filter((g) => g.points.length || g.end !== undefined),
    home: homeReading({ allEntries, past, series, home: input.home, today, goals: input.goals }),
  }
}

// « Ton objectif »: what the person would like to be able to do again, rated on session days from 0 (impossible) to 10 (as before). The idea of
// the physios' Patient-Specific Functional Scale (Stratford 1995): the person's own activities, the same 0–10 numbers. Shown as noted, no threshold.

export const MAX_GOALS = 3
export const MAX_GOAL_LENGTH = 80
const GOAL_ID = /^[a-z0-9-]{1,40}$/

const isRating = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10

/** The goals as stored or restored: a sentence each, a valid id, no repeat, three at most. */
export function cleanGoals(raw: unknown): PhysioGoal[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: PhysioGoal[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const { id, text } = r as Record<string, unknown>
    const clean = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, MAX_GOAL_LENGTH) : ''
    if (typeof id !== 'string' || !GOAL_ID.test(id) || !clean || out.some((g) => g.id === id)) continue
    out.push({ id, text: clean })
    if (out.length === MAX_GOALS) break
  }
  return out.length ? out : undefined
}

/** Ratings as stored or restored: whole numbers from 0 to 10, by a valid id. */
export function cleanGoalRatings(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out = Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([id, v]) => GOAL_ID.test(id) && isRating(v))) as Record<string, number>
  return Object.keys(out).length ? out : undefined
}

/** A new goal's id. */
export const newGoalId = () => `g-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export interface GoalTrack {
  goal: PhysioGoal
  /** The ratings of the session days, oldest first (from the series' start when there is one). */
  points: { date: string; value: number }[]
  /** « Et maintenant ? », given in the end-of-series result. */
  end?: number
  first: number | null
  last: number | null
}

/** Each goal's ratings: those of session days up to `today` (a rating left on a day no longer marked a session is not shown), then the end-of-series one. */
export function goalTracks(input: { goals: readonly PhysioGoal[] | undefined; allEntries: readonly Pick<DailyEntry, 'date' | 'physioGoals'>[]; sessions: readonly string[]; series: PhysioSeries | undefined; today: string }): GoalTrack[] {
  const { series, today } = input
  const sessions = new Set(input.sessions)
  const from = series?.start ?? ''
  const days = input.allEntries.filter((e) => e.physioGoals && e.date >= from && e.date <= today && sessions.has(e.date)).sort((a, b) => a.date.localeCompare(b.date))
  return (input.goals ?? []).map((goal) => {
    const points = days.flatMap((e) => (isRating(e.physioGoals![goal.id]) ? [{ date: e.date, value: e.physioGoals![goal.id]! }] : []))
    const end = series?.goalsEnd?.[goal.id]
    return { goal, points, ...(isRating(end) ? { end } : {}), first: points[0]?.value ?? (isRating(end) ? end : null), last: isRating(end) ? end : (points.at(-1)?.value ?? null) }
  })
}

/** The goals' tracks over the series under way, from the journal and the appointments. */
export const seriesGoals = (input: { goals: readonly PhysioGoal[] | undefined; allEntries: readonly DailyEntry[]; past: readonly PastConsultation[] | undefined; series: PhysioSeries | undefined; today: string }): GoalTrack[] =>
  goalTracks({ ...input, sessions: sessionDates(input.allEntries, input.past, input.today) })

/** The longest question kept with the result. */
export const MAX_SERIES_QUESTION = 140

/** The questions offered under the end-of-series result, for the doctor: one that follows the way the pain went (none when too few days
 * were noted), one per goal (the first only), and a new series. Questions only: OUCH does not say what to do. */
export type SeriesQuestion = { key: 'lower' | 'same' | 'higher' | 'newSeries' } | { key: 'goal'; goal: string }
export function seriesQuestions(way: SeriesWay, goals: readonly PhysioGoal[] | undefined): SeriesQuestion[] {
  const first = goals?.[0]?.text
  return [...(way === 'few' ? [] : [{ key: way }]), ...(first ? [{ key: 'goal' as const, goal: first }] : []), { key: 'newSeries' as const }]
}

/** The weeks of the programme kept at home shown at most, the latest. */
export const MAX_HOME_WEEKS = 6

export interface HomeWeek {
  start: string
  /** The week still under way (today is in it): its figures are not complete. */
  current: boolean
  /** Days with the exercises, a day in part counted as half. */
  done: number
  /** The mean pain of the days noted, from 3 of them; null otherwise. */
  pain: number | null
}

export interface HomeReading {
  start: string
  perWeek?: number
  /** The latest weeks, oldest first, in blocks of seven days from the programme's first day. */
  weeks: HomeWeek[]
  /** Times a week on average over the whole weeks; null before the first one ends. */
  perWeekDone: number | null
  /** The mean pain since the programme started, from 5 days noted. */
  pain: number | null
  /** The mean pain of the last days of the series the programme followed, when there was one and its end had enough days. */
  reference: { end: string; mean: number } | null
  /** The pain since against the end of the series (same gap as a trial's answer); null without both. */
  way: 'lower' | 'same' | 'higher' | null
  /** The goals rated during the programme (on days without a session): the last rating of the series as a landmark, then those since. */
  goals: HomeGoal[]
  /** « Lesquels ? »: the days « en partie » with the exercises done ticked, and how many times each exercise of the programme was left aside. */
  part: { days: number; skipped: { text: string; n: number }[] } | null
}

export interface HomeGoal {
  goal: PhysioGoal
  /** The last rating of the series the programme followed, when there was one: « Et maintenant ? » at its end, else the last session's. */
  end: number | null
  /** Where `end` comes from. */
  endAt: 'end' | 'session'
  /** The ratings since the programme started, oldest first. */
  points: { date: string; value: number }[]
}

/**
 * « Ton programme à la maison », read week by week from its first day: the exercises done and the mean pain of each week, and against the end
 * of the series it followed, the pain since. Described as noted, nothing read into it: the pain moves for other reasons too.
 */
export function homeReading(input: { allEntries: readonly DailyEntry[]; past: readonly PastConsultation[] | undefined; series: PhysioSeries | undefined; home: PhysioHome | undefined; today: string; goals?: readonly PhysioGoal[] }): HomeReading | null {
  const { home, today, allEntries } = input
  if (!home || home.start > today || (home.stopped && home.stopped <= today)) return null
  const pain = new Map(allEntries.filter((e) => e.painLevel !== undefined).map((e) => [e.date, e.painLevel!]))
  const painOver = (from: string, to: string, min: number) => {
    const v = [...pain].filter(([d]) => d >= from && d <= to).map(([, p]) => p)
    return v.length >= min ? mean(v) : null
  }
  const n = Math.floor(daysBetween(home.start, today) / 7) + 1
  const all: HomeWeek[] = Array.from({ length: n }, (_, i) => {
    const start = shiftISO(home.start, i * 7)
    const end = shiftISO(start, 6)
    return { start, current: end >= today, done: countExercises(allEntries, start, end < today ? end : today, undefined).done, pain: painOver(start, end, 3) }
  })
  const full = all.filter((w) => !w.current)
  const result = seriesResult({ allEntries, past: input.past, series: input.series, today })
  const reference = result && result.end <= home.start && result.last.mean !== null ? { end: result.end, mean: result.last.mean } : null
  const since = painOver(home.start, today, RESULT_MIN_DAYS)
  const gap = reference && since !== null ? since - reference.mean : null
  return {
    start: home.start,
    ...(home.perWeek ? { perWeek: home.perWeek } : {}),
    weeks: all.slice(-MAX_HOME_WEEKS),
    perWeekDone: full.length ? full.reduce((a, w) => a + w.done, 0) / full.length : null,
    pain: since,
    reference,
    way: gap === null ? null : gap <= -RESULT_GAP ? 'lower' : gap >= RESULT_GAP ? 'higher' : 'same',
    goals: homeGoals({ goals: input.goals, allEntries, past: input.past, series: input.series, home, today }),
    part: partSkipped(allEntries, home, today),
  }
}

/** Over the programme, the days « en partie » detailed with « Lesquels ? », and each exercise left aside on them (most often first). */
export function partSkipped(allEntries: readonly Pick<DailyEntry, 'date' | 'physioExercises' | 'physioGentle' | 'physioPartDone'>[], home: PhysioHome, today: string): HomeReading['part'] {
  if (home.exercises.length < 2) return null
  const days = allEntries.filter((e) => e.date >= home.start && e.date <= today && e.physioExercises === 'part' && !e.physioGentle && e.physioPartDone?.length)
  if (!days.length) return null
  const skipped = home.exercises
    .map((text) => ({ text, n: days.filter((e) => !e.physioPartDone!.includes(text)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
  return skipped.length ? { days: days.length, skipped } : null
}

/** The goals rated since the programme started, on days without a session, with the series' last rating before them. */
function homeGoals(input: { goals: readonly PhysioGoal[] | undefined; allEntries: readonly DailyEntry[]; past: readonly PastConsultation[] | undefined; series: PhysioSeries | undefined; home: PhysioHome; today: string }): HomeGoal[] {
  if (!input.goals?.length) return []
  const sessions = sessionDates(input.allEntries, input.past, input.today)
  const tracks = goalTracks({ goals: input.goals, allEntries: input.allEntries, sessions, series: input.series, today: input.today })
  const off = new Set(sessions)
  const days = input.allEntries.filter((e) => e.physioGoals && e.date >= input.home.start && e.date <= input.today && !off.has(e.date)).sort((a, b) => a.date.localeCompare(b.date))
  return tracks.flatMap((t) => {
    const points = days.flatMap((e) => (isRating(e.physioGoals![t.goal.id]) ? [{ date: e.date, value: e.physioGoals![t.goal.id]! }] : []))
    const session = t.points.filter((p) => p.date < input.home.start).at(-1)?.value ?? null
    return points.length ? [{ goal: t.goal, ...(t.end !== undefined ? { end: t.end, endAt: 'end' as const } : { end: session, endAt: 'session' as const }), points }] : []
  })
}

/** The ratings a goal's line shows: the series' last one, then the latest three since the programme started. */
export function homeGoalParts(g: HomeGoal): { end: number | null; endAt: HomeGoal['endAt']; points: { date: string; value: number }[] } {
  return { end: g.end, endAt: g.endAt, points: g.points.slice(-3) }
}

/** « Ton programme te sert toujours ? » comes this many days into the programme at home, and stays this many days at most. */
export const HOME_CHECK_DAYS = 42
export const HOME_CHECK_SHOWN_DAYS = 7

/** The six-week check is due: the programme runs, has reached six weeks, was not answered yet, and the week to answer has not gone by. */
export function homeCheckDue(input: { home: PhysioHome | undefined; today: string; check: Settings['physioHomeCheck'] }): boolean {
  const { home, today } = input
  if (!home || (home.stopped && home.stopped <= today) || input.check?.start === home.start) return false
  const n = daysBetween(home.start, today)
  return n >= HOME_CHECK_DAYS && n < HOME_CHECK_DAYS + HOME_CHECK_SHOWN_DAYS
}

/** The rhythm one step lighter, among those offered (7, 5, 3, 2, 1 a week). */
const LIGHTER: Record<number, number> = { 7: 5, 5: 3, 3: 2, 2: 1 }

/** « Je l'allège »: once a week less (when a rhythm above once is set), or the gentle version as the programme (when there is one). */
export function lighterOptions(home: PhysioHome): { perWeek?: number; gentle?: string } {
  const perWeek = home.perWeek ? LIGHTER[home.perWeek] : undefined
  return { ...(perWeek ? { perWeek } : {}), ...(home.gentle ? { gentle: home.gentle } : {}) }
}

/** The programme once lighter: the new rhythm, or the gentle version in place of the exercises (no gentle version left then). */
export function lighterHome(home: PhysioHome, how: 'perWeek' | 'gentle'): PhysioHome {
  const o = lighterOptions(home)
  if (how === 'perWeek') return o.perWeek ? { ...home, perWeek: o.perWeek } : home
  if (!o.gentle) return home
  const { gentle: _gentle, ...rest } = home
  return { ...rest, exercises: [o.gentle] }
}

/** During the programme at home, a goal is asked again this many days after it was last rated (or after the programme started). */
export const HOME_GOAL_EVERY_DAYS = 14

/**
 * The goal asked in the evening card during « Ton programme à la maison »: one an evening, the one rated longest ago, on the 14th and 15th
 * day after its last rating (or after the programme's first day), then 14 days later if both evenings went by. Not on a hard day, not on a
 * session day (the session asks all the goals), not after « Pas ce soir » that evening. A goal already rated today stays shown.
 */
export function homeGoalAsk(input: { goals: readonly PhysioGoal[] | undefined; allEntries: readonly Pick<DailyEntry, 'date' | 'physioGoals'>[]; home: PhysioHome | undefined; today: string; todayRatings?: Record<string, number>; quiet: boolean; skipped?: string; session: boolean }): PhysioGoal | null {
  const { home, today } = input
  if (!input.goals?.length || !home || home.start > today || (home.stopped && home.stopped <= today) || input.session) return null
  const rated = input.goals.find((g) => isRating(input.todayRatings?.[g.id]))
  if (rated) return rated
  if (input.quiet || input.skipped === today) return null
  const last = (g: PhysioGoal) => {
    let d = shiftISO(home.start, -1)
    for (const e of input.allEntries) if (e.date < today && e.date > d && isRating(e.physioGoals?.[g.id])) d = e.date
    return d
  }
  const due = input.goals
    .map((g) => ({ g, last: last(g) }))
    .filter(({ last }) => {
      const n = daysBetween(last, today)
      return n >= HOME_GOAL_EVERY_DAYS && n % HOME_GOAL_EVERY_DAYS <= 1
    })
    .sort((a, b) => a.last.localeCompare(b.last))
  return due[0]?.g ?? null
}

/** The latest rating of a goal before a day: one noted since the programme started, else the end of the series (« Et maintenant ? »), else
 * the last session's. The mark under tonight's question. */
export function lastGoalRating(goal: PhysioGoal, allEntries: readonly Pick<DailyEntry, 'date' | 'physioGoals'>[], today: string, series: PhysioSeries | undefined, since: string): number | null {
  const before = allEntries.filter((e) => e.date < today && isRating(e.physioGoals?.[goal.id])).sort((a, b) => b.date.localeCompare(a.date))[0]
  const end = series?.goalsEnd?.[goal.id]
  if (before && (before.date >= since || !isRating(end))) return before.physioGoals![goal.id]!
  return isRating(end) ? end : null
}
