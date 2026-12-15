// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyEntry, LoggedEntry, PastConsultation } from '../src/db/types.ts'
import { shiftISO } from '../src/lib/dates.ts'
import { followDecisions } from '../src/lib/decisions.ts'
import { cleanDecisions } from '../src/lib/decisions.ts'
import { currentActionKey, currentLabels } from '../src/lib/renamedSuggestions.ts'
import { sanitizeBackup } from '../src/lib/backupSanitize.ts'
import {
  appointmentOn, physioTherapist, resultLeft, cleanGoals, cleanHome, cleanPartDone, homeCheckDue, lighterOptions, lighterHome, partSkipped, homeReading, homeGoalAsk, lastGoalRating, closeSeries, homeFrom, endQuestion, openSessions, resultFresh, seriesTotal, goalTracks, seriesQuestions, physioSheet, seriesEnd, seriesResult, aroundSessions, countExercises, physioBanner, skipReasons, medianPain, painWithExercises, physioActive, physioReport, runningExercises, seriesProgress, sessionDates, sinceLastSession, withSeriesTotal,
} from '../src/lib/physio.ts'

const D = '2026-11-03' // a Tuesday
const day = (n: number) => shiftISO(D, n)
const entry = (n: number, pain: number, extra: Partial<DailyEntry> = {}): LoggedEntry => ({ date: day(n), painLevel: pain, createdAt: 0, updatedAt: 0, ...extra })
const session = { positiveActions: ['Séance de kiné'] }
const done = { positiveActions: ['Exercices du kiné'], physioExercises: 'done' as const }
const part = { positiveActions: ['Exercices du kiné'], physioExercises: 'part' as const }
const exercisesGiven: PastConsultation = { date: day(0), kind: 'kine', doctor: 'Mme Durand', decisions: [{ kind: 'habit', text: 'Gainage, 15 min', action: 'Exercices du kiné', perWeek: 5 }] }

test('« Suivi kiné » is on when switched on, for everyone', () => {
  assert.equal(physioActive({ physioTracking: true }), true)
  assert.equal(physioActive({}), false)
})

test('the old « Kiné / soins » becomes « Séance de kiné », in the days, the decisions and the keys', () => {
  assert.deepEqual(currentLabels(['Kiné / soins', 'Chaleur']), ['Séance de kiné', 'Chaleur'])
  assert.deepEqual(currentLabels(['Kiné / soins', 'Séance de kiné']), ['Séance de kiné'])
  assert.deepEqual(currentLabels(['Physiotherapy / care']), ['Physio session'])
  assert.equal(currentActionKey('action:kiné / soins'), 'action:séance de kiné')
  assert.equal(currentActionKey('factor:sleep'), 'factor:sleep')
  assert.deepEqual(cleanDecisions([{ kind: 'habit', text: 'Kiné / soins', action: 'Kiné / soins', perWeek: 1 }]), [{ kind: 'habit', text: 'Séance de kiné', action: 'Séance de kiné', perWeek: 1 }])
  // The person's own sentence is kept as written.
  assert.equal(cleanDecisions([{ kind: 'habit', text: 'Une séance par semaine', action: 'Kiné / soins' }])![0]!.text, 'Une séance par semaine')
})

test('the sessions are the days marked « Séance de kiné » and the physio appointments, once each, up to a day', () => {
  const entries = [entry(0, 4, session), entry(7, 5, session), entry(14, 4, session)]
  const past: PastConsultation[] = [{ date: day(7), kind: 'kine' }, { date: day(10), kind: 'kine' }, { date: day(10), kind: 'gp' }]
  assert.deepEqual(sessionDates(entries, past, day(12)), [day(0), day(7), day(10)])
})

test('a series counts its sessions from its start, and keeps that start when its size changes', () => {
  const sessions = [day(-7), day(0), day(7), day(14)]
  assert.deepEqual(seriesProgress({ total: 8, start: day(0) }, sessions, day(10)), { done: 2, total: 8, start: day(0) })
  assert.equal(seriesProgress(undefined, sessions, day(10)), null)
  assert.deepEqual(withSeriesTotal({ total: 8, start: day(0) }, 10, day(20)), { total: 10, start: day(0) })
  assert.deepEqual(withSeriesTotal(undefined, 8, day(20), day(15)), { total: 8, start: day(15) })
  assert.deepEqual(withSeriesTotal(undefined, 8, day(20), day(25)), { total: 8, start: day(20) })
})

test('the exercises under way are the latest decision counted by « Exercices du kiné », whatever the appointment', () => {
  const gp: PastConsultation = { date: day(3), kind: 'gp', decisions: [{ kind: 'habit', text: 'Marcher', action: 'Marche courte', perWeek: 3 }] }
  assert.equal(runningExercises([gp, exercisesGiven], day(10))?.date, day(0))
  assert.equal(runningExercises([exercisesGiven], day(-1)), null)
  assert.equal(runningExercises([gp], day(10)), null)
})

test('a day in part counts as half a day; taking the action off by hand makes it a day without', () => {
  const entries: DailyEntry[] = [entry(1, 4, done), entry(2, 5, part), entry(3, 5, part), entry(4, 6), entry(5, 5, { physioExercises: 'part' })]
  assert.deepEqual(countExercises(entries, day(1), day(7), 5), { done: 2, part: 2, gentle: 0, strain: 0, planned: 5 })
  assert.equal(countExercises(entries, day(1), day(5), 5).planned, null)
})

test('the follow-up of the decision counts a day in part as half, and says so', () => {
  const entries = [entry(1, 4, done), entry(2, 5, part), entry(3, 5, done), entry(4, 6), entry(5, 6), entry(6, 6), entry(7, 4, done)]
  const [f] = followDecisions(exercisesGiven.decisions!, day(0), day(7), entries, [])
  assert.equal(f!.kind, 'habit')
  if (f!.kind !== 'habit') return
  assert.equal(f.done, 3.5)
  assert.equal(f.part, 1)
  assert.equal(f.planned, 5)
  // The pain on days with counts the day in part among them.
  assert.equal(f.withDays, 4)
})

