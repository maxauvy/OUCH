// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { infoLanguage } from '../src/info/language.ts'

test('the presentation page speaks the language the address asks for', () => {
  assert.equal(infoLanguage('?lang=en', ['fr-FR']), 'en')
  assert.equal(infoLanguage('?lang=fr', ['en-GB']), 'fr')
})

test('otherwise the browser’s first language OUCH speaks, French by default', () => {
  assert.equal(infoLanguage('', ['en-US', 'fr']), 'en')
  assert.equal(infoLanguage('?lang=de', ['de-DE', 'en']), 'en')
  assert.equal(infoLanguage('', ['de-DE', 'es']), 'fr')
  assert.equal(infoLanguage('', []), 'fr')
})
