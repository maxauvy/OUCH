// Run with `npm test` (plain Node, no test framework: Node strips the types).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyEntry } from '../src/db/types.ts'
import { weatherImageKey } from '../src/lib/weatherImageKey.ts'

const day = { date: '2026-11-30', painLevel: 4, fatigueLevel: 6, moodLevel: 7, updatedAt: 1 } as DailyEntry
const extra = { language: 'fr', look: 'meteo' }

test('what the card does not show leaves the image as it is', () => {
  const key = weatherImageKey(day, extra)
  assert.equal(weatherImageKey({ ...day, positiveActions: ['Repos / sieste'], notes: 'une note', updatedAt: 2 }, extra), key)
})

test('a measure the card shows makes a new image', () => {
  const key = weatherImageKey(day, extra)
  assert.notEqual(weatherImageKey({ ...day, painLevel: 5 }, extra), key)
  assert.notEqual(weatherImageKey({ ...day, stressLevel: 3 }, extra), key)
  assert.notEqual(weatherImageKey({ ...day, brainFog: 2 }, extra), key)
  assert.notEqual(weatherImageKey(day, { ...extra, flare: 'harder:2026-11-25:6:' }), key)
})
