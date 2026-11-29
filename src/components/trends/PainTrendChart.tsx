import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { format } from 'date-fns'
import type { Locale } from 'date-fns'
import type { DailyEntry } from '../../db/types'
import { themeFor } from '../../lib/theme'
import { flareDaySet, type FlareEpisode } from '../../lib/flares'
import { trailingMeans } from '../../lib/report'
import { usePalette } from '../../hooks/usePalette'
import { useLocale, useTranslation, type Translations } from '../../i18n'
import { daysBetween, shiftISO } from '../../lib/dates'
import { WEATHER_SCALE_GRADIENT, colorForPainValue } from '../../lib/painWeather'
import { bubblePosition, dayTicks, linearPath, monotonePath, placeTicks, runs, type Pt } from '../../lib/chartGeometry'

/** Same window as the doctor report's curve. */
const WINDOW = 7

/** One point per calendar day, logged or not, so gaps in the diary show as
 * gaps rather than being closed up. */
interface Point {
  day: number
  date: string
  pain: number | null
  mean: number | null
  flare: boolean
}

const nf = (v: number) => v.toFixed(1)

/** Days left clear on each side of a trial's bar. */
const TRIAL_GAP = 0.12

/** The plot inside the SVG: the pain axis on the left, the dates below. */
const HEIGHT = 220
const LEFT = 28
const RIGHT = 8
const TOP = 8
const BOTTOM = 30
const TICK_FONT = 13
/** Least space between two date labels. */
const MIN_TICK_GAP = 28

let measureCtx: CanvasRenderingContext2D | null | undefined
function textWidth(text: string, font: string): number {
  measureCtx ??= typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!measureCtx) return text.length * TICK_FONT * 0.55
  measureCtx.font = font
  return measureCtx.measureText(text).width
}

function Bubble({ p, t, i18n, dateFnsLocale }: { p: Point; t: ReturnType<typeof themeFor>; i18n: Translations; dateFnsLocale: Locale }) {
  return (
    <div
      style={{
        background: t.surface,
        border: `1px solid ${t.hairline}`,
        borderRadius: 10,
        padding: '8px 12px',
        fontSize: 'var(--text-caption)',
        boxShadow: '0 4px 12px rgba(20,15,35,0.24)',
      }}
    >
      <div style={{ color: t.inkMuted, marginBottom: 2 }}>
        {format(new Date(p.date + 'T00:00:00'), 'EEEE d MMMM', { locale: dateFnsLocale })}
      </div>
      <div style={{ color: t.ink, fontWeight: 600 }}>
        {p.pain === null ? i18n.trends.notLogged : `${i18n.weatherCard.painLabel} ${p.pain}/10`}
      </div>
      {p.mean !== null && (
        <div style={{ color: t.inkMuted }}>
          {i18n.trends.weeklyMean} {nf(p.mean)}
        </div>
      )}
      {p.flare && <div style={{ color: t.inkMuted }}>{i18n.trends.flareBand}</div>}
    </div>
  )
}

export interface ChartMarker {
  date: string
  label: string
}

/** A stretch of days with its mean drawn across it, dashed. */
interface ChartMean {
  from: string
  to: string
  value: number
}

/** Days shown as set apart (not counted in whatever is compared). */
interface ChartSpan {
  from: string
  to: string
  label: string
}

