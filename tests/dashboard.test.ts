// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyEntry, LoggedEntry, Medication } from '../src/db/types.ts'
import { shiftISO } from '../src/lib/dates.ts'
import { cells, dashboardView, findings, MAX_CELLS, measuresNoted } from '../src/lib/dashboard.ts'

const TODAY = '2026-12-10'
const day = (n: number) => shiftISO(TODAY, -n)
const entry = (n: number, pain: number, extra: Partial<DailyEntry> = {}): LoggedEntry => ({ date: day(n), painLevel: pain, createdAt: 0, updatedAt: 0, ...extra })

test('a strip ends today, one cell a day up to 45 days, else days averaged, an empty cell for a day without entry', () => {
  const entries = [entry(0, 4), entry(1, 6), entry(3, 2)]
  const byDate = new Map(entries.map((e) => [e.date, e]))
  const week = cells(byDate, day(6), 7, (e) => e.painLevel)
  assert.equal(week.length, 7)
  assert.deepEqual(week.at(-1), { from: TODAY, to: TODAY, value: 4 })
  assert.equal(week[4]!.value, undefined)
  const ninety = cells(byDate, day(89), 90, (e) => e.painLevel)
  assert.equal(ninety.length, MAX_CELLS)
  assert.deepEqual(ninety.at(-1), { from: day(1), to: TODAY, value: 5 })
})

test('the pain of the period, the period before as long, and « ton habitude » from the 90 days before, outside the flares', () => {
  const now = Array.from({ length: 7 }, (_, i) => entry(i, 3))
  const before = Array.from({ length: 7 }, (_, i) => entry(i + 7, 5))
  const v = dashboardView({ entries: [...now, ...before], today: TODAY, days: 7 })
  assert.equal(v.pain?.before, 5)
  // 7 days before: too few for an habit.
  assert.equal(v.pain?.usual, null)
  // 20 usual days at 2, 3, 4, 5 and a flare at 9 that is left out.
  const usualDays = Array.from({ length: 20 }, (_, i) => entry(i + 7, 2 + (i % 4)))
  const flare = Array.from({ length: 5 }, (_, i) => entry(i + 30, 9))
  const episodes = [{ start: day(34), end: day(30), days: 5, peak: 9, baseline: 3 }] as never
  const u = dashboardView({ entries: [...now, ...usualDays, ...flare], today: TODAY, days: 7, episodes }).pain?.usual
  assert.deepEqual(u, { low: 2.75, high: 4.25, median: 3.5 })
  // « Tout » has no before, so no habit and no period before.
  const all = dashboardView({ entries: [...now, ...before], today: TODAY, days: null })
  assert.equal(all.days, 14)
  assert.equal(all.pain?.before, null)
  assert.equal(all.pain?.usual, null)
})

test('a measure has its tile from three noted days', () => {
  const entries = [entry(0, 4, { sleepHours: 6, moodLevel: 5 }), entry(1, 4, { sleepHours: 7 }), entry(2, 4, { sleepHours: 5, moodLevel: 6 })]
  const v = dashboardView({ entries, today: TODAY, days: 7 })
  assert.equal(v.measures.sleep?.mean, 6)
  assert.equal(v.measures.mood, undefined)
  assert.equal(v.measures.stress, undefined)
  assert.equal(dashboardView({ entries: [], today: TODAY, days: 7 }).pain, null)
})

test('treatments: every-day ones taken out of noted, as-needed ones as days with an intake; flares inside the period', () => {
  const med = (id: string, regimen: Medication['regimen']): Medication => ({ id, name: id, regimen, periods: [{ start: day(60) }] }) as unknown as Medication
  const entries = Array.from({ length: 7 }, (_, i) =>
    entry(i, 5, { intakes: [{ medicationId: 'a', ...(i === 2 ? { doses: 0 } : {}) }, ...(i < 3 ? [{ medicationId: 'b', doses: 1 }] : [])] } as Partial<DailyEntry>),
  )
  const v = dashboardView({ entries, today: TODAY, days: 7, medications: [med('a', 'scheduled'), med('b', 'asNeeded')], medsTracked: true })
  assert.deepEqual(v.meds, { taken: 6, noted: 7, names: ['a'], asNeededDays: 3, asNeeded: [{ name: 'b', days: 3, noted: 7 }], missed: [{ name: 'a', n: 1 }] })
  assert.equal(dashboardView({ entries, today: TODAY, days: 7, medications: [med('a', 'scheduled')] }).meds, null)

  const episodes = [{ start: day(20), end: day(5), days: 16, peak: 8, baseline: 3 }] as never
  const f = dashboardView({ entries, today: TODAY, days: 7, episodes }).flares
  assert.deepEqual({ ...f, cells: undefined }, { count: 1, days: 2, ongoing: false, spans: [{ start: day(6), end: day(5) }], cells: undefined })
  assert.deepEqual(f?.cells, [true, true, false, false, false, false, false])
})

