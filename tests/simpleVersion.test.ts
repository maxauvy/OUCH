// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Medication } from '../src/db/types.ts'
import { sanitizeEntry } from '../src/lib/backupSanitize.ts'
import { levelForPainValue } from '../src/lib/painWeather.ts'
import { painStats } from '../src/lib/report.ts'
import {
  PAIN_FACES,
  SLEEP_FACES,
  answerIntake,
  dailyMedications,
  faceForPain,
  faceForSleep,
  painForFace,
  simpleDayCount,
  sleepForFace,
  type PainFace,
  type SleepFace,
} from '../src/lib/simpleVersion.ts'

const med = (id: string, regimen: Medication['regimen'], periods: Medication['periods']): Medication => ({
  id,
  name: id,
  regimen,
  periods,
  createdAt: 0,
  updatedAt: 0,
})

test('each pain face falls in its own weather, from the sunniest to the stormiest', () => {
  assert.deepEqual(
    PAIN_FACES.map((v) => levelForPainValue(v)),
    [1, 2, 3, 4, 5],
  )
})

test('the pain faces fall in the report bands as said: two mild, one moderate, two severe', () => {
  const entries = PAIN_FACES.map((painLevel, i) => ({ date: `2026-12-0${i + 1}`, createdAt: 0, updatedAt: 0, painLevel }))
  const stats = painStats(entries)!
  assert.equal(stats.mild, 2 / 5)
  assert.equal(stats.moderate, 1 / 5)
  assert.equal(stats.severe, 2 / 5)
})

test('a face gives its value, and the value gives the face back', () => {
  for (const face of [0, 1, 2, 3, 4] as PainFace[]) assert.equal(faceForPain(painForFace(face)), face)
  for (const face of [0, 1, 2] as SleepFace[]) assert.equal(faceForSleep(sleepForFace(face)), face)
})

test('a day noted on the full form opens on the face of its weather', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(faceForPain),
    [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4],
  )
})

test('a sleep quality noted on the full form opens on the nearest face', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(faceForSleep),
    [2, 2, 2, 2, 1, 1, 1, 0, 0, 0, 0],
  )
  assert.deepEqual([...SLEEP_FACES], [8, 5, 2])
})

test('only the medications taken every day, with a course under way that day, are asked', () => {
  const meds = [
    med('daily', 'scheduled', [{ start: '2026-12-01' }]),
    med('whenNeeded', 'asNeeded', [{ start: '2026-12-01' }]),
    med('unsaid', 'unspecified', [{ start: '2026-12-01' }]),
    med('stopped', 'scheduled', [{ start: '2026-11-01', end: '2026-11-30' }]),
    med('later', 'scheduled', [{ start: '2026-12-20' }]),
  ]
  assert.deepEqual(
    dailyMedications(meds, '2026-12-13').map((m) => m.id),
    ['daily'],
  )
})

test('« Oui » is the prescribed doses, « Non » a missed dose, and the other medications stay as they were', () => {
  const daily = med('daily', 'scheduled', [{ start: '2026-12-01', perDay: 2 }])
  const other = { medicationId: 'other', doses: 1 }
  assert.deepEqual(answerIntake([other], daily, '2026-12-13', true), [other, { medicationId: 'daily', doses: 2 }])
  assert.deepEqual(answerIntake([other], daily, '2026-12-13', false), [other, { medicationId: 'daily', doses: 0 }])
  assert.deepEqual(answerIntake(undefined, med('one', 'scheduled', [{ start: '2026-12-01' }]), '2026-12-13', true), [{ medicationId: 'one', doses: 1 }])
})

test('« Oui » keeps what was already noted for that medication, and comes back from « Non »', () => {
  const daily = med('daily', 'scheduled', [{ start: '2026-12-01', perDay: 2 }])
  const noted = { medicationId: 'daily', doses: 1, relief: 2 as const }
  assert.deepEqual(answerIntake([noted], daily, '2026-12-13', true), [noted])
  assert.deepEqual(answerIntake([{ medicationId: 'daily', doses: 0, relief: 1 }], daily, '2026-12-13', true), [{ medicationId: 'daily', doses: 2, relief: 1 }])
})

test('the report counts the simple days among the days with a pain level only', () => {
  assert.equal(
    simpleDayCount([{ simple: true, painLevel: 5 }, { simple: true }, { painLevel: 2 }, { simple: true, painLevel: 0 }]),
    2,
  )
  assert.equal(simpleDayCount([]), 0)
})

test('a backup keeps the mark only when it is true', () => {
  const base = { date: '2026-12-13', createdAt: 1, updatedAt: 2, painLevel: 5 }
  assert.equal(sanitizeEntry({ ...base, simple: true })?.simple, true)
  for (const odd of [false, 'true', 1, null]) assert.equal(sanitizeEntry({ ...base, simple: odd })?.simple, undefined, String(odd))
  assert.equal('simple' in (sanitizeEntry(base) ?? {}), false)
})
