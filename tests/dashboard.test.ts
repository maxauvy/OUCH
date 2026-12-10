// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyEntry, LoggedEntry, Medication } from '../src/db/types.ts'
import { shiftISO } from '../src/lib/dates.ts'
import { cells, dashboardView, MAX_CELLS } from '../src/lib/dashboard.ts'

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

test('the pain of the period against the period before, as long: lower, about the same, higher', () => {
  const now = Array.from({ length: 7 }, (_, i) => entry(i, 3))
  const before = (p: number) => Array.from({ length: 7 }, (_, i) => entry(i + 7, p))
  assert.equal(dashboardView({ entries: [...now, ...before(5)], today: TODAY, days: 7 }).pain?.trend, 'lower')
  assert.equal(dashboardView({ entries: [...now, ...before(3.4)], today: TODAY, days: 7 }).pain?.trend, 'same')
  assert.equal(dashboardView({ entries: [...now, ...before(2)], today: TODAY, days: 7 }).pain?.trend, 'higher')
  // Nothing before: no trend; « Tout » has no period before.
  assert.equal(dashboardView({ entries: now, today: TODAY, days: 7 }).pain?.trend, null)
  const all = dashboardView({ entries: [...now, ...before(5)], today: TODAY, days: null })
  assert.equal(all.days, 14)
  assert.equal(all.pain?.trend, null)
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
  assert.deepEqual(v.meds, { taken: 6, noted: 7, names: ['a'], asNeededDays: 3 })
  assert.equal(dashboardView({ entries, today: TODAY, days: 7, medications: [med('a', 'scheduled')] }).meds, null)

  const episodes = [{ start: day(20), end: day(5), days: 16, peak: 8, baseline: 3 }] as never
  assert.deepEqual(dashboardView({ entries, today: TODAY, days: 7, episodes }).flares, { count: 1, days: 2, ongoing: false })
})
