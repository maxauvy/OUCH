// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { weatherImageFacts } from '../src/lib/weatherImageFacts.ts'
import { parseWeatherImageMeta } from '../src/lib/weatherImageMeta.ts'
import { shiftISO } from '../src/lib/dates.ts'
import type { LoggedEntry } from '../src/db/types.ts'

const DAY = '2026-12-01'
const entry = (back: number, painLevel: number, more: Partial<LoggedEntry> = {}) => ({ date: shiftISO(DAY, -back), painLevel, ...more }) as LoggedEntry
// Two weeks: the last 7 days harder than the 7 before, and today above the 6 days before.
const history = [...Array.from({ length: 7 }, (_, i) => entry(i + 7, 2)), ...Array.from({ length: 6 }, (_, i) => entry(i + 1, 5))]
const today = entry(0, 8, { fatigueLevel: 7, stressLevel: 3, brainFog: 1, moodLevel: 4 })

test('the facts are those the image shows, in its order, and Duo reads them back as they are', () => {
  const facts = weatherImageFacts(today, [...history, today], { flare: { kind: 'harder', start: '2026-11-28', day: 4 }, week: true, madeAt: 1_764_590_000_000 })
  assert.deepEqual(facts, {
    madeAt: 1_764_590_000_000,
    date: DAY,
    level: 5,
    pain: 8,
    trend: 'higher',
    // The first three noted, as on the image: fatigue, mood, brain fog (stress, fourth, is not on it).
    gauges: [
      { kind: 'fatigue', value: 7 },
      { kind: 'mood', value: 4 },
      { kind: 'brainFog', value: 1 },
    ],
    week: 'higher',
    flare: { kind: 'harder', start: '2026-11-28', day: 4 },
  })
  assert.deepEqual(parseWeatherImageMeta(JSON.parse(JSON.stringify(facts))), facts)
})

test('the light look has no week on its image, so no week in the facts; nothing is said that the image does not', () => {
  const facts = weatherImageFacts(entry(0, 1), [entry(0, 1)], { flare: null, week: false, madeAt: 1 })
  assert.deepEqual(facts, { madeAt: 1, date: DAY, level: 1, pain: 1 })
})

test('a flare that eased off says since when, as the image', () => {
  const facts = weatherImageFacts(today, [today], { flare: { kind: 'easing', start: '2026-11-20', end: '2026-11-26', since: '2026-11-27' }, week: true, madeAt: 1 })
  assert.deepEqual(facts.flare, { kind: 'easing', since: '2026-11-27' })
})
