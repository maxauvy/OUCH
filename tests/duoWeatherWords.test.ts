// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeImage, sentWhen } from '../src/duo/weatherWords.ts'

// Monday 23 November 2026, 12:39, on the phone's clock.
const now = new Date(2026, 10, 23, 12, 39).getTime()
const at = (day: number, h: number, m: number) => new Date(2026, 10, day, h, m).getTime()

test('the time under the title says the part of the day, then the weekday, then the date', () => {
  const fr = (t: number) => sentWhen('fr', t, now).when
  assert.equal(sentWhen('fr', at(23, 9, 12), now).lead, 'Envoyée')
  assert.equal(fr(at(23, 9, 12)), 'ce matin à 9 h 12')
  assert.equal(fr(at(23, 1, 5)), 'cette nuit à 1 h 05')
  assert.equal(fr(at(22, 21, 40)), 'hier soir à 21 h 40')
  assert.equal(fr(at(22, 14, 5)), 'hier après-midi à 14 h 05')
  assert.equal(fr(at(21, 21, 40)), 'samedi à 21 h 40')
  assert.equal(fr(at(11, 21, 40)), 'le 11 novembre')
  // A phone clock a little behind: never « demain ».
  assert.equal(fr(at(24, 8, 0)), 'ce matin à 8 h 00')
  const en = (t: number) => sentWhen('en', t, now).when
  assert.equal(en(at(23, 9, 12)), 'this morning at 9:12')
  assert.equal(en(at(22, 21, 40)), 'yesterday evening at 21:40')
  assert.equal(en(at(21, 21, 40)), 'on Saturday at 21:40')
  assert.equal(en(at(11, 21, 40)), 'on 11 November')
})

const meta = {
  madeAt: at(21, 21, 40),
  date: '2026-11-21',
  level: 3,
  pain: 4,
  trend: 'lower',
  gauges: [
    { kind: 'fatigue', value: 4 },
    { kind: 'mood', value: 4 },
    { kind: 'brainFog', value: 1 },
  ],
  week: 'higher',
} as const

test('the image in words, in French', () => {
  assert.equal(
    describeImage('fr', { ...meta, gauges: [...meta.gauges] }, now, 'Camille'),
    'Météo santé de Camille, samedi 21 novembre, envoyée samedi à 21 h 40. Nuageux, niveau 3 sur 5. Douleur 4 sur 10, modérée, moins que ces derniers jours. Fatigue modérée, humeur mitigée, brouillard mental faible. Sur 7 jours, plus difficile que la semaine d’avant.',
  )
})

test('the image in words, in English, with a flare under way', () => {
  assert.equal(
    describeImage('en', { ...meta, gauges: [{ kind: 'mood', value: 9 }], flare: { kind: 'harder', start: '2026-11-18', day: 4 } }, now),
    'Health weather, Saturday 21 November, sent on Saturday at 21:40. Cloudy, level 3 of 5. Pain 4 out of 10, moderate, less than recent days. Mood very good. Over 7 days, harder than the week before. Harder days since 18 November, day 4.',
  )
})

test('only what the image says: a day with the sky alone', () => {
  assert.equal(describeImage('fr', { madeAt: at(23, 9, 12), date: '2026-11-23', level: 5 }, now, 'Camille'), 'Météo santé de Camille, lundi 23 novembre, envoyée ce matin à 9 h 12. Orage, niveau 5 sur 5.')
})

test('French elides « de » before a vowel or a mute h', async () => {
  const { frDe } = await import('../src/duo/weatherWords.ts')
  assert.deepEqual(['Camille', 'Anaïs', 'Hélène', 'Émile', 'Maman'].map(frDe), ['de Camille', 'd’Anaïs', 'd’Hélène', 'd’Émile', 'de Maman'])
})
