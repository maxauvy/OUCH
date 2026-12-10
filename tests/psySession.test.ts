// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyEntry, LoggedEntry } from '../src/db/types.ts'
import { shiftISO } from '../src/lib/dates.ts'
import { sanitizeBackup } from '../src/lib/backupSanitize.ts'
import { capPast } from '../src/lib/consultation.ts'
import { cleanPsySections, DEFAULT_DAYS, factorCompare, mostNoted, onPainScale, psyWindow, shownFactors } from '../src/lib/psySession.ts'

const TODAY = '2026-12-10'
const day = (n: number) => shiftISO(TODAY, -n)
const entry = (n: number, pain: number, extra: Partial<DailyEntry> = {}): LoggedEntry => ({ date: day(n), painLevel: pain, createdAt: 0, updatedAt: 0, ...extra })

test('the days shown: since the last session within six weeks, that day included, else the last two weeks', () => {
  assert.deepEqual(psyWindow([{ date: day(14), kind: 'psy' }, { date: day(2), kind: 'gp' }], TODAY), { from: day(14), session: day(14) })
  assert.deepEqual(psyWindow([{ date: day(60), kind: 'psy' }], TODAY), { from: day(DEFAULT_DAYS - 1) })
  assert.deepEqual(psyWindow(undefined, TODAY), { from: day(DEFAULT_DAYS - 1) })
})

test('the comparison: thirds of the factor like the leads, the worse side by factor, null under 14 days', () => {
  // Stress 0..8 three times over; pain follows it.
  const entries = Array.from({ length: 27 }, (_, i) => entry(i, 2 + (i % 9) * 0.5, { stressLevel: i % 9, moodLevel: 9 - (i % 9) }))
  const stress = factorCompare(entries, 'stress', TODAY)!
  assert.equal(stress.days, 27)
  assert.ok(stress.worse.mean > stress.better.mean)
  assert.equal(stress.clear, true)
  // Low mood is the worse side: the same days here.
  const mood = factorCompare(entries, 'mood', TODAY)!
  assert.ok(Math.abs(mood.worse.mean - stress.worse.mean) < 1e-9)
  assert.equal(factorCompare(entries.slice(0, 13), 'stress', TODAY), null)
  // Older than eight weeks: not counted.
  assert.equal(factorCompare(entries.map((e) => ({ ...e, date: shiftISO(e.date, -60) })), 'stress', TODAY), null)
})

test('no clear difference under a point', () => {
  const entries = Array.from({ length: 20 }, (_, i) => entry(i, 5 + (i % 2) * 0.5, { sleepHours: 5 + (i % 4) }))
  assert.equal(factorCompare(entries, 'sleep', TODAY)?.clear, false)
})

test('factors shown from three noted days; sleep on the pain scale from 0 to 12 h', () => {
  const entries = [entry(0, 3, { moodLevel: 4, sleepHours: 7 }), entry(1, 3, { moodLevel: 5 }), entry(2, 3, { moodLevel: 5, sleepHours: 6 })]
  assert.deepEqual(shownFactors(entries, day(13), TODAY), ['mood'])
  assert.equal(onPainScale('sleep', 6), 5)
  assert.equal(onPainScale('sleep', 14), 10)
  assert.equal(onPainScale('stress', 7), 7)
})

test('most noted: counted once a day, as first written, most frequent first', () => {
  const entries = [entry(2, 5, { painWords: ['Brûlure', 'étau'] }), entry(1, 5, { painWords: ['brûlure', 'brûlure '] }), entry(0, 5, { painWords: ['étau', 'Brûlure'] }), entry(30, 5, { painWords: ['vieux'] })]
  assert.deepEqual(mostNoted(entries, day(13), TODAY, (e) => e.painWords), [{ text: 'Brûlure', n: 3 }, { text: 'étau', n: 2 }])
})

test('a psychologist appointment is kept with its own cap; the sections ticked come back from a backup', () => {
  const past = Array.from({ length: 9 }, (_, i) => ({ date: day(i * 14 + 1), kind: 'psy' as const }))
  assert.equal(capPast(past).length, 6)
  assert.deepEqual(cleanPsySections(['words', 'days', 'nope']), ['days', 'words'])
  assert.deepEqual(cleanPsySections([]), [])
  assert.equal(cleanPsySections('days'), undefined)
  const r = sanitizeBackup({ version: 1, entries: [], settings: { psySections: ['compare'], consultation: { date: day(-3), questions: [], kind: 'psy' } } })
  assert.deepEqual(r?.settings?.psySections, ['compare'])
  assert.equal(r?.settings?.consultation?.kind, 'psy')
})
