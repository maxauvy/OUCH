// The arithmetic behind the pain curve in Trends (components/trends/
// PainTrendChart.tsx), drawn by hand in SVG. It follows what the chart library
// used before did, so the curve looks the same: the date ticks, the smooth
// 7-day mean, the lines broken where a day is missing, where the bubble goes.
// Tested in tests/chartGeometry.test.ts.

/** The step between date ticks: a round number of days for about `count` ticks. */
function tickStep(span: number, count: number): number {
  const rough = span / (count - 1)
  const digits = Math.floor(Math.log10(rough)) + 1
  const unit = 10 ** digits
  const scale = digits !== 1 ? 0.05 : 0.1
  // Rounded to tame float noise (0.25 * 100 = 25.000000000000004).
  return Math.round(Math.ceil(rough / unit / scale) * scale * unit * 1e9) / 1e9
}

/** Candidate day ticks on 0…`last`: round steps from 0 (whole days), and the last day. */
export function dayTicks(last: number, count = 5): number[] {
  if (last <= 0) return [0]
  const step = Math.max(1, tickStep(last, count))
  const ticks: number[] = []
  // Not too close to the last day, which always gets its tick.
  for (let d = 0; d < last - 0.99 * step; d += step) ticks.push(d)
  return [...ticks, last]
}

export interface PlacedTick {
  day: number
  /** Where the label's centre goes: the last one is pulled in to stay inside. */
  x: number
}

/** Which ticks get a label: from the last one back, each kept if it fits
 * inside 0…`width` and leaves `minGap` px to the one after it. */
export function placeTicks(ticks: { day: number; x: number; width: number }[], width: number, minGap: number): PlacedTick[] {
  const kept: PlacedTick[] = []
  let end = width
  for (let i = ticks.length - 1; i >= 0; i--) {
    const { day, width: size } = ticks[i]
    let x = ticks[i].x
    if (i === ticks.length - 1) {
      const over = x + size / 2 - end
      if (over > 0) x -= over
    }
    if (x - size / 2 >= 0 && x + size / 2 <= end) {
      kept.unshift({ day, x })
      end = x - (size / 2 + minGap)
    }
  }
  return kept
}

export type Pt = [number, number]

/** Runs of consecutive points with a value: a missing day breaks the line. */
export function runs<T>(items: T[], has: (item: T) => boolean): T[][] {
  const out: T[][] = []
  let run: T[] = []
  for (const item of items) {
    if (has(item)) run.push(item)
    else if (run.length) {
      out.push(run)
      run = []
    }
  }
  if (run.length) out.push(run)
  return out
}

const r = (n: number) => Math.round(n * 100) / 100

/** Straight segments through the points. */
export function linearPath(points: Pt[]): string {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${r(x)},${r(y)}`).join('')
}

const sign = (n: number) => (n < 0 ? -1 : 1)

/** A smooth curve through the points that never overshoots them (monotone in
 * x, the same as d3's curveMonotoneX). */
export function monotonePath(points: Pt[]): string {
  if (points.length < 3) return linearPath(points)
  const slope3 = ([x0, y0]: Pt, [x1, y1]: Pt, [x2, y2]: Pt) => {
    const h0 = x1 - x0
    const h1 = x2 - x1
    const s0 = (y1 - y0) / h0
    const s1 = (y2 - y1) / h1
    const p = (s0 * h1 + s1 * h0) / (h0 + h1)
    return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0
  }
  const slope2 = ([x0, y0]: Pt, [x1, y1]: Pt, t: number) => {
    const h = x1 - x0
    return h ? (3 * (y1 - y0) / h - t) / 2 : t
  }
  const curve = ([x0, y0]: Pt, [x1, y1]: Pt, t0: number, t1: number) => {
    const dx = (x1 - x0) / 3
    return `C${r(x0 + dx)},${r(y0 + dx * t0)},${r(x1 - dx)},${r(y1 - dx * t1)},${r(x1)},${r(y1)}`
  }
  let d = `M${r(points[0][0])},${r(points[0][1])}`
  // Slope at each inner point, from its two neighbours.
  const t = points.map((_, i) => (i > 0 && i < points.length - 1 ? slope3(points[i - 1], points[i], points[i + 1]) : 0))
  t[0] = slope2(points[0], points[1], t[1])
  const n = points.length - 1
  t[n] = slope2(points[n - 1], points[n], t[n - 1])
  for (let i = 1; i <= n; i++) d += curve(points[i - 1], points[i], t[i - 1], t[i])
  return d
}

/** Where the bubble goes: below right of the finger or pointer, flipped to the
 * other side where it would leave the plot, and never above or left of it. */
export function bubblePosition(at: Pt, size: { w: number; h: number }, plot: { x: number; y: number; w: number; h: number }, offset = 10): Pt {
  const place = (at: number, size: number, start: number, length: number) => {
    const after = at + offset
    return Math.max(start, after + size > start + length ? at - offset - size : after)
  }
  return [place(at[0], size.w, plot.x, plot.w), place(at[1], size.h, plot.y, plot.h)]
}