test('what stands out: the pain out of its habit first, then a lead, the other measures the furthest first, as-needed and missed doses; three at most', () => {
  // 30 usual days: pain 3 to 4, sleep 7 h, mood 6, stress 3; then 7 days: pain 6, sleep 5 h, mood 5.5, stress 3.
  const usual = Array.from({ length: 30 }, (_, i) => entry(i + 7, 3 + (i % 2), { sleepHours: 7 + (i % 2) * 0.5, moodLevel: 6 + (i % 2), stressLevel: 3 + (i % 2) }))
  const now = Array.from({ length: 7 }, (_, i) => entry(i, 6, { sleepHours: 5, moodLevel: 5.5, stressLevel: 3.5 }))
  const v = dashboardView({ entries: [...usual, ...now], today: TODAY, days: 7 })
  const f = findings(v, ['a lead'])
  assert.deepEqual(f.map((x) => (x.kind === 'outside' ? `${x.measure} ${x.way}` : x.kind)), ['pain up', 'lead', 'sleep down'])
  // Without a lead: the other measures, the furthest out first (sleep 4 widths away, mood 1).
  assert.deepEqual(findings(v, []).map((x) => (x.kind === 'outside' ? `${x.measure} ${x.way}` : x.kind)), ['pain up', 'sleep down', 'mood down'])
  // Stress at 3.5 sits inside its habit (3 to 4): never said.
  assert.ok(!findings(v, []).some((x) => x.kind === 'outside' && x.measure === 'stress'))
  // Nothing out of the habit, no lead, no treatment: nothing to say.
  const calm = Array.from({ length: 7 }, (_, i) => entry(i, 3.5, { sleepHours: 7.25 }))
  assert.deepEqual(findings(dashboardView({ entries: [...usual, ...calm], today: TODAY, days: 7 }), []), [])
})

test('a measure only just out of its habit, once rounded as the card shows it, is not said', () => {
  // A habit of mood from 5 to 7, and a period whose mean is 4.96: the card would read « 5,0 sur 10 (habitude 5 à 7) ».
  const usual = Array.from({ length: 30 }, (_, i) => entry(i + 30, 4, { moodLevel: [5, 5, 6, 7, 7][i % 5] }))
  const close = Array.from({ length: 25 }, (_, i) => entry(i, 4, { moodLevel: i === 0 ? 4 : 5 }))
  const v = dashboardView({ entries: [...usual, ...close], today: TODAY, days: 25 })
  assert.equal(v.measures.mood?.usual?.low, 5)
  assert.ok(v.measures.mood!.mean < 5 && v.measures.mood!.mean > 4.95)
  assert.ok(!findings(v, []).some((x) => x.kind === 'outside' && x.measure === 'mood'))
  // Clearly below (4.5): said.
  const low = Array.from({ length: 10 }, (_, i) => entry(i, 4, { moodLevel: i % 2 ? 4 : 5 }))
  assert.ok(findings(dashboardView({ entries: [...usual, ...low], today: TODAY, days: 10 }), []).some((x) => x.kind === 'outside' && x.measure === 'mood'))
})

test('a treatment taken as needed on a third of the days noted or more, from 7 days; doses marked missed from 3', () => {
  const med = (id: string, regimen: Medication['regimen']): Medication => ({ id, name: id, regimen, periods: [{ start: day(60) }] }) as unknown as Medication
  const entries = Array.from({ length: 14 }, (_, i) =>
    entry(i, 5, { intakes: [{ medicationId: 'a', ...(i < 3 ? { doses: 0 } : {}) }, ...(i < 8 ? [{ medicationId: 'para', doses: 2 }] : []), ...(i < 4 ? [{ medicationId: 'ibu', doses: 1 }] : [])] } as Partial<DailyEntry>),
  )
  const v = dashboardView({ entries, today: TODAY, days: 14, medications: [med('a', 'scheduled'), med('para', 'asNeeded'), med('ibu', 'asNeeded')], medsTracked: true })
  assert.deepEqual(findings(v, []), [
    { kind: 'asNeeded', name: 'para', days: 8, noted: 14 },
    { kind: 'missed', name: 'a', n: 3 },
  ])
})

test('« Mes mesures » has something to draw once the sleep, the mood or the stress is noted on three days', () => {
  assert.equal(measuresNoted([entry(0, 4), entry(1, 5), entry(2, 3)]), false)
  assert.equal(measuresNoted([entry(0, 4, { moodLevel: 6 }), entry(1, 5, { moodLevel: 5 })]), false)
  assert.equal(measuresNoted([entry(0, 4, { sleepHours: 7 }), entry(1, 5, { sleepHours: 6 }), entry(5, 3, { sleepHours: 8 })]), true)
})