export function PainTrendChart({
  entries,
  from,
  to,
  markers = [],
  flares = [],
  showMean,
  periodMeans = [],
  periodMeansLabel,
  setApart,
  trialSpans = [],
  marked = [],
  weatherStrip = false,
}: {
  /** Every entry: the mean of the range's first days reaches back before it. */
  entries: DailyEntry[]
  /** ISO dates, inclusive */
  from: string
  to: string
  markers?: ChartMarker[]
  /** Shaded behind the data; an episode partly outside the range is clipped */
  flares?: FlareEpisode[]
  /** Off for a one-week range, where a 7-day mean would say nothing more. */
  showMean: boolean
  /** Mean of a stretch of days, drawn across it */
  periodMeans?: ChartMean[]
  /** Legend entry for the dashed means */
  periodMeansLabel?: string
  setApart?: ChartSpan
  /** One-week trials, drawn as a thin band along the bottom */
  trialSpans?: { from: string; to: string }[]
  /** Periods the person marked themselves: an outlined band, apart from the detected flares */
  marked?: { from: string; to: string }[]
  /** The weather look: under the dates, one mark per noted day in its weather's colour, like the Journal's tiles. */
  weatherStrip?: boolean
}) {
  const t = usePalette()
  const i18n = useTranslation()
  const { dateFnsLocale } = useLocale()

  const byDate = new Map(entries.map((e) => [e.date, e.painLevel]))
  const total = daysBetween(from, to) + 1
  // Starts WINDOW - 1 days early so the range's first day already has its mean.
  const values = Array.from({ length: total + WINDOW - 1 }, (_, i) => byDate.get(shiftISO(from, i - WINDOW + 1)))
  const means = trailingMeans(values, WINDOW)
  const flareDays = flareDaySet(flares)
  const data: Point[] = Array.from({ length: total }, (_, day) => ({
    day,
    date: shiftISO(from, day),
    pain: values[day + WINDOW - 1] ?? null,
    mean: showMean ? (means[day + WINDOW - 1] ?? null) : null,
    flare: flareDays.has(shiftISO(from, day)),
  }))
  const shown = flares.filter((e) => e.end >= from && e.start <= to)
  const logged = data.filter((d) => d.pain !== null).length
  const dateOf = (day: number) => format(new Date(shiftISO(from, day) + 'T00:00:00'), 'd MMM', { locale: dateFnsLocale })

  if (logged < 2) {
    return (
      <p className="text-control py-6 text-center" style={{ color: t.inkMuted }}>
        {i18n.trends.notEnoughData}
      </p>
    )
  }

  return (
    <>
      <PlotSvg
        data={data}
        total={total}
        from={from}
        to={to}
        dateOf={dateOf}
        flares={shown}
        marked={marked}
        setApart={setApart}
        trialSpans={trialSpans}
        periodMeans={periodMeans}
        markers={markers.filter((m) => m.date >= from && m.date <= to)}
        showMean={showMean}
      />
      {weatherStrip && (
        // Lined up with the plot: the Y axis takes 28px on the left, the chart's margin 8px on the right.
        <div aria-hidden className="relative h-2 mt-1" style={{ marginLeft: 28, marginRight: 8 }}>
          {data.map((d) =>
            d.pain === null ? null : (
              <span
                key={d.day}
                className="absolute top-0 h-2 rounded-[2px]"
                style={{ left: `${(d.day / (total - 1)) * 100}%`, width: `max(2px, calc(${100 / total}% - 1.5px))`, transform: 'translateX(-50%)', background: colorForPainValue(d.pain) }}
              />
            ),
          )}
        </div>
      )}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-caption" style={{ color: t.inkMuted }}>
        {weatherStrip && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 h-2 rounded-[2px]" style={{ background: WEATHER_SCALE_GRADIENT }} aria-hidden />
            {i18n.trends.weatherStrip}
          </li>
        )}
        <li className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ background: t.brand, opacity: showMean ? 0.65 : 1 }} aria-hidden />
          {i18n.trends.dailyRating}
        </li>
        {showMean && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] rounded-full" style={{ background: t.brand }} aria-hidden />
            {i18n.trends.weeklyMeanLegend}
          </li>
        )}
        {shown.length > 0 && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 h-3 rounded-[3px]" style={{ background: t.weather[5].color, opacity: 0.35 }} aria-hidden />
            {i18n.trends.flareBand}
          </li>
        )}
        {markers.some((m) => m.date >= from && m.date <= to) && (
          <li className="flex items-center gap-1.5">
            <span className="w-3 h-3 border-l-[1.5px] border-dashed" style={{ borderColor: t.brand }} aria-hidden />
            {i18n.trends.layerTreatment}
          </li>
        )}
        {marked.length > 0 && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 h-3 rounded-[3px] border border-dashed" style={{ borderColor: t.brand, background: 'transparent' }} aria-hidden />
            {i18n.markedFlare.legend}
          </li>
        )}
        {trialSpans.length > 0 && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 h-[4px] rounded-full" style={{ background: t.weather[2].color }} aria-hidden />
            {i18n.trends.trialBand}
          </li>
        )}
        {periodMeans.length > 0 && periodMeansLabel && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 border-t-[1.5px] border-dashed" style={{ borderColor: t.ink }} aria-hidden />
            {periodMeansLabel}
          </li>
        )}
        {setApart && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 h-3 rounded-[3px]" style={{ background: t.inkMuted, opacity: 0.14 }} aria-hidden />
            {setApart.label}
          </li>
        )}
      </ul>
    </>
  )
}