test('the pain with and without exercises needs three days on each side', () => {
  const entries = [entry(1, 3, done), entry(2, 4, part), entry(3, 5, done), entry(4, 6), entry(5, 6), entry(6, 7)]
  assert.deepEqual(painWithExercises(entries, day(1), day(6)), { with: 4, without: 19 / 3, nWith: 3, nWithout: 3 })
  assert.equal(painWithExercises(entries, day(1), day(5)).without, null)
})

test('around each of the last sessions: the day before, the day, the day after and two days after, as noted', () => {
  const entries = [entry(-1, 4), entry(0, 4, session), entry(1, 6), entry(6, 4), entry(7, 5, session), entry(8, 7)]
  const sessions = sessionDates(entries, [], day(8))
  assert.deepEqual(aroundSessions(entries, sessions, day(8)), [
    { date: day(0), pain: [4, 4, 6, undefined] },
    { date: day(7), pain: [4, 5, 7, undefined] },
  ])
  // The session of today is not around yet.
  assert.deepEqual(aroundSessions(entries, sessions, day(7)).map((s) => s.date), [day(0)])
})

test('the screen covers the days since the last session, or the last 7 days without one', () => {
  assert.deepEqual(sinceLastSession([day(0), day(7)], day(10)), { from: day(7), session: day(7) })
  assert.deepEqual(sinceLastSession([day(7)], day(7)), { from: day(1), session: null })
  assert.deepEqual(sinceLastSession([day(-60)], day(0)), { from: day(-6), session: null })
  assert.equal(medianPain([entry(1, 3), entry(2, 5), entry(3, 4), entry(4, 8)], day(1), day(4)), 4.5)
  assert.equal(medianPain([entry(1, 3)], day(1), day(4)), null)
})

test('the report: the sessions of the period, the series, the exercises from the day after they were given', () => {
  const all = [entry(0, 4, session), entry(1, 4, done), entry(2, 5, part), entry(3, 5, done), entry(4, 6), entry(5, 6), entry(6, 6), entry(7, 4, session)]
  const r = physioReport({ entries: all, allEntries: all, past: [exercisesGiven], series: { total: 8, start: day(0) }, from: day(-10), to: day(7) })
  assert.ok(r)
  assert.equal(r.sessions, 2)
  assert.deepEqual(r.series, { done: 2, total: 8, start: day(0) })
  assert.equal(r.therapist, 'Mme Durand')
  assert.equal(r.exercises?.since, day(1))
  assert.deepEqual(r.exercises?.count, { done: 2.5, part: 1, gentle: 0, strain: 0, planned: 5 })
  // Nothing to say: no block.
  assert.equal(physioReport({ entries: [entry(1, 4)], allEntries: [entry(1, 4)], past: [], series: undefined, from: day(0), to: day(7) }), null)
})

test('a backup brings back the switch, the series and the evening answer, and renames the old action', () => {
  const r = sanitizeBackup({
    entries: [{ date: day(1), painLevel: 4, positiveActions: ['Kiné / soins', 'Exercices du kiné'], physioExercises: 'part' }, { date: day(2), painLevel: 4, physioExercises: 'maybe' }],
    settings: { physioTracking: true, physioSeries: { total: 8, start: day(0) }, leadChoices: { 'action:kiné / soins': { choice: 'kept', at: 1, gap: -1, days: 30 } } },
  })
  assert.ok(r)
  assert.deepEqual(r.entries[0]!.positiveActions, ['Séance de kiné', 'Exercices du kiné'])
  assert.equal(r.entries[0]!.physioExercises, 'part')
  assert.equal(r.entries[1]!.physioExercises, undefined)
  assert.equal(r.settings?.physioTracking, true)
  assert.deepEqual(r.settings?.physioSeries, { total: 8, start: day(0) })
  assert.deepEqual(Object.keys(r.settings?.leadChoices ?? {}), ['action:séance de kiné'])
  const bad = sanitizeBackup({ entries: [], settings: { physioSeries: { total: 0, start: day(0) } } })
  assert.equal(bad?.settings?.physioSeries, undefined)
})

test('a figure written with a decimal comma takes the plural of its value', async () => {
  const { format } = await import('../src/i18n/format.ts')
  assert.equal(format('{{n}} {{n:jour|jours}}', { n: '0,5' }, 'fr'), '0,5 jour')
  assert.equal(format('{{n}} {{n:jour|jours}}', { n: '8,5' }, 'fr'), '8,5 jours')
  assert.equal(format('{{n}} {{n:day|days}}', { n: '1.5' }, 'en'), '1.5 days')
})

test('the reasons for a day without exercises are counted in a fixed order, only on days answered « Pas aujourd’hui »', () => {
  const list = [
    { date: day(1), physioExercises: 'no' as const, physioSkipReason: 'time' as const },
    { date: day(2), physioExercises: 'no' as const, physioSkipReason: 'pain' as const },
    { date: day(3), physioExercises: 'no' as const, physioSkipReason: 'time' as const },
    { date: day(4), physioExercises: 'no' as const },
    { date: day(5), physioExercises: 'done' as const, physioSkipReason: 'forgot' as const },
    { date: day(9), physioExercises: 'no' as const, physioSkipReason: 'tired' as const },
  ]
  assert.deepEqual(skipReasons(list, day(1), day(6)), [{ reason: 'pain', n: 1 }, { reason: 'time', n: 2 }])
})

test('a physio appointment is today only when the next appointment is with the physio on that day', () => {
  assert.equal(appointmentOn({ date: day(2), kind: 'kine' }, day(2)), true)
  assert.equal(appointmentOn({ date: day(2), kind: 'gp' }, day(2)), false)
  assert.equal(appointmentOn({ date: day(3), kind: 'kine' }, day(2)), false)
  assert.equal(appointmentOn(undefined, day(2)), false)
})

