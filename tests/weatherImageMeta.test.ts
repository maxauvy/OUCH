// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gaugeWordIndex, parseWeatherImageMeta } from '../src/lib/weatherImageMeta.ts'

const base = { madeAt: 1_764_000_000_000, date: '2026-11-21', level: 4 }

test('the three facts that matter are needed: when, which day, which sky', () => {
  assert.deepEqual(parseWeatherImageMeta(base), base)
  assert.equal(parseWeatherImageMeta({ ...base, madeAt: 'hier' }), null)
  assert.equal(parseWeatherImageMeta({ ...base, date: '21/11/2026' }), null)
  assert.equal(parseWeatherImageMeta({ ...base, level: 6 }), null)
  assert.equal(parseWeatherImageMeta(null), null)
  assert.equal(parseWeatherImageMeta('OWI2'), null)
})

test('the other facts are kept when they make sense, dropped otherwise', () => {
  const meta = parseWeatherImageMeta({
    ...base,
    pain: 11,
    trend: 'down',
    week: 'same',
    gauges: [{ kind: 'fatigue', value: 7 }, { kind: 'sleep', value: 3 }, { kind: 'mood', value: 2.5 }, { kind: 'stress', value: 0 }, { kind: 'brainFog', value: 5 }, { kind: 'mood', value: 9 }],
    flare: { kind: 'harder', start: '2026-11-18', day: 4 },
    later: 'a fact from a newer OUCH',
  })
  assert.deepEqual(meta, {
    ...base,
    week: 'same',
    gauges: [{ kind: 'fatigue', value: 7 }, { kind: 'stress', value: 0 }, { kind: 'brainFog', value: 5 }],
    flare: { kind: 'harder', start: '2026-11-18', day: 4 },
  })
  assert.equal(parseWeatherImageMeta({ ...base, flare: { kind: 'easing' } })?.flare, undefined)
  assert.deepEqual(parseWeatherImageMeta({ ...base, flare: { kind: 'past', start: '2026-11-10', end: '2026-11-14' } })?.flare, { kind: 'past', start: '2026-11-10', end: '2026-11-14' })
})

test('gauge words follow the image: 0–2, 3–5, 6–8, 9–10', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 10].map(gaugeWordIndex), [0, 0, 1, 1, 2, 2, 3, 3])
})
