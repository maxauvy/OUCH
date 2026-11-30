// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { LoggedEntry } from '../src/db/types.ts'
import { sharedFlare, sharedFlareBands, sharedFlareKey } from '../src/lib/sharedFlare.ts'
import { shiftISO } from '../src/lib/dates.ts'

const day = (n: number) => shiftISO('2026-09-01', n)
const entry = (date: string, painLevel: number): LoggedEntry => ({ date, painLevel, createdAt: 0, updatedAt: 0 })

/** Usual pain (3) on days 0–13, then `values` from day 14 (null = not logged). */
function series(values: (number | null)[]): LoggedEntry[] {
  const out = Array.from({ length: 14 }, (_, i) => entry(day(i), 3))
  values.forEach((v, i) => v !== null && out.push(entry(day(14 + i), v)))
  return out
}

test('nothing before a flare is one: two hard days are not enough', () => {
  assert.equal(sharedFlare(series([7, 8]), day(16)), null)
  assert.equal(sharedFlare(series([]), day(14)), null)
})

test('from the day after the third hard day: since when, and which day it is', () => {
  assert.deepEqual(sharedFlare(series([7, 8, 7]), day(17)), { kind: 'harder', start: day(14), day: 4 })
  assert.deepEqual(sharedFlare(series([7, 8, 7, 8]), day(18)), { kind: 'harder', start: day(14), day: 5 })
})

test('the day itself does not count: logging it neither adds nor removes the line', () => {
  const entries = series([7, 8, 7])
  assert.deepEqual(sharedFlare([...entries, entry(day(17), 2)], day(17)), sharedFlare(entries, day(17)))
})

test('« Ça s’apaise » once, on the day after the first calm day', () => {
  const entries = series([7, 8, 7, 8, 3])
  assert.deepEqual(sharedFlare(entries, day(19)), { kind: 'easing', start: day(14), end: day(17), since: day(18) })
  // The next day, with day 19 noted, the flare is named by its days.
  assert.deepEqual(sharedFlare([...entries, entry(day(19), 3)], day(20)), { kind: 'past', start: day(14), end: day(17) })
})

test('a skipped day keeps « Ça s’apaise » for the next one noted, within a few days', () => {
  const entries = series([7, 8, 7, 8, 3])
  assert.equal(sharedFlare(entries, day(21))?.kind, 'easing')
  assert.equal(sharedFlare(entries, day(22))?.kind, 'past')
})

test('a day neither hard nor calm keeps the flare under way', () => {
  assert.equal(sharedFlare(series([7, 8, 7, 5]), day(18))?.kind, 'harder')
})

test('a flare whose end is unknown (days not noted): no « Ça s’apaise », but its days stay named', () => {
  assert.deepEqual(sharedFlare(series([7, 8, 7, null, null, null, null, 3]), day(23)), { kind: 'past', start: day(14), end: day(16) })
})

test('a past flare is named while one of its days is on the 14-day curve, then no more', () => {
  const calm = Array.from({ length: 16 }, () => 3)
  const entries = series([7, 8, 7, 8, ...calm])
  // Last flare day: day 17. The curve of day 30 starts on day 17; that of day 31 on day 18.
  assert.deepEqual(sharedFlare(entries, day(30)), { kind: 'past', start: day(14), end: day(17) })
  assert.equal(sharedFlare(entries, day(31)), null)
})

test('the bands: every flare on the curve, the one under way up to the image’s day', () => {
  const entries = series([7, 8, 7, 8, 3, 3, 3, 8, 8, 8])
  assert.deepEqual(sharedFlareBands(entries, day(25)), [
    { from: day(14), to: day(17) },
    { from: day(21), to: day(25) },
  ])
  assert.deepEqual(sharedFlareBands(entries, ''), [])
})

test('the key changes with the day of the flare and the sentence, not otherwise', () => {
  const a = sharedFlare(series([7, 8, 7]), day(17))
  const b = sharedFlare(series([7, 8, 7, 8]), day(18))
  assert.notEqual(sharedFlareKey(a, undefined), sharedFlareKey(b, undefined))
  assert.notEqual(sharedFlareKey(a, 'Un message suffit.'), sharedFlareKey(a, undefined))
  assert.equal(sharedFlareKey(null, 'Un message suffit.'), '')
  // From « Ça s’apaise » to the flare named by its days: a new image.
  assert.notEqual(sharedFlareKey({ kind: 'easing', start: day(14), end: day(17), since: day(18) }, undefined), sharedFlareKey({ kind: 'past', start: day(14), end: day(17) }, undefined))
})

test('no day yet (nothing noted today): nothing to say, and nothing thrown', () => {
  // The sender asks before today is noted, with an empty day: shiftISO('') used to throw « Invalid Date » and the app fell on the crash screen.
  assert.equal(sharedFlare(series([7, 8, 7]), ''), null)
  assert.equal(sharedFlare([], ''), null)
})