test('the line under the title: a session today, then the exercises, then a gentle word on a hard day; nothing without a follow-up', () => {
  const base = { allEntries: [entry(1, 4, session), entry(3, 4, session)], past: [exercisesGiven], series: { total: 10, start: day(0) }, quiet: false }
  // An appointment today, not noted yet (the appointment of day 0 and two days marked count already): the next notch waits.
  const morning = physioBanner({ ...base, today: day(6), entry: undefined, consultation: { date: day(6), kind: 'kine' } })
  assert.equal(morning?.line, 'session')
  assert.deepEqual(morning?.series, { done: 3, total: 10, pending: true })
  assert.equal(morning?.sessionToday, true)
  assert.equal(morning?.therapist, 'Mme Durand')
  // Noted: the ring moves on.
  const after = physioBanner({ ...base, today: day(6), entry: { positiveActions: ['Séance de kiné'] }, consultation: { date: day(6), kind: 'kine' } })
  assert.equal(after?.line, 'sessionNoted')
  assert.deepEqual(after?.series, { done: 4, total: 10, pending: false })
  // An ordinary day: the exercises.
  assert.equal(physioBanner({ ...base, today: day(5), entry: undefined, consultation: undefined })?.line, 'waiting')
  assert.equal(physioBanner({ ...base, today: day(5), entry: { physioExercises: 'no' }, consultation: undefined })?.line, 'skipped')
  assert.equal(physioBanner({ ...base, today: day(5), entry: { positiveActions: ['Exercices du kiné'], physioExercises: 'part' }, consultation: undefined })?.line, 'noted')
  // A hard day.
  assert.equal(physioBanner({ ...base, quiet: true, today: day(5), entry: undefined, consultation: undefined })?.line, 'hard')
  assert.equal(physioBanner({ ...base, quiet: true, today: day(5), entry: { physioExercises: 'no' }, consultation: undefined })?.line, 'hardNoted')
  // No exercises, a series under way: the series alone.
  assert.equal(physioBanner({ ...base, past: [], today: day(5), entry: undefined, consultation: undefined })?.line, 'series')
  // A series finished more than a week ago and no exercises: nothing.
  assert.equal(physioBanner({ ...base, past: [], series: { total: 2, start: day(0) }, today: day(11), entry: undefined, consultation: undefined }), null)
  // The exercises given today start tomorrow.
  assert.equal(physioBanner({ ...base, allEntries: [], series: undefined, past: [{ ...exercisesGiven, date: day(5) }], today: day(5), entry: undefined, consultation: undefined }), null)
})

test('a series ends on its last planned session; until then it has no result', () => {
  const sessions = [day(0), day(2), day(7), day(9)]
  assert.equal(seriesEnd({ total: 4, start: day(0) }, sessions), day(9))
  assert.equal(seriesEnd({ total: 5, start: day(0) }, sessions), null)
  assert.equal(seriesEnd({ total: 2, start: day(2) }, sessions), day(7))
  assert.equal(seriesEnd(undefined, sessions), null)
})

test('the result compares the first and last 14 days of the series, from 5 days noted each side and a gap of 0.5', () => {
  // A series of 4 sessions over 30 days: days 0, 10, 20, 29; pain 6 the first two weeks, then 4.
  const marks = new Set([0, 10, 20, 29])
  const entries: LoggedEntry[] = Array.from({ length: 30 }, (_, i) => entry(i, i < 14 ? 6 : 4, marks.has(i) ? session : {}))
  const r = seriesResult({ allEntries: entries, past: [], series: { total: 4, start: day(0) }, today: day(31) })!
  assert.equal(r.end, day(29))
  assert.equal(r.window, 14)
  assert.deepEqual([r.first, r.last], [{ mean: 6, n: 14 }, { mean: 4, n: 14 }])
  assert.equal(r.way, 'lower')
  assert.equal(r.days.length, 30)
  assert.equal(r.days.filter((d) => d.session).length, 4)
  // Higher, the same, too few days.
  const higher = entries.map((e) => ({ ...e, painLevel: e.date < day(14) ? 4 : 5 }))
  assert.equal(seriesResult({ allEntries: higher, past: [], series: { total: 4, start: day(0) }, today: day(31) })!.way, 'higher')
  const same = entries.map((e) => ({ ...e, painLevel: e.date < day(14) ? 5 : 5.4 }))
  assert.equal(seriesResult({ allEntries: same, past: [], series: { total: 4, start: day(0) }, today: day(31) })!.way, 'same')
  const few = entries.filter((e) => e.date >= day(12) || marks.has(daysFrom(e.date)))
  const rf = seriesResult({ allEntries: few, past: [], series: { total: 4, start: day(0) }, today: day(31) })!
  assert.equal(rf.way, 'few')
  assert.equal(rf.first.mean, null)
  // Not finished: nothing.
  assert.equal(seriesResult({ allEntries: entries, past: [], series: { total: 5, start: day(0) }, today: day(31) }), null)
})

test('a short series compares its two halves; the exercises count from the day after they were given to the last session', () => {
  const marks = new Set([0, 3, 7, 9])
  const entries: LoggedEntry[] = Array.from({ length: 10 }, (_, i) => entry(i, 5, marks.has(i) ? session : i === 4 ? { physioExercises: 'no', physioSkipReason: 'time' } : done))
  const r = seriesResult({ allEntries: entries, past: [{ ...exercisesGiven, date: day(0) }], series: { total: 4, start: day(0) }, today: day(12) })!
  assert.equal(r.window, 5)
  assert.equal(r.way, 'same')
  assert.deepEqual(r.exercises?.count, { done: 5, part: 0, gentle: 0, strain: 0, planned: 5 })
  assert.deepEqual(r.reasons, [{ reason: 'time', n: 1 }])
})

test('the line under the title says the series is finished for a week after its last session, ring full', () => {
  const allEntries = [0, 2, 7, 9].map((n) => entry(n, 4, session))
  const at = (n: number) => physioBanner({ today: day(n), entry: undefined, allEntries, past: [], consultation: undefined, series: { total: 4, start: day(0) }, quiet: false })
  assert.equal(at(10)?.line, 'done')
  assert.deepEqual(at(10)?.series, { done: 4, total: 4, pending: false })
  assert.equal(at(16)?.line, 'done')
  assert.equal(at(17), null)
})

const daysFrom = (iso: string) => Math.round((Date.parse(iso) - Date.parse(D)) / 86_400_000)

test('the report carries the result only when it was kept for the doctor and the series ended in the period', () => {
  const marks = new Set([0, 3, 7, 9])
  const entries: LoggedEntry[] = Array.from({ length: 12 }, (_, i) => entry(i, 5, marks.has(i) ? session : {}))
  const base = { entries, allEntries: entries, past: [], from: day(0), to: day(11) }
  assert.equal(physioReport({ ...base, series: { total: 4, start: day(0) } })?.result, undefined)
  assert.equal(physioReport({ ...base, series: { total: 4, start: day(0), kept: true } })?.result?.end, day(9))
  assert.equal(physioReport({ ...base, from: day(10), series: { total: 4, start: day(0), kept: true } })?.result, undefined)
})