/** The curve itself, drawn by hand in SVG (the arithmetic is in lib/chartGeometry.ts).
 * A finger, the pointer or the arrow keys pick a day, told in a bubble. */
function PlotSvg({
  data,
  total,
  from,
  to,
  dateOf,
  flares,
  marked,
  setApart,
  trialSpans,
  periodMeans,
  markers,
  showMean,
}: {
  data: Point[]
  total: number
  from: string
  to: string
  dateOf: (day: number) => string
  flares: FlareEpisode[]
  marked: { from: string; to: string }[]
  setApart?: ChartSpan
  trialSpans: { from: string; to: string }[]
  periodMeans: ChartMean[]
  markers: ChartMarker[]
  showMean: boolean
}) {
  const t = usePalette()
  const i18n = useTranslation()
  const { dateFnsLocale } = useLocale()
  const boxRef = useRef<HTMLDivElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  // The day picked, and where the finger or pointer is (nowhere from the keyboard).
  const [active, setActive] = useState<{ day: number; at?: Pt } | null>(null)
  const [bubbleAt, setBubbleAt] = useState<Pt | null>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    setWidth(box.clientWidth)
    const seen = new ResizeObserver(() => setWidth(box.clientWidth))
    seen.observe(box)
    return () => seen.disconnect()
  }, [])

  const right = width - RIGHT
  const bottom = HEIGHT - BOTTOM
  const x = (day: number) => LEFT + (day / (total - 1)) * (right - LEFT)
  const y = (pain: number) => TOP + ((10 - pain) / 10) * (bottom - TOP)
  const dayX = (date: string) => x(daysBetween(from, date))
  const point = active ? data[active.day] : null
  // As before: no bubble on a day with neither a rating nor a mean.
  const shownPoint = point && (point.pain !== null || point.mean !== null) ? point : null

  // The bubble is measured once drawn, then placed beside the finger.
  useLayoutEffect(() => {
    const bubble = bubbleRef.current
    if (!shownPoint || !bubble) return setBubbleAt(null)
    // Beside the day picked, at the height of the finger (of the day's value from the keyboard).
    const at: Pt = [x(shownPoint.day), active?.at?.[1] ?? y(shownPoint.pain ?? shownPoint.mean ?? 5)]
    const [left, top] = bubblePosition(at, { w: bubble.offsetWidth, h: bubble.offsetHeight }, { x: LEFT, y: TOP, w: right - LEFT, h: bottom - TOP })
    setBubbleAt((was) => (was && was[0] === left && was[1] === top ? was : [left, top]))
  }, [shownPoint?.day, active?.at?.[1], width]) // eslint-disable-line react-hooks/exhaustive-deps

  // A tap elsewhere puts the bubble away (a finger never "leaves" the chart).
  useEffect(() => {
    if (!active) return
    const away = (e: Event) => {
      if (!boxRef.current?.contains(e.target as Node)) setActive(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [active])

  const font = `${TICK_FONT}px ${typeof document === 'undefined' ? 'sans-serif' : getComputedStyle(document.body).fontFamily}`
  const ticks = width
    ? placeTicks(
        dayTicks(total - 1).map((day) => ({ day, x: x(day), width: textWidth(dateOf(day), font) })),
        width,
        MIN_TICK_GAP,
      )
    : []

  const dayAt = (clientX: number) => {
    const box = boxRef.current!.getBoundingClientRect()
    const day = Math.round(((clientX - box.left - LEFT) / (right - LEFT)) * (total - 1))
    return Math.min(total - 1, Math.max(0, day))
  }
  const pick = (e: PointerEvent) => {
    const box = boxRef.current!.getBoundingClientRect()
    setActive({ day: dayAt(e.clientX), at: [e.clientX - box.left, e.clientY - box.top] })
  }
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (e.key === 'Escape') return setActive(null)
    if (!step) return
    e.preventDefault()
    const start = active?.day ?? (step > 0 ? -1 : total)
    // To the next day that has something to tell.
    for (let d = start + step; d >= 0 && d < total; d += step) {
      if (data[d].pain !== null || data[d].mean !== null) return setActive({ day: d })
    }
  }

  const spoken = (p: Point) =>
    [
      format(new Date(p.date + 'T00:00:00'), 'EEEE d MMMM', { locale: dateFnsLocale }),
      p.pain === null ? i18n.trends.notLogged : `${i18n.weatherCard.painLabel} ${p.pain}/10`,
      p.mean !== null ? `${i18n.trends.weeklyMean} ${nf(p.mean)}` : '',
      p.flare ? i18n.trends.flareBand : '',
    ]
      .filter(Boolean)
      .join(', ')

  const area = (key: string, a: string, b: string, style: { fill: string; fillOpacity: number; stroke?: string; strokeOpacity?: number; strokeDasharray?: string }, inset = 0, y1 = 10, y2 = 0) => {
    const x1 = x(daysBetween(from, a) - 0.5 + inset)
    const x2 = x(daysBetween(from, b) + 0.5 - inset)
    return <rect key={key} x={Math.min(x1, x2)} y={y(y1)} width={Math.abs(x2 - x1)} height={y(y2) - y(y1)} stroke="none" {...style} />
  }
  const painRuns = runs(data, (d) => d.pain !== null)
  const meanRuns = showMean ? runs(data, (d) => d.mean !== null) : []
  const clip = `pain-chart-clip-${from}-${to}`

  return (
    <div ref={boxRef} className="pain-chart relative" style={{ width: '100%', height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="application"
          aria-label={i18n.trends.painEvolution}
          tabIndex={0}
          className="block outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ outlineColor: t.brand, touchAction: 'pan-y' }}
          onPointerDown={pick}
          onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons ? pick(e) : undefined)}
          onPointerLeave={(e) => (e.pointerType === 'mouse' ? setActive(null) : undefined)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          <defs>
            <clipPath id={clip}>
              <rect x={LEFT} y={TOP} width={Math.max(0, right - LEFT)} height={bottom - TOP} />
            </clipPath>
          </defs>
          {[0, 5, 10].map((v) => (
            <line key={v} x1={LEFT} x2={right} y1={y(v)} y2={y(v)} stroke={t.hairline} />
          ))}
          <g clipPath={`url(#${clip})`}>
            {/* A tint behind everything, not a colour of its own: the curve
                keeps the brand blue and the flare is a stretch of days. */}
            {flares.map((e) => area(e.start, e.start, e.end, { fill: t.weather[5].color, fillOpacity: 0.2 }))}
            {marked.map((m) => area(`marked-${m.from}`, m.from, m.to, { fill: t.brand, fillOpacity: 0.05, stroke: t.brand, strokeOpacity: 0.7, strokeDasharray: '4 3' }))}
            {setApart && area('apart', setApart.from, setApart.to, { fill: t.inkMuted, fillOpacity: 0.14 })}
            {/* Each trial is its own bar, with a small gap on each side and a shade that alternates, so trials that follow one another do not run into one. */}
            {trialSpans.map((s, i) => area(s.from, s.from, s.to, { fill: t.weather[2].color, fillOpacity: i % 2 === 0 ? 0.95 : 0.55 }, TRIAL_GAP, 0.7, 0))}
            {periodMeans.map((m) => (
              <line
                key={m.from}
                x1={x(daysBetween(from, m.from) - 0.5)}
                x2={x(daysBetween(from, m.to) + 0.5)}
                y1={y(m.value)}
                y2={y(m.value)}
                stroke={t.ink}
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
            ))}
          </g>
          {markers.map((m) => {
            const day = daysBetween(from, m.date)
            // In the right half, the label goes left of the line so it isn't cut off at the edge of the chart.
            const toLeft = day > total / 2
            return (
              <g key={`${m.date}-${m.label}`}>
                <line x1={dayX(m.date)} x2={dayX(m.date)} y1={TOP} y2={bottom} stroke={t.brand} strokeDasharray="3 3" />
                <text x={dayX(m.date) + (toLeft ? -5 : 5)} y={TOP + 5} dy="0.71em" textAnchor={toLeft ? 'end' : 'start'} fontSize={12} fill={t.brand}>
                  {m.label}
                </text>
              </g>
            )
          })}
          <line x1={LEFT} x2={right} y1={bottom} y2={bottom} stroke={t.hairline} />
          {[0, 5, 10].map((v) => (
            <text key={v} x={LEFT - 8} y={y(v)} dy="0.355em" textAnchor="end" fontSize={TICK_FONT} fill={t.inkMuted}>
              {v}
            </text>
          ))}
          {ticks.map((tick) => (
            <text key={tick.day} x={tick.x} y={bottom + 8} dy="0.71em" textAnchor="middle" fontSize={TICK_FONT} fill={t.inkMuted}>
              {dateOf(tick.day)}
            </text>
          ))}
          {shownPoint && <line x1={x(shownPoint.day)} x2={x(shownPoint.day)} y1={TOP} y2={bottom} stroke={t.brand} strokeWidth={1} strokeDasharray="3 3" />}
          {/* Daily ratings: dots only on longer ranges, where the mean
              carries the trend; joined on a one-week range. Dimmed to stay
              behind the mean, still 3:1 against the card. */}
          {!showMean &&
            painRuns.map((run) => <path key={run[0].day} d={linearPath(run.map((d) => [x(d.day), y(d.pain!)]))} fill="none" stroke={t.brand} strokeWidth={2} />)}
          {data.map((d) =>
            d.pain === null ? null : <circle key={d.day} cx={x(d.day)} cy={y(d.pain)} r={showMean ? 2.5 : 3} fill={t.brand} fillOpacity={showMean ? 0.65 : 1} />,
          )}
          {meanRuns.map((run) => (
            <path key={run[0].day} d={monotonePath(run.map((d) => [x(d.day), y(d.mean!)]))} fill="none" stroke={t.brand} strokeWidth={2.5} strokeLinecap="round" />
          ))}
          {shownPoint && shownPoint.pain !== null && <circle cx={x(shownPoint.day)} cy={y(shownPoint.pain)} r={4} fill={t.brand} />}
        </svg>
      )}
      {/* Said by a screen reader as the arrow keys move from day to day. */}
      <div role="status" className="sr-only">
        {shownPoint ? spoken(shownPoint) : ''}
      </div>
      {shownPoint && (
        <div
          ref={bubbleRef}
          aria-hidden
          className="absolute top-0 left-0 pointer-events-none whitespace-nowrap"
          style={{ transform: bubbleAt ? `translate(${bubbleAt[0]}px, ${bubbleAt[1]}px)` : undefined, visibility: bubbleAt ? 'visible' : 'hidden' }}
        >
          <Bubble p={shownPoint} t={t} i18n={i18n} dateFnsLocale={dateFnsLocale} />
        </div>
      )}
    </div>
  )
}
