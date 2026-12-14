// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Medication } from '../src/db/types.ts'
import { sanitizeEntry, sanitizeMedication } from '../src/lib/backupSanitize.ts'
import { levelForPainValue } from '../src/lib/painWeather.ts'
import { painStats } from '../src/lib/report.ts'
import { sanitizeSettings } from '../src/lib/backupSanitize.ts'
import { simpleLink } from '../src/lib/launchTarget.ts'
import {
  momentsText,
  WEATHER_BANDS,
  byWeatherBand,
  dailyMedication,
  dayPageChoice,
  dayPagePatch,
  groupByWeather,
  questionCount,
  simpleOnPatch,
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
  type SleepFace, notAskedInSimple } from '../src/lib/simpleVersion.ts'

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

test('a medication of the simple setup is taken every day from today, one dose per moment ticked', () => {
  const m = dailyMedication({ id: 'x', name: '  Paracétamol ', moments: ['evening', 'morning', 'evening'], start: '2026-12-13', now: 5 })
  assert.deepEqual(m, { id: 'x', name: 'Paracétamol', regimen: 'scheduled', moments: ['morning', 'evening'], periods: [{ start: '2026-12-13', perDay: 2 }], createdAt: 5, updatedAt: 5 })
  const none = dailyMedication({ id: 'y', name: 'A', moments: [], start: '2026-12-13', now: 0 })
  assert.equal(none.periods[0]?.perDay, 1)
  assert.equal('moments' in none, false)
  assert.deepEqual(
    dailyMedications([m], '2026-12-13').map((d) => d.id),
    ['x'],
  )
})

const FR_WORDS = { morning: 'le matin', noon: 'le midi', evening: 'le soir' }
const EN_WORDS = { morning: 'in the morning', noon: 'at noon', evening: 'in the evening' }

test('the medication question says when it is taken, while the moments still match the doses a day', () => {
  const med = (moments: Medication['moments'], perDay: number): Medication => ({ id: 'm', name: 'A', regimen: 'scheduled', moments, periods: [{ start: '2026-12-01', perDay }], createdAt: 0, updatedAt: 0 })
  assert.equal(momentsText(med(['evening'], 1), 1, FR_WORDS, 'fr-FR'), 'Le soir')
  assert.equal(momentsText(med(['morning', 'evening'], 2), 2, FR_WORDS, 'fr-FR'), 'Le matin et le soir')
  assert.equal(momentsText(med(['morning', 'noon', 'evening'], 3), 3, FR_WORDS, 'fr-FR'), 'Le matin, le midi et le soir')
  assert.equal(momentsText(med(['morning', 'evening'], 2), 2, EN_WORDS, 'en-GB'), 'In the morning and in the evening')
  // Posology changed later in the full form, or no moments: say how often instead.
  assert.equal(momentsText(med(['evening'], 1), 3, FR_WORDS, 'fr-FR'), undefined)
  assert.equal(momentsText(med(undefined, 1), 1, FR_WORDS, 'fr-FR'), undefined)
})

test('a backup keeps known moments only, once each, in the order of the day', () => {
  const raw = { id: 'm', name: 'A', regimen: 'scheduled', moments: ['evening', 'night', 'morning', 'evening'], periods: [{ start: '2026-12-01', perDay: 2 }] }
  assert.deepEqual(sanitizeMedication(raw)?.moments, ['morning', 'evening'])
  assert.equal(sanitizeMedication({ ...raw, moments: ['night'] })?.moments, undefined)
  assert.equal(sanitizeMedication({ ...raw, moments: 'evening' })?.moments, undefined)
})

test('the day asks the pain, one question per daily medication, and the sleep', () => {
  assert.equal(questionCount(0), 2)
  assert.equal(questionCount(1), 3)
  assert.equal(questionCount(3), 5)
})

test('turning the simple version on follows the sleep, and touches nothing else', () => {
  assert.deepEqual(simpleOnPatch(['fatigue']), { simpleVersion: true, enabledFactors: ['fatigue', 'sleep'] })
  assert.deepEqual(simpleOnPatch(['sleep', 'mood']), { simpleVersion: true, enabledFactors: ['sleep', 'mood'] })
})

test('« L\'écran du jour » reads and writes the three choices', () => {
  assert.equal(dayPageChoice({ simpleVersion: true, lightFormEnabled: true }), 'simple')
  assert.equal(dayPageChoice({ lightFormEnabled: true }), 'light')
  assert.equal(dayPageChoice({ simpleVersion: false, lightFormEnabled: false }), 'full')
  assert.deepEqual(dayPagePatch('full', ['sleep']), { simpleVersion: false, lightFormEnabled: false })
  assert.deepEqual(dayPagePatch('light', ['sleep']), { simpleVersion: false, lightFormEnabled: true })
  assert.deepEqual(dayPagePatch('simple', ['mood']), { simpleVersion: true, enabledFactors: ['mood', 'sleep'] })
})

test('the 11 levels sum into the five weather bands, one per face', () => {
  const dist = [0.1, 0.1, 0.05, 0.05, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]
  const bands = byWeatherBand(dist)
  assert.equal(bands.length, WEATHER_BANDS.length)
  assert.deepEqual(
    bands.map((b) => Math.round(b * 100)),
    [20, 10, 20, 20, 30],
  )
  // Each face's value lands in its own band.
  const faces = Array.from({ length: 11 }, (_, level) => (PAIN_FACES as readonly number[]).filter((v) => v === level).length)
  assert.deepEqual(byWeatherBand(faces), [1, 1, 1, 1, 1])
})

test('the chart is grouped by weather only when more than half the logged days were noted with the faces', () => {
  assert.equal(groupByWeather([{ simple: true, painLevel: 2 }, { simple: true, painLevel: 5 }, { painLevel: 3 }]), true)
  assert.equal(groupByWeather([{ simple: true, painLevel: 2 }, { painLevel: 3 }]), false)
  assert.equal(groupByWeather([{ simple: true }, { simple: true }, { painLevel: 3 }]), false)
  assert.equal(groupByWeather([]), false)
})

test('the link for the simple version is `?version=simple`, alone or with the doctor\'s word', () => {
  assert.equal(simpleLink('?version=simple'), true)
  assert.equal(simpleLink('?de=medecin&version=simple'), true)
  assert.equal(simpleLink('?version=complete'), false)
  assert.equal(simpleLink(''), false)
})

test('a backup keeps the simple version switch as a preference', () => {
  assert.deepEqual(sanitizeSettings({ simpleVersion: true }), { simpleVersion: true })
  assert.deepEqual(sanitizeSettings({ simpleVersion: false }), { simpleVersion: false })
  assert.deepEqual(sanitizeSettings({ simpleVersion: 'yes' }), {})
})

test('« Nouveautés »: what the simple version would no longer ask, in the order followed, then the own indicators still in use', () => {
  const got = notAskedInSimple({
    enabledFactors: ['fatigue', 'sleep', 'stress', 'medications', 'weather', 'painLocations', 'notes', 'mood'],
    ownIndicators: [
      { id: 'a', name: 'Vertiges', form: 'scale', createdOn: '2026-01-01' },
      { id: 'b', name: 'Ancien', form: 'scale', createdOn: '2026-01-01', retired: true },
    ],
  })
  assert.deepEqual(got, { factors: ['fatigue', 'stress', 'mood'], own: ['Vertiges'] })
  assert.deepEqual(notAskedInSimple({ enabledFactors: ['sleep'] }), { factors: [], own: [] })
})