test('the page for the physio starts from the last session, counts the exercises since, and the series so far', () => {
  // Sessions on days 0, 2, 7; exercises given on day 0 (5 a week); today day 10.
  const marks = new Set([2, 7])
  const entries: LoggedEntry[] = Array.from({ length: 10 }, (_, i) => entry(i, 5, marks.has(i) ? session : i === 8 ? { physioExercises: 'no', physioSkipReason: 'pain' } : i === 9 ? part : i > 0 ? done : {}))
  const s = physioSheet({ allEntries: entries, past: [exercisesGiven], consultation: { date: day(10), kind: 'kine' }, series: { total: 10, start: day(0) }, today: day(10) })
  assert.equal(s.session, day(7))
  assert.deepEqual(s.days.map((d) => d.date), [day(7), day(8), day(9), day(10)])
  assert.equal(s.nextDay, 5)
  assert.deepEqual(s.exercises && { done: s.exercises.done, part: s.exercises.part, planned: s.exercises.planned, reasons: s.exercises.reasons }, { done: 0.5, part: 1, planned: 3, reasons: [{ reason: 'pain', n: 1 }] })
  assert.deepEqual(s.series, { done: 3, total: 10, start: day(0), today: true })
  assert.equal(s.seriesExercises?.planned, 7)
  assert.equal(s.result, null)
})

test('« Faits, ça a tiré » and the gentle version are counted apart; a gentle day is half a day and not a day without', () => {
  const gentleDay = { positiveActions: ['Exercices du kiné'], physioExercises: 'part' as const, physioGentle: true as const, physioSkipReason: 'pain' as const }
  const entries = [entry(1, 3, { ...done, physioStrain: true }), entry(2, 3, done), entry(3, 7, gentleDay), entry(4, 4, part), entry(5, 4, { physioExercises: 'no', physioSkipReason: 'time' })]
  assert.deepEqual(countExercises(entries, day(1), day(7), 5), { done: 3, part: 2, gentle: 1, strain: 1, planned: 5 })
  assert.deepEqual(skipReasons(entries, day(1), day(7)), [{ reason: 'time', n: 1 }])
})

test('the gentle version is kept with the physio exercises only, and a backup keeps the feeling only with its answer', () => {
  const list = cleanDecisions([
    { kind: 'habit', text: 'Gainage', action: 'Exercices du kiné', perWeek: 5, gentle: '  Respiration,   5 min ' },
    { kind: 'habit', text: 'Marcher', action: 'Marche courte', gentle: 'Marcher moins' },
  ])
  assert.equal(list?.[0]?.gentle, 'Respiration, 5 min')
  assert.equal(list?.[1]?.gentle, undefined)
  const r = sanitizeBackup({
    entries: [
      { date: day(1), painLevel: 4, physioExercises: 'done', physioStrain: true },
      { date: day(2), painLevel: 4, physioExercises: 'part', physioGentle: true, physioSkipReason: 'tired' },
      { date: day(3), painLevel: 4, physioExercises: 'no', physioStrain: true, physioGentle: true },
    ],
  })
  assert.equal(r?.entries[0]?.physioStrain, true)
  assert.equal(r?.entries[1]?.physioGentle, true)
  assert.equal(r?.entries[1]?.physioSkipReason, 'tired')
  assert.equal(r?.entries[2]?.physioStrain, undefined)
  assert.equal(r?.entries[2]?.physioGentle, undefined)
})

test('« Ton objectif »: the ratings of the session days of the series, oldest first, then the end-of-series one; three goals at most', () => {
  const goals = cleanGoals([
    { id: 'g-a', text: '  Monter   un étage ' },
    { id: 'g-a', text: 'Doublon' },
    { id: 'BAD ID', text: 'x' },
    { id: 'g-b', text: '' },
    { id: 'g-c', text: 'Porter mes courses' },
    { id: 'g-d', text: 'Dormir sur le côté' },
    { id: 'g-e', text: 'Marcher' },
  ])
  assert.deepEqual(goals?.map((g) => g.text), ['Monter un étage', 'Porter mes courses', 'Dormir sur le côté'])
  const entries: Pick<DailyEntry, 'date' | 'physioGoals'>[] = [
    { date: day(-3), physioGoals: { 'g-a': 1 } }, // before the series
    { date: day(1), physioGoals: { 'g-a': 3 } },
    { date: day(2), physioGoals: { 'g-a': 9 } }, // not a session day any more
    { date: day(8), physioGoals: { 'g-a': 5, 'g-c': 2 } },
  ]
  const sessions = [day(-3), day(1), day(8)]
  const [a, c] = goalTracks({ goals, allEntries: entries, sessions, series: { total: 6, start: day(0), goalsEnd: { 'g-a': 7 } }, today: day(10) })
  assert.deepEqual(a!.points.map((p) => p.value), [3, 5])
  assert.equal(a!.first, 3)
  assert.equal(a!.last, 7)
  assert.equal(c!.last, 2)
  assert.equal(c!.end, undefined)
})

test('a backup keeps the goals, their ratings from 0 to 10 and the end-of-series one', () => {
  const r = sanitizeBackup({
    entries: [{ date: day(1), painLevel: 4, physioGoals: { 'g-a': 6, 'g-b': 11, 'g-c': 2.5 } }],
    settings: { physioGoals: [{ id: 'g-a', text: 'Monter un étage' }], physioSeries: { total: 8, start: day(0), goalsEnd: { 'g-a': 8, 'g-b': -1 } } },
  })
  assert.deepEqual(r?.entries[0]?.physioGoals, { 'g-a': 6 })
  assert.deepEqual(r?.settings?.physioGoals, [{ id: 'g-a', text: 'Monter un étage' }])
  assert.deepEqual(r?.settings?.physioSeries, { total: 8, start: day(0), goalsEnd: { 'g-a': 8 } })
})

test('the questions for the doctor follow the way of the result and the first goal, then a new series', () => {
  const goals = [{ id: 'g-a', text: 'Monter un étage' }, { id: 'g-b', text: 'Porter mon fils' }]
  assert.deepEqual(seriesQuestions('lower', goals), [{ key: 'lower' }, { key: 'goal', goal: 'Monter un étage' }, { key: 'newSeries' }])
  assert.deepEqual(seriesQuestions('few', undefined), [{ key: 'newSeries' }])
})

