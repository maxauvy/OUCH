// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { OwnIndicator } from '../src/db/types.ts'
import { ownLines, ownSeries, ownToShow, summarizeOwn } from '../src/lib/ownSummary.ts'

const day = (d: number, own?: Record<string, number>) => ({ date: `2026-11-${String(d).padStart(2, '0')}`, createdAt: 0, updatedAt: 0, painLevel: 4, own })
const scale: OwnIndicator = { id: 'own-a', name: 'Acouphènes', form: 'scale', createdOn: '2026-11-01', low: 'Silence', high: 'Envahissants' }
const presence: OwnIndicator = { id: 'own-b', name: 'Nausées', form: 'presence', createdOn: '2026-11-01' }
const count: OwnIndicator = { id: 'own-c', name: 'Chutes', form: 'count', createdOn: '2026-11-01' }
const entries = [day(3, { 'own-a': 6, 'own-b': 0, 'own-c': 3 }), day(1, { 'own-a': 2, 'own-b': 1, 'own-c': 0 }), day(2, { 'own-b': 2, 'own-c': 1 }), day(4), day(5, { 'own-a': 11, 'own-b': 7 })]

test('the series keeps the days noted, oldest first, and drops values that do not fit', () => {
  assert.deepEqual(ownSeries(scale, entries), [{ date: '2026-11-01', value: 2 }, { date: '2026-11-03', value: 6 }])
})

test('each form is summed up its own way', () => {
  assert.deepEqual(summarizeOwn(scale, entries), { o: scale, noted: 2, mean: 4 })
  assert.deepEqual(summarizeOwn(presence, entries), { o: presence, noted: 3, little: 1, yes: 1 })
  assert.deepEqual(summarizeOwn(count, entries), { o: count, noted: 3, atLeastOnce: 2, total: 4 })
  assert.deepEqual(summarizeOwn(scale, [day(4)]), { o: scale, noted: 0 })
})

test('a retired one is shown only while it has days in the period', () => {
  const retired = { ...presence, retired: true as const }
  assert.deepEqual(ownToShow([scale, retired], entries).map((o) => o.id), ['own-a', 'own-b'])
  assert.deepEqual(ownToShow([scale, retired], [day(4)]).map((o) => o.id), ['own-a'])
})

test('the report lines describe, with the period before for a scale', () => {
  const w = { scale: '{{name}}{{ends}}: {{v}} over {{n}}.', scaleEnds: '(0 {{low}}, 10 {{high}})', scalePrevious: 'Before: {{v}}.', presence: '{{name}}: {{d}}/{{n}} ({{a}}, {{b}}).', count: '{{name}}: {{d}}/{{n}}, {{total}}.' }
  const format = (s: string, v: Record<string, string | number>) => s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v[k]))
  const lines = ownLines([scale, presence, count], entries, [day(20, { 'own-a': 3 })], w, format, (v) => v.toFixed(1))
  assert.deepEqual(lines, ['Acouphènes (0 Silence, 10 Envahissants): 4.0 over 2. Before: 3.0.', 'Nausées: 2/3 (1, 1).', 'Chutes: 2/3, 4.'])
  assert.deepEqual(ownLines([scale], [day(4)], [], w, format, String), [])
})
