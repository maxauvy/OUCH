// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIRST_WEEK_DAYS, FIRST_WEEK_KEY, firstWeek } from '../src/lib/firstWeek.ts'
import { CURVE_FROM_DAYS, NEW_JOURNAL_DAYS } from '../src/lib/firstSteps.ts'
import { markDone, postpone, todayMessages, type TodayMessagesInput } from '../src/lib/todayMessages.ts'
import { shiftISO } from '../src/lib/dates.ts'

const TODAY = '2026-12-04'
/** Days noted, one a day ending today, newest first like the journal gives them. */
const noted = (pains: number[], endDaysAgo = 0) =>
  pains.map((painLevel, i) => ({ date: shiftISO(TODAY, -(endDaysAgo + pains.length - 1 - i)), painLevel })).reverse()

test('no week before seven days noted, nor once the patterns are there', () => {
  assert.equal(firstWeek(noted([4, 4, 4, 4, 4, 4]), TODAY), null)
  assert.ok(firstWeek(noted(Array(FIRST_WEEK_DAYS).fill(4)), TODAY))
  assert.ok(firstWeek(noted(Array(CURVE_FROM_DAYS - 1).fill(4)), TODAY))
  assert.equal(firstWeek(noted(Array(CURVE_FROM_DAYS).fill(4)), TODAY), null)
})

test('no week for a journal that is not new', () => {
  assert.equal(firstWeek(noted(Array(7).fill(4), NEW_JOURNAL_DAYS), TODAY), null)
})

test('the week is the first seven days noted, oldest first, gaps allowed', () => {
  const entries = [
    { date: '2026-11-20', painLevel: 5 },
    { date: '2026-11-22', painLevel: 3 },
    ...noted([4, 6, 5, 4, 2, 7]),
  ]
  const week = firstWeek(entries, TODAY)!
  assert.deepEqual(
    week.days.map((d) => d.date),
    ['2026-11-20', '2026-11-22', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'],
  )
  assert.equal(week.min, 2)
  assert.equal(week.max, 6)
  assert.equal(week.softest, '2026-12-03')
})

test('the spread, the softest day and the sky most seen', () => {
  // S5 D4 L3 M4 M6 J5 V4: cloudy most days, a few clouds on the third, rain on the fifth.
  const week = firstWeek(noted([5, 4, 3, 4, 6, 5, 4]), TODAY)!
  assert.equal(week.min, 3)
  assert.equal(week.max, 6)
  assert.equal(week.softest, shiftISO(TODAY, -4))
  assert.equal(week.mostly, 3)
  assert.equal(week.clearest, shiftISO(TODAY, -4))
  assert.deepEqual(week.days.map((d) => d.level), [3, 3, 2, 3, 4, 3, 3])
})

test('a week that does not move names no day', () => {
  const week = firstWeek(noted([4, 4, 5, 4, 5, 4, 4]), TODAY)!
  assert.equal(week.softest, '2026-11-28')
  assert.equal(week.clearest, undefined)
  const flat = firstWeek(noted(Array(7).fill(4)), TODAY)!
  assert.equal(flat.softest, undefined)
  assert.equal(flat.min, flat.max)
})

test('two skies seen as often: the lighter one is said', () => {
  const week = firstWeek(noted([2, 2, 2, 5, 5, 5, 7]), TODAY)!
  assert.equal(week.mostly, 2)
})

const base: TodayMessagesInput = {
  today: TODAY,
  quiet: false,
  later: undefined,
  allow: { leads: true, weekly: true, trials: true, calm: true, month: true },
  leads: [],
  leadChoices: undefined,
  tried: [],
  weekly: null,
  invite: false,
  calm: null,
  month: null,
  trial: undefined,
}

test('the week is told once in « Pour toi », and can be set aside', () => {
  const week = firstWeek(noted([5, 4, 3, 4, 6, 5, 4]), TODAY)!
  const kinds = (input: TodayMessagesInput) => todayMessages(input).items.map((m) => m.kind)
  assert.deepEqual(kinds({ ...base, firstWeek: week }), ['firstWeek'])
  // It does not wait for the steps.
  assert.deepEqual(kinds({ ...base, firstWeek: week, firstSteps: ['soulager'] }), ['firstStep', 'firstWeek'])
  assert.deepEqual(kinds({ ...base, firstWeek: week, later: markDone(undefined, FIRST_WEEK_KEY) }), [])
  assert.deepEqual(kinds({ ...base, firstWeek: week, later: postpone(undefined, FIRST_WEEK_KEY, TODAY) }), [])
  // Nothing on a quiet day.
  assert.deepEqual(kinds({ ...base, firstWeek: week, quiet: true }), [])
})