test('the question goes in the report with the kept result only, and a backup keeps it tidy', () => {
  const marks = new Set([0, 3, 7, 9])
  const entries: LoggedEntry[] = Array.from({ length: 12 }, (_, i) => entry(i, 5, marks.has(i) ? session : {}))
  const base = { entries, allEntries: entries, past: [], from: day(0), to: day(11) }
  assert.equal(physioReport({ ...base, series: { total: 4, start: day(0), question: 'Et après ?' } })?.question, undefined)
  assert.equal(physioReport({ ...base, series: { total: 4, start: day(0), kept: true, question: ' Et après ? ' } })?.question, 'Et après ?')
  const r = sanitizeBackup({ entries: [], settings: { physioSeries: { total: 8, start: day(0), kept: true, question: '  Et   après ?  ' } } })
  assert.deepEqual(r?.settings?.physioSeries, { total: 8, start: day(0), kept: true, question: 'Et après ?' })
})

test('the report gives the pain around the sessions of the period from 3 sessions, and the reasons for the days without exercises', () => {
  const marks = new Set([0, 3, 7])
  const pain = [4, 6, 7, 4, 6, 6, 5, 3, 8, 5, 5, 5]
  const entries: LoggedEntry[] = pain.map((p, i) => entry(i, p, marks.has(i) ? session : {}))
  const base = { entries, allEntries: entries, past: [], series: undefined, to: day(11) }
  const r = physioReport({ ...base, from: day(0) })
  assert.equal(r?.around?.sessions, 3)
  // The day before the first session is not noted; the session days are 4, 4, 3; the days after 6, 6, 8.
  assert.deepEqual(r?.around?.cols.map((c) => c.n), [2, 3, 3, 3])
  assert.equal(r?.around?.cols[1]?.mean, 11 / 3)
  assert.equal(physioReport({ ...base, from: day(1) })?.around, undefined)

  const given: PastConsultation = { ...exercisesGiven, date: day(-1) }
  const withNo = entries.map((e, i) => (i === 2 ? { ...e, physioExercises: 'no' as const, physioSkipReason: 'pain' as const } : e))
  assert.deepEqual(physioReport({ ...base, entries: withNo, allEntries: withNo, past: [given], from: day(0) })?.exercises?.reasons, [{ reason: 'pain', n: 1 }])
})

test('« C\'était ma dernière séance » without a number planned: a new series from the first session of the run, closed on that day', () => {
  // An old run, then a gap of more than three weeks, then the sessions under way.
  const sessions = [day(-60), day(-50), day(0), day(7), day(14)]
  assert.deepEqual(openSessions(undefined, sessions, day(14)), { start: day(0), list: [day(0), day(7), day(14)] })
  const closed = closeSeries(undefined, sessions, day(14), day(14))
  assert.deepEqual(closed, { total: 3, start: day(0), closed: true, closedOn: day(14) })
  assert.equal(seriesEnd(closed!, sessions), day(14))
  assert.deepEqual(seriesProgress(closed!, sessions, day(20)), { done: 3, total: 3, start: day(0) })
  // Nothing under way any more: no link the next time.
  assert.equal(openSessions(closed!, sessions, day(20)), null)
})

test('a series with a number planned, stopped early: the number becomes the sessions done, the start and what was kept stay', () => {
  const sessions = [day(0), day(7), day(14), day(21)]
  const series = { total: 10, start: day(0), goalsEnd: { g: 4 } }
  assert.deepEqual(openSessions(series, sessions, day(21))?.list, sessions)
  assert.deepEqual(closeSeries(series, sessions, day(21), day(22)), { total: 4, start: day(0), goalsEnd: { g: 4 }, closed: true, closedOn: day(22) })
  // All planned sessions done: nothing to end by hand.
  assert.equal(openSessions({ total: 4, start: day(0) }, sessions, day(21)), null)
  // A number chosen by hand opens it again.
  assert.deepEqual(withSeriesTotal({ total: 4, start: day(0), closed: true, closedOn: day(22) }, 6, day(23)), { total: 6, start: day(0) })
})

test('after the last session, one within three weeks carries the same series on and moves its end; a later one starts a new series', () => {
  const closed = { total: 3, start: day(0), closed: true as const, closedOn: day(14) }
  const within = [day(0), day(7), day(14), day(30)]
  assert.equal(seriesTotal(closed, within), 4)
  assert.equal(seriesEnd(closed, within), day(30))
  assert.equal(openSessions(closed, within, day(30)), null)
  const later = [day(0), day(7), day(14), day(40)]
  assert.equal(seriesTotal(closed, later), 3)
  assert.equal(seriesEnd(closed, later), day(14))
  assert.deepEqual(openSessions(closed, later, day(40)), { start: day(40), list: [day(40)] })
  assert.deepEqual(seriesProgress(closed, later, day(40)), { done: 3, total: 3, start: day(0) })
})

test('the result shows for a week from the last session, or from the day the series was said to be over when that came later', () => {
  const series = { total: 3, start: day(0), closed: true as const, closedOn: day(35) }
  assert.equal(resultFresh(series, day(14), day(35)), true)
  assert.equal(resultFresh(series, day(14), day(42)), true)
  assert.equal(resultFresh(series, day(14), day(43)), false)
  assert.equal(resultFresh({ total: 3, start: day(0) }, day(14), day(14)), false)
  assert.equal(resultFresh({ total: 3, start: day(0) }, day(14), day(21)), true)
  assert.equal(resultFresh({ total: 3, start: day(0) }, day(14), day(22)), false)
})

test('the result opened on « Pour ton kiné » leaves the day’s page at once; a new number of sessions brings it back', () => {
  const seen = { total: 3, start: day(0), resultSeen: true as const }
  assert.equal(resultFresh(seen, day(14), day(16)), false)
  assert.equal(withSeriesTotal(seen, 5, day(16)).resultSeen, undefined)
})

