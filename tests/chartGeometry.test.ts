// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bubblePosition, dayTicks, linearPath, monotonePath, placeTicks, runs } from '../src/lib/chartGeometry.ts'

test('date ticks: round steps from the first day, and always the last day', () => {
  assert.deepEqual(dayTicks(7), [0, 2, 4, 7])
  assert.deepEqual(dayTicks(30), [0, 8, 16, 30])
  assert.deepEqual(dayTicks(90), [0, 25, 50, 90])
  assert.deepEqual(dayTicks(1), [0, 1])
  assert.deepEqual(dayTicks(3), [0, 1, 2, 3])
  assert.deepEqual(dayTicks(0), [0])
})

test('tick labels: the last one pulled inside, the others dropped where they would touch', () => {
  // 30 px wide labels, every 20 px, on a 100 px chart; 28 px of gap needed.
  const ticks = [0, 1, 2, 3, 4].map((day) => ({ day, x: 15 + day * 20, width: 30 }))
  assert.deepEqual(placeTicks(ticks, 100, 28), [
    { day: 0, x: 15 },
    { day: 4, x: 85 },
  ])
  // Pushed back from the right edge.
  assert.deepEqual(placeTicks([{ day: 9, x: 95, width: 30 }], 100, 28), [{ day: 9, x: 85 }])
  // A first label running off the left edge is not shown.
  assert.deepEqual(placeTicks([{ day: 0, x: 5, width: 30 }, { day: 9, x: 90, width: 20 }], 100, 28), [{ day: 9, x: 90 }])
})

test('a missing day breaks the line into runs', () => {
  const r = runs([1, null, 2, 3, null, null, 4], (v) => v !== null)
  assert.deepEqual(r, [[1], [2, 3], [4]])
  assert.deepEqual(runs([null], (v) => v !== null), [])
})

test('paths: straight segments, and a smooth curve through every point', () => {
  assert.equal(linearPath([[0, 0], [10, 5]]), 'M0,0L10,5')
  assert.equal(monotonePath([[0, 0], [10, 5]]), 'M0,0L10,5')
  const d = monotonePath([[0, 10], [10, 0], [20, 0], [30, 10]])
  assert.match(d, /^M0,10C/)
  assert.ok(d.endsWith(',30,10'))
  // Flat between two equal values: the curve does not dip below them.
  assert.ok(d.includes('C13.33,0,16.67,0,20,0'))
})

test('the bubble: after the point, flipped back where it would leave the plot', () => {
  const plot = { x: 28, y: 8, w: 300, h: 180 }
  assert.deepEqual(bubblePosition([100, 50], { w: 120, h: 60 }, plot), [110, 60])
  assert.deepEqual(bubblePosition([300, 150], { w: 120, h: 60 }, plot), [170, 80])
  // Never above or left of the plot.
  assert.deepEqual(bubblePosition([60, 150], { w: 120, h: 160 }, plot), [70, 8])
})
