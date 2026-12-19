// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mostlyTransparent } from '../src/lib/cardImage.ts'

const pixels = (alphas: number[]) => alphas.flatMap((a) => [0, 0, 0, a])

test('an empty capture (all see-through) is caught: in JPEG it would be a black rectangle', () => {
  assert.equal(mostlyTransparent(pixels([0, 0, 0, 0])), true)
  assert.equal(mostlyTransparent([]), true)
})

test('the card, opaque but for its corners, is not', () => {
  assert.equal(mostlyTransparent(pixels([255, 255, 255, 0])), false)
  assert.equal(mostlyTransparent(pixels([255, 255, 0, 0, 0])), true)
})