test('« Tes séances de kiné sont finies ? »: after two sessions and three weeks without one, again two weeks after « Pas encore », then no more', () => {
  const sessions = [day(0), day(7)]
  const ask = (today: number, asked?: { last: string; on: string; again?: true }, series?: { total: number; start: string }) => endQuestion({ series, sessions, today: day(today), asked })
  assert.equal(ask(27), null)
  assert.deepEqual(ask(28), { last: day(7), count: 2 })
  assert.equal(endQuestion({ series: undefined, sessions: [day(7)], today: day(28), asked: undefined }), null)
  assert.equal(ask(68), null)
  assert.equal(ask(35, { last: day(7), on: day(28) }), null)
  assert.deepEqual(ask(42, { last: day(7), on: day(28) }), { last: day(7), count: 2 })
  assert.equal(ask(60, { last: day(7), on: day(42), again: true }), null)
  // A « Pas encore » for older sessions does not hold back the question about new ones.
  assert.deepEqual(ask(28, { last: day(-30), on: day(-5), again: true }), { last: day(7), count: 2 })
  // A series with a number planned, all done: its result says it, no question.
  assert.equal(ask(28, undefined, { total: 2, start: day(0) }), null)
  // A series with a number planned that stalled: asked too.
  assert.deepEqual(ask(28, undefined, { total: 8, start: day(0) }), { last: day(7), count: 2 })
  // Yes: the series ends on the last session, its result shows from today.
  const closed = closeSeries(undefined, sessions, day(7), day(28))!
  assert.deepEqual(closed, { total: 2, start: day(0), closed: true, closedOn: day(28) })
  assert.equal(resultFresh(closed, seriesEnd(closed, sessions)!, day(28)), true)
  assert.equal(endQuestion({ series: closed, sessions, today: day(28), asked: undefined }), null)
})

test('a series said to be over is restored from a backup, and so is « Pas encore »', () => {
  const out = sanitizeBackup({ entries: [], settings: { physioSeries: { total: 3, start: day(0), closed: true, closedOn: day(14) }, physioEndAsk: { last: day(7), on: day(28), again: true } } } as never)
  assert.deepEqual(out?.settings?.physioSeries, { total: 3, start: day(0), closed: true, closedOn: day(14) })
  assert.deepEqual(out?.settings?.physioEndAsk, { last: day(7), on: day(28), again: true })
})

test('the programme kept at home takes over from exercises given before it, is asked from its first day, and a stop ends them all', () => {
  const home = { exercises: ['Étirements du dos', 'Gainage'], perWeek: 3, gentle: 'Juste les étirements', start: day(20) }
  // Before it: the exercises given at the appointment.
  assert.equal(runningExercises([exercisesGiven], day(19), home)?.date, day(0))
  const on = runningExercises([exercisesGiven], day(20), home)
  assert.equal(on?.home, true)
  assert.equal(on?.date, day(19))
  assert.deepEqual(on?.decision, { kind: 'habit', text: 'Étirements du dos, Gainage', action: 'Exercices du kiné', perWeek: 3, gentle: 'Juste les étirements' })
  // Without any appointment, the same.
  assert.equal(runningExercises(undefined, day(25), home)?.home, true)
  // Exercises given at a later appointment (a new series) take over.
  const later: PastConsultation = { ...exercisesGiven, date: day(30) }
  assert.equal(runningExercises([exercisesGiven, later], day(31), home)?.home, undefined)
  // Stopped: nothing from that day, the earlier appointment's exercises included; a later appointment's still count.
  const stopped = { ...home, stopped: day(25) }
  assert.equal(runningExercises([exercisesGiven], day(24), stopped)?.home, true)
  assert.equal(runningExercises([exercisesGiven], day(25), stopped), null)
  assert.equal(runningExercises([exercisesGiven, later], day(31), stopped)?.date, day(30))
})

test('« Continuer à la maison » keeps the exercises under way, and the programme is tidied when stored or restored', () => {
  assert.deepEqual(homeFrom(exercisesGiven.decisions![0]!, day(14)), { exercises: ['Gainage, 15 min'], perWeek: 5, start: day(14) })
  assert.deepEqual(cleanHome({ exercises: ['  Marche  ', '', 'a', 'b', 'c'], perWeek: 9, gentle: ' ', start: day(1), stopped: 'hier' }), { exercises: ['Marche', 'a', 'b'], start: day(1) })
  assert.equal(cleanHome({ exercises: [], start: day(1) }), undefined)
  assert.equal(cleanHome({ exercises: ['Marche'], start: 'demain' }), undefined)
  const out = sanitizeBackup({ entries: [], settings: { physioHome: { exercises: ['Marche'], perWeek: 5, start: day(1), stopped: day(9) }, physioHomeDeclined: day(0) } } as never)
  assert.deepEqual(out?.settings?.physioHome, { exercises: ['Marche'], perWeek: 5, start: day(1), stopped: day(9) })
  assert.equal(out?.settings?.physioHomeDeclined, day(0))
})

test('the home programme read week by week: exercises and mean pain per week, the pain since against the end of the series', () => {
  // A series of 3 sessions (day 0, 7, 14), pain 5 at the end; the programme from day 15, pain 3 since, exercises 3 days a week.
  const entries: DailyEntry[] = []
  for (let n = 0; n <= 14; n++) entries.push(entry(n, 5, n % 7 === 0 ? session : {}))
  for (let n = 15; n <= 31; n++) entries.push(entry(n, 3, [15, 17, 19, 22, 24, 26].includes(n) ? done : n === 29 ? part : {}))
  const series = { total: 3, start: day(0) }
  const home = { exercises: ['Gainage'], perWeek: 3, start: day(15) }
  const r = homeReading({ allEntries: entries, past: undefined, series, home, today: day(31) })!
  assert.equal(r.weeks.length, 3)
  assert.deepEqual(r.weeks.map((w) => [w.start, w.done, w.current, w.pain]), [[day(15), 3, false, 3], [day(22), 3, false, 3], [day(29), 0.5, true, 3]])
  assert.equal(r.perWeekDone, 3)
  assert.deepEqual(r.reference, { end: day(14), mean: 5 })
  assert.equal(r.way, 'lower')
  // Without a series before it: no landmark, the pain alone.
  const alone = homeReading({ allEntries: entries, past: undefined, series: undefined, home, today: day(31) })!
  assert.equal(alone.reference, null)
  assert.equal(alone.way, null)
  assert.equal(alone.pain, 3)
  // Not yet started, or stopped: nothing.
  assert.equal(homeReading({ allEntries: entries, past: undefined, series, home: { ...home, start: day(40) }, today: day(31) }), null)
  assert.equal(homeReading({ allEntries: entries, past: undefined, series, home: { ...home, stopped: day(30) }, today: day(31) }), null)
  // The first days: one week under way, no average yet.
  const first = homeReading({ allEntries: entries, past: undefined, series, home, today: day(17) })!
  assert.equal(first.perWeekDone, null)
  assert.equal(first.weeks[0]!.current, true)
})

