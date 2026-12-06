// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CURVE_FROM_DAYS, dueFirstSteps, firstStepKey, firstStepNumber, NEW_JOURNAL_DAYS, newJournal, SOULAGER_FROM_DAYS } from '../src/lib/firstSteps.ts'
import { markDone, postpone, todayMessages, type TodayMessagesInput } from '../src/lib/todayMessages.ts'
import { shiftISO } from '../src/lib/dates.ts'

const TODAY = '2026-12-04'
const started = (daysAgo: number) => shiftISO(TODAY, -daysAgo)

test('a journal is new while its first day noted is recent', () => {
  assert.equal(newJournal(undefined, TODAY), false)
  assert.equal(newJournal(TODAY, TODAY), true)
  assert.equal(newJournal(started(NEW_JOURNAL_DAYS), TODAY), true)
  assert.equal(newJournal(started(NEW_JOURNAL_DAYS + 1), TODAY), false)
})

test('Soulager from 3 days noted, the curve from 14, in that order', () => {
  const due = (loggedDays: number) => dueFirstSteps({ loggedDays, firstDay: started(loggedDays), today: TODAY })
  assert.deepEqual(due(SOULAGER_FROM_DAYS - 1), [])
  assert.deepEqual(due(SOULAGER_FROM_DAYS), ['soulager'])
  assert.deepEqual(due(CURVE_FROM_DAYS), ['soulager', 'curve'])
})

test('a journal kept for months has no first steps', () => {
  assert.deepEqual(dueFirstSteps({ loggedDays: 200, firstDay: started(300), today: TODAY }), [])
})

test('the steps are numbered 1 to 3', () => {
  assert.deepEqual([firstStepNumber('reminder'), firstStepNumber('soulager'), firstStepNumber('curve')], [1, 2, 3])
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
const keys = (r: { items: { key: string }[] }) => r.items.map((i) => i.key)

test('the reminder offer is the first step of a new journal, and only of one', () => {
  const r = todayMessages({ ...base, reminder: true, newJournal: true })
  assert.deepEqual(r.items, [{ kind: 'reminder', key: 'reminder', firstStep: true }])
  assert.deepEqual(todayMessages({ ...base, reminder: true }).items, [{ kind: 'reminder', key: 'reminder' }])
})

test('one step at a time: Soulager waits while the reminder is in the list', () => {
  const input = { ...base, reminder: true, newJournal: true, firstSteps: ['soulager' as const] }
  assert.deepEqual(keys(todayMessages(input)), ['reminder'])
  const later = postpone(undefined, 'reminder', TODAY)
  assert.deepEqual(keys(todayMessages({ ...input, later })), [firstStepKey('soulager')])
  assert.deepEqual(keys(todayMessages({ ...input, reminder: false })), [firstStepKey('soulager')])
})

test('the curve comes once Soulager is answered, and nothing after it', () => {
  const input = { ...base, newJournal: true, firstSteps: ['soulager' as const, 'curve' as const] }
  assert.deepEqual(keys(todayMessages(input)), [firstStepKey('soulager')])
  const soulagerDone = markDone(undefined, firstStepKey('soulager'))
  assert.deepEqual(keys(todayMessages({ ...input, later: soulagerDone })), [firstStepKey('curve')])
  assert.deepEqual(keys(todayMessages({ ...input, later: markDone(soulagerDone, firstStepKey('curve')) })), [])
})

test('a first step comes before the other suggestions, after yesterday to write, and is counted', () => {
  const r = todayMessages({ ...base, yesterday: started(1), weekly: { kind: 'sleep' }, firstSteps: ['soulager'] })
  assert.deepEqual(keys(r), [`yesterday:${started(1)}`, firstStepKey('soulager'), `weekly:${TODAY}`])
  assert.equal(r.count, 3)
})

test('a hard day brings no first step', () => {
  assert.deepEqual(todayMessages({ ...base, quiet: true, reminder: true, newJournal: true, firstSteps: ['soulager'] }), { items: [], count: 0, quiet: true })
})
