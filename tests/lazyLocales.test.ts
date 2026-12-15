// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import fr from '../src/i18n/locales/fr.ts'
import en from '../src/i18n/locales/en.ts'
import { POSITIVE_ACTIONS } from '../src/i18n/positiveActions.ts'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
  })
}

// Each dictionary is fetched on its own when its language is used (src/i18n/dictionaries.ts):
// one static import anywhere in the app would put it back in the first download.
test('the app imports the dictionaries only on demand', () => {
  const offenders = files('src')
    .filter((path) => !path.includes(join('src', 'i18n', 'locales')))
    .filter((path) => /^\s*import\s[^;]*?from\s+['"][^'"]*locales\/(fr|en)(\.ts)?['"]/m.test(readFileSync(path, 'utf8')))
  assert.deepEqual(offenders, [])
})

test('the suggestions of « what helped » are the shared lists, the same length in both languages', () => {
  assert.equal(fr.entryForm.positiveActionsSuggestions, POSITIVE_ACTIONS.fr)
  assert.equal(en.entryForm.positiveActionsSuggestions, POSITIVE_ACTIONS.en)
  assert.equal(POSITIVE_ACTIONS.fr.length, POSITIVE_ACTIONS.en.length)
})