test('the doctor report reads the home programme week by week only when the patient kept it for the doctor', () => {
  const entries: DailyEntry[] = []
  for (let n = 0; n <= 14; n++) entries.push(entry(n, 5, n % 7 === 0 ? session : {}))
  for (let n = 15; n <= 31; n++) entries.push(entry(n, 3, [15, 17, 19, 22, 24, 26].includes(n) ? done : {}))
  const logged = entries as LoggedEntry[]
  const home = { exercises: ['Gainage'], perWeek: 3, start: day(15) }
  const base = { entries: logged, allEntries: entries, past: undefined, series: { total: 3, start: day(0) }, from: day(20), to: day(31) }
  assert.equal(physioReport({ ...base, home })?.home, undefined)
  const r = physioReport({ ...base, home: { ...home, kept: true } })?.home
  assert.equal(r?.way, 'lower')
  assert.equal(r?.weeks.length, 3)
  // A programme that ended before the period says nothing; one stopped in the period is read up to its last day.
  assert.equal(physioReport({ ...base, from: day(40), to: day(50), home: { ...home, kept: true, stopped: day(30) } })?.home, undefined)
  assert.equal(physioReport({ ...base, home: { ...home, kept: true, stopped: day(29) } })?.home?.weeks.at(-1)?.start, day(22))
  // Kept for the doctor survives a backup.
  assert.deepEqual(cleanHome({ ...home, kept: true }), { ...home, kept: true })
})

test('the A4 sheet for the physio carries the home programme week by week while it runs, kept for the doctor or not', () => {
  const entries: DailyEntry[] = []
  for (let n = 0; n <= 14; n++) entries.push(entry(n, 5, n % 7 === 0 ? session : {}))
  for (let n = 15; n <= 31; n++) entries.push(entry(n, 3, [15, 17, 19, 22, 24, 26].includes(n) ? done : {}))
  const base = { allEntries: entries, past: undefined, consultation: undefined, series: { total: 3, start: day(0) }, today: day(31) }
  const home = { exercises: ['Gainage'], perWeek: 3, start: day(15) }
  assert.equal(physioSheet({ ...base, home })?.home?.weeks.length, 3)
  assert.equal(physioSheet({ ...base, home })?.home?.way, 'lower')
  assert.equal(physioSheet(base).home, null)
  assert.equal(physioSheet({ ...base, home: { ...home, stopped: day(30) } }).home, null)
})

test('during the programme at home, a goal is asked on the 14th and 15th evening after its last rating, one an evening', () => {
  const goals = [{ id: 'etage', text: 'Monter un étage' }, { id: 'courses', text: 'Porter mes courses' }]
  const home = { exercises: ['Gainage'], start: day(0) }
  const base = { goals, allEntries: [] as DailyEntry[], home, quiet: false, session: false }
  // Counted from the day before the programme starts: the 14th day after it is day 13.
  assert.equal(homeGoalAsk({ ...base, today: day(12) }), null)
  assert.equal(homeGoalAsk({ ...base, today: day(13) })?.id, 'etage')
  assert.equal(homeGoalAsk({ ...base, today: day(14) })?.id, 'etage')
  assert.equal(homeGoalAsk({ ...base, today: day(15) }), null)
  assert.equal(homeGoalAsk({ ...base, today: day(27) })?.id, 'etage')
  // The first rated on day 13: the second comes the next evening; the first again 14 days later.
  const rated = [{ ...entry(13, 4), physioGoals: { etage: 5 } }]
  assert.equal(homeGoalAsk({ ...base, allEntries: rated, today: day(14) })?.id, 'courses')
  assert.equal(homeGoalAsk({ ...base, allEntries: rated, today: day(27) })?.id, 'courses')
  assert.equal(homeGoalAsk({ ...base, allEntries: rated, today: day(28) })?.id, 'courses')
  // A goal rated today stays shown; a hard day, a session day, « Pas ce soir », a stopped programme: nothing.
  assert.equal(homeGoalAsk({ ...base, today: day(13), todayRatings: { courses: 3 } })?.id, 'courses')
  assert.equal(homeGoalAsk({ ...base, today: day(13), quiet: true }), null)
  assert.equal(homeGoalAsk({ ...base, today: day(13), session: true }), null)
  assert.equal(homeGoalAsk({ ...base, today: day(13), skipped: day(13) }), null)
  assert.equal(homeGoalAsk({ ...base, today: day(14), skipped: day(13) })?.id, 'etage')
  assert.equal(homeGoalAsk({ ...base, today: day(13), home: { ...home, stopped: day(10) } }), null)
  assert.equal(homeGoalAsk({ ...base, today: day(13), goals: [] }), null)
  // The mark under the question: since the programme, else the end of the series, else the last session.
  const series = { total: 3, start: day(-30), goalsEnd: { etage: 4 } }
  const sessionRating = [{ ...entry(-10, 5), physioGoals: { etage: 3, courses: 2 } }]
  assert.equal(lastGoalRating(goals[0]!, sessionRating, day(13), series, day(0)), 4)
  assert.equal(lastGoalRating(goals[1]!, sessionRating, day(13), series, day(0)), 2)
  assert.equal(lastGoalRating(goals[0]!, [...sessionRating, ...rated], day(20), series, day(0)), 5)
})

