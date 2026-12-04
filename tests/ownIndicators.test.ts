// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  activeOwn,
  addOwn,
  canAddOwn,
  cleanOwnName,
  newOwnId,
  OWN_KEPT_MAX,
  OWN_MAX,
  ownNameTaken,
  ownValueFits,
  retireOwn,
  sanitizeOwnIndicators,
  sanitizeOwnValues,
  updateOwn,
  withOwnValue,
} from '../src/lib/ownIndicators.ts'
import { sanitizeEntry, sanitizeSettings } from '../src/lib/backupSanitize.ts'

const TODAY = '2026-12-04'

test('a name is tidied, and an empty one adds nothing', () => {
  assert.equal(cleanOwnName('  Acouphènes   la nuit '), 'Acouphènes la nuit')
  assert.deepEqual(addOwn([], { name: '   ', form: 'scale' }, TODAY, 'own-a'), [])
})

test('one is added with its form, and its end words only for a scale', () => {
  const list = addOwn([], { name: 'Acouphènes', form: 'scale', low: ' Silence ', high: 'Envahissants' }, TODAY, 'own-a')
  assert.deepEqual(list, [{ id: 'own-a', name: 'Acouphènes', form: 'scale', createdOn: TODAY, low: 'Silence', high: 'Envahissants' }])
  const nausea = addOwn([], { name: 'Nausées', form: 'presence', low: 'x', high: 'y' }, TODAY, 'own-b')
  assert.deepEqual(nausea, [{ id: 'own-b', name: 'Nausées', form: 'presence', createdOn: TODAY }])
})

test('three at most in the form, and the same name only once', () => {
  let list = addOwn([], { name: 'Un', form: 'scale' }, TODAY, 'own-1')
  list = addOwn(list, { name: 'Deux', form: 'count' }, TODAY, 'own-2')
  assert.equal(addOwn(list, { name: 'deux', form: 'scale' }, TODAY, 'own-x').length, 2)
  assert.ok(ownNameTaken(list, 'DÉUX'))
  list = addOwn(list, { name: 'Trois', form: 'presence' }, TODAY, 'own-3')
  assert.equal(list.length, OWN_MAX)
  assert.equal(canAddOwn(list), false)
  assert.equal(addOwn(list, { name: 'Quatre', form: 'scale' }, TODAY, 'own-4').length, OWN_MAX)
  // Retiring one frees a place; it stays listed for its days, and its name can be used again.
  list = retireOwn(list, 'own-2')
  assert.equal(list.length, 3)
  assert.deepEqual(activeOwn(list).map((o) => o.id), ['own-1', 'own-3'])
  assert.ok(canAddOwn(list))
  assert.equal(addOwn(list, { name: 'Deux', form: 'scale' }, TODAY, 'own-5').length, 4)
})

test('a fresh id is never one already used, retired ones included', () => {
  const list = [{ id: newOwnId([], 35), name: 'a', form: 'scale' as const, createdOn: TODAY, retired: true as const }]
  assert.equal(list[0]!.id, 'own-z')
  assert.equal(newOwnId(list, 35), 'own-10')
})

test('retired ones are kept up to a limit, the oldest dropped first', () => {
  let list = addOwn([], { name: 'n0', form: 'scale' }, TODAY, 'own-0')
  for (let i = 1; i <= OWN_KEPT_MAX + 1; i++) {
    list = retireOwn(list, `own-${(i - 1).toString(36)}`)
    list = addOwn(list, { name: `n${i}`, form: 'scale' }, TODAY, `own-${i.toString(36)}`)
  }
  assert.equal(list.filter((o) => o.retired).length, OWN_KEPT_MAX)
  assert.equal(list.some((o) => o.id === 'own-0'), false)
})

test('the name and end words change, the form does not', () => {
  const list = addOwn([], { name: 'Acouphènes', form: 'scale', low: 'Silence' }, TODAY, 'own-a')
  const next = updateOwn(list, 'own-a', { name: 'Sifflements', low: '', high: 'Très forts' })
  assert.deepEqual(next, [{ id: 'own-a', name: 'Sifflements', form: 'scale', createdOn: TODAY, high: 'Très forts' }])
  // An empty name keeps the old one.
  assert.equal(updateOwn(list, 'own-a', { name: '  ' })[0]!.name, 'Acouphènes')
})

test("a day's values are set and cleared", () => {
  assert.deepEqual(withOwnValue(undefined, 'own-a', 0), { 'own-a': 0 })
  assert.equal(withOwnValue({ 'own-a': 4 }, 'own-a', undefined), undefined)
  assert.deepEqual(withOwnValue({ 'own-a': 4 }, 'own-b', 2), { 'own-a': 4, 'own-b': 2 })
})

test('a value fits its form', () => {
  assert.ok(ownValueFits('scale', 10))
  assert.equal(ownValueFits('scale', 11), false)
  assert.ok(ownValueFits('presence', 2))
  assert.equal(ownValueFits('presence', 3), false)
  assert.ok(ownValueFits('count', 3))
  assert.equal(ownValueFits('count', 1.5), false)
})

test('a backup brings them back, checked', () => {
  const raw = [
    { id: 'own-a', name: ' Acouphènes ', form: 'scale', low: 'Silence', createdOn: TODAY },
    { id: 'own-b', name: 'Nausées', form: 'presence', low: 'ignored', createdOn: TODAY, retired: true },
    { id: 'own-a', name: 'Twice', form: 'scale', createdOn: TODAY },
    { id: 'bad id', name: 'x', form: 'scale', createdOn: TODAY },
    { id: 'own-c', name: 'x', form: 'other', createdOn: TODAY },
    { id: 'own-d', name: 'Chutes', form: 'count', createdOn: TODAY },
    { id: 'own-e', name: 'E', form: 'scale', createdOn: TODAY },
    { id: 'own-f', name: 'F', form: 'scale', createdOn: TODAY },
  ]
  const back = sanitizeOwnIndicators(raw)!
  assert.deepEqual(back.map((o) => [o.id, o.retired ?? false]), [['own-a', false], ['own-b', true], ['own-d', false], ['own-e', false], ['own-f', true]])
  assert.equal(back[0]!.name, 'Acouphènes')
  assert.equal(back[1]!.low, undefined)
  assert.deepEqual(sanitizeSettings({ ownIndicators: raw })?.ownIndicators, back)
  assert.equal(sanitizeOwnIndicators('x'), undefined)
})

test("a backup brings a day's values back, checked", () => {
  assert.deepEqual(sanitizeOwnValues({ 'own-a': 4, 'own-b': 11, 'nope': 2, 'own-c': 'x', 'own-d': 0 }), { 'own-a': 4, 'own-d': 0 })
  assert.equal(sanitizeOwnValues([1]), undefined)
  assert.deepEqual(sanitizeEntry({ date: TODAY, painLevel: 3, own: { 'own-a': 2 } })?.own, { 'own-a': 2 })
})