test('the home reading carries the goals rated during the programme, after the series landmark', () => {
  const goals = [{ id: 'etage', text: 'Monter un étage' }, { id: 'courses', text: 'Porter mes courses' }]
  const entries: DailyEntry[] = []
  for (let n = 0; n <= 14; n++) entries.push(entry(n, 5, n % 7 === 0 ? { ...session, physioGoals: { etage: n / 7 + 2 } } : {}))
  for (let n = 15; n <= 31; n++) entries.push(entry(n, 3, n === 28 ? { physioGoals: { etage: 6 } } : {}))
  const r = homeReading({ allEntries: entries, past: undefined, series: { total: 3, start: day(0) }, home: { exercises: ['Gainage'], start: day(15) }, today: day(31), goals })!
  assert.deepEqual(r.goals, [{ goal: goals[0], end: 4, endAt: 'session', points: [{ date: day(28), value: 6 }] }])
  const ended = homeReading({ allEntries: entries, past: undefined, series: { total: 3, start: day(0), goalsEnd: { etage: 5 } }, home: { exercises: ['Gainage'], start: day(15) }, today: day(31), goals })!
  assert.deepEqual(ended.goals[0], { goal: goals[0], end: 5, endAt: 'end', points: [{ date: day(28), value: 6 }] })
  assert.deepEqual(homeReading({ allEntries: entries, past: undefined, series: undefined, home: { exercises: ['Gainage'], start: day(15) }, today: day(31) })!.goals, [])
})

test('« Lesquels ? » after « En partie »: each exercise of the programme left aside on the detailed days, kept by a backup', () => {
  const home = { exercises: ['Gainage', 'Étirements', 'Marche'], start: day(0) }
  const part = (n: number, done: string[] | undefined, extra: Partial<DailyEntry> = {}) => entry(n, 4, { physioExercises: 'part', physioPartDone: done, ...extra })
  const entries = [part(1, ['Étirements', 'Marche']), part(2, ['Étirements']), part(3, undefined), part(4, ['Marche'], { physioGentle: true }), part(-2, ['Marche']), entry(5, 4, { physioExercises: 'done' })]
  assert.deepEqual(partSkipped(entries, home, day(10)), { days: 2, skipped: [{ text: 'Gainage', n: 2 }, { text: 'Marche', n: 1 }] })
  // One exercise only, or no detailed day: nothing to say.
  assert.equal(partSkipped(entries, { ...home, exercises: ['Gainage'] }, day(10)), null)
  assert.equal(partSkipped([part(3, undefined)], home, day(10)), null)
  // From a backup: on a day in part only, not the gentle version; trimmed, no repeats, at most three.
  assert.deepEqual(cleanPartDone([' Gainage ', 'Gainage', 3, '', 'a', 'b', 'c']), ['Gainage', 'a', 'b'])
  assert.equal(cleanPartDone('Gainage'), undefined)
  const out = sanitizeBackup({ entries: [{ date: day(1), painLevel: 4, physioExercises: 'part', physioPartDone: ['Gainage'] }, { date: day(2), painLevel: 4, physioExercises: 'done', physioPartDone: ['Gainage'] }, { date: day(3), painLevel: 4, physioExercises: 'part', physioGentle: true, physioPartDone: ['Gainage'] }], settings: {} } as never)
  assert.deepEqual(out?.entries.map((e) => e.physioPartDone), [['Gainage'], undefined, undefined])
})

test('« Ton programme te sert toujours ? » comes once, six weeks into the programme, for a week at most', () => {
  const home = { exercises: ['Gainage'], perWeek: 3, gentle: 'Respiration, 5 min', start: day(0) }
  assert.equal(homeCheckDue({ home, today: day(41), check: undefined }), false)
  assert.equal(homeCheckDue({ home, today: day(42), check: undefined }), true)
  assert.equal(homeCheckDue({ home, today: day(48), check: undefined }), true)
  assert.equal(homeCheckDue({ home, today: day(49), check: undefined }), false)
  // Answered for this programme, or stopped: no more. A programme started again gets its own check.
  assert.equal(homeCheckDue({ home, today: day(43), check: { start: day(0), answer: 'keep' } }), false)
  assert.equal(homeCheckDue({ home: { ...home, stopped: day(40) }, today: day(43), check: undefined }), false)
  assert.equal(homeCheckDue({ home: { ...home, start: day(60) }, today: day(103), check: { start: day(0), answer: 'keep' } }), true)
  // « Je l'allège »: a step lighter, or the gentle version as the programme.
  assert.deepEqual(lighterOptions(home), { perWeek: 2, gentle: 'Respiration, 5 min' })
  assert.deepEqual(lighterOptions({ ...home, perWeek: 7, gentle: undefined }), { perWeek: 5 })
  assert.deepEqual(lighterOptions({ ...home, perWeek: 1, gentle: undefined }), {})
  assert.deepEqual(lighterHome(home, 'perWeek'), { ...home, perWeek: 2 })
  assert.deepEqual(lighterHome(home, 'gentle'), { exercises: ['Respiration, 5 min'], perWeek: 3, start: day(0) })
  // Kept by a backup when well formed.
  const out = sanitizeBackup({ entries: [], settings: { physioHomeCheck: { start: day(0), answer: 'lighter' } } } as never)
  assert.deepEqual(out?.settings?.physioHomeCheck, { start: day(0), answer: 'lighter' })
  assert.equal(sanitizeBackup({ entries: [], settings: { physioHomeCheck: { start: day(0), answer: 'maybe' } } } as never)?.settings?.physioHomeCheck, undefined)
})

test('the short card of an ended series: what is left to note, and the physio as last named', () => {
  assert.deepEqual(resultLeft({}, [{ end: undefined }, { end: 6 }, {}]), { goals: 2, question: true })
  assert.deepEqual(resultLeft({ question: 'Je continue seul ?' }, [{ end: 4 }]), { goals: 0, question: false })
  assert.deepEqual(resultLeft({}, []), { goals: 0, question: true })
  const past = [
    { date: '2026-11-03', kind: 'kine', doctor: 'Mme Durand', questions: [] },
    { date: '2026-11-20', kind: 'kine', doctor: '  M. Leroy ', questions: [] },
    { date: '2026-11-25', kind: 'gp', doctor: 'Dr Martin', questions: [] },
  ] as PastConsultation[]
  assert.equal(physioTherapist(past, undefined), 'M. Leroy')
  assert.equal(physioTherapist([], { kind: 'kine', doctor: 'Mme Durand' }), 'Mme Durand')
  assert.equal(physioTherapist([], { kind: 'gp', doctor: 'Dr Martin' }), undefined)
  assert.equal(physioTherapist(undefined, { kind: 'kine', doctor: '  ' }), undefined)
})
