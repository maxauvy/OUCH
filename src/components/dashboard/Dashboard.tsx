import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { format as formatDate } from 'date-fns'
import { IconBolt, IconBookmark, IconBookmarkFilled, IconCheck, IconChevronDown, IconMessageQuestion, IconChevronLeft, IconChevronRight, IconHeartbeat, IconMoodSmile, IconMoon, IconPill, IconSparkles, IconX, type Icon } from '@tabler/icons-react'
import type { FlareEpisode } from '../../lib/flares'
import type { LoggedEntry, Medication, Settings } from '../../db/types'
import { format, useLocale, useTranslation } from '../../i18n'
import { colorForPainValue } from '../../lib/painWeather'
import { dashboardView, findings, type Cell, type DashboardMeasure, type Finding, type Usual } from '../../lib/dashboard'
import type { Lead } from '../../lib/leads'
import { leadSentence } from '../trends/leadTexts'
import { physioActive, seriesProgress, sessionDates, countExercises } from '../../lib/physio'
import { DRAWN_DAYS, trialStatus } from '../../lib/leadTrial'
import { todayISO } from '../../lib/dates'
import { updateSettings } from '../../db'
import { addQuestion, cleanLine, keepLine, unkeepLine } from '../../lib/consultation'
import { useTreatmentsNav } from '../treatments/treatmentsNav'
import { carerPages } from '../../lib/carers'
import { useEarlyAccess } from '../../lib/earlyAccess'
import { ShowToSheet } from '../consultation/ShowToSheet'
import type { Detail } from '../../pages/JournalReading'

const muted = { color: 'var(--color-ink-muted)' }
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** A figure that runs up to its value (and from one value to the next when the period changes); at once with reduced motion. */
function useTween(value: number, ms = 700): number {
  const [shown, setShown] = useState(calm() ? value : 0)
  const from = useRef(shown)
  useEffect(() => {
    if (calm()) return
    const start = performance.now()
    const a = from.current
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms)
      const v = a + (value - a) * (1 - Math.pow(1 - k, 3))
      from.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return calm() ? value : shown
}

function Figure({ value, digits = 0, intl }: { value: number; digits?: number; intl: string }) {
  const v = useTween(value)
  return <>{new Intl.NumberFormat(intl, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)}</>
}

/** A ring that fills to `part` of `whole`, from empty on arrival. */
function Ring({ part, whole, color, size = 56 }: { part: number; whole: number; color: string; size?: number }) {
  const [on, setOn] = useState(calm())
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const r = 22
  const c = 2 * Math.PI * r
  const share = whole > 0 ? Math.min(1, part / whole) : 0
  return (
    <svg viewBox="0 0 54 54" width={size} height={size} className="shrink-0 -rotate-90" aria-hidden>
      <circle cx="27" cy="27" r={r} fill="none" stroke="var(--dash-track)" strokeWidth="7" />
      <circle cx="27" cy="27" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${on ? c * share : 0} ${c}`} className="dash-ring" />
    </svg>
  )
}

/** What every chart of the board shares: its cells (the same days for all), the day picked, and the way to pick one. */
interface Scrub {
  cursor: number | null
  pick: (i: number | null) => void
  label: string
  valueText: (i: number) => string
}

/**
 * The area of a chart where a touch or a slide picks a day, the same for every tile; arrows do it from the keyboard. The page still
 * scrolls up and down under the finger (touch-action: pan-y).
 */
function ScrubArea({ n, scrub, children }: { n: number; scrub: Scrub; children: ReactNode }) {
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const c = scrub.cursor ?? n - 1
    if (e.key === 'ArrowLeft') scrub.pick(Math.max(0, c - 1))
    else if (e.key === 'ArrowRight') scrub.pick(Math.min(n - 1, c + 1))
    else if (e.key === 'Escape') scrub.pick(null)
    else return
    e.preventDefault()
  }
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={scrub.label}
      aria-valuemin={0}
      aria-valuemax={n - 1}
      aria-valuenow={scrub.cursor ?? n - 1}
      aria-valuetext={scrub.valueText(scrub.cursor ?? n - 1)}
      className="relative cursor-pointer outline-none rounded-lg focus-visible:ring-2"
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        const i = at(e)
        scrub.pick(i === scrub.cursor && e.pointerType !== 'mouse' ? null : i)
      }}
      onPointerMove={(e) => {
        if (e.buttons || e.pointerType === 'touch') {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub.pick(at(e))
        }
      }}
      onKeyDown={key}
    >
      {children}
    </div>
  )
}

/** The first and last day under a chart (and the middle one on a long period): « 10 nov. … 25 nov. … auj. ». */
function Axis({ cells, day, today, todayLabel, compact }: { cells: Cell[]; day: (iso: string) => string; today: string; todayLabel: string; compact: boolean }) {
  const first = cells[0]
  const last = cells.at(-1)
  if (!first || !last) return null
  const mid = !compact && cells.length >= 14 ? cells[Math.floor(cells.length / 2)] : undefined
  return (
    <div className="flex justify-between text-[10.5px] leading-none mt-1 tabular-nums" style={muted} aria-hidden>
      <span>{day(first.from)}</span>
      {mid && <span>{day(mid.from)}</span>}
      <span>{last.to === today ? todayLabel : day(last.to)}</span>
    </div>
  )
}

/**
 * The cells as bars over a 0-to-`max` scale. `usual` draws « ton habitude » as a pale band behind them; the bars out of it are full,
 * the ones inside it softer. `ticks` adds the scale on the left (the open tile). The day picked is outlined, the others step back.
 */
function Bars({ cells, max, color, height, usual, ticks, cursor }: { cells: Cell[]; max: number; color: string | ((v: number) => string); height: number; usual?: Usual | null; ticks?: { at: number; label: string }[]; cursor: number | null }) {
  const w = 100 / cells.length
  const y = (v: number) => height - (Math.min(v, max) / max) * height
  const chart = (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full block overflow-visible" style={{ height }} aria-hidden>
      {ticks?.map((tk) => <line key={tk.at} x1={0} x2={100} y1={y(tk.at)} y2={y(tk.at)} stroke="var(--color-hairline)" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
      {usual && <rect x={0} width={100} y={y(usual.high)} height={Math.max(2, y(usual.low) - y(usual.high))} rx={2} fill="var(--dash-band)" />}
      {cells.map((c, i) => {
        const inUsual = usual && c.value !== undefined && c.value >= usual.low && c.value <= usual.high
        const dim = cursor !== null && cursor !== i
        return c.value === undefined ? (
          <rect key={c.from} x={i * w + w * 0.15} y={height - 2} width={w * 0.7} height={2} rx={1} fill="var(--dash-track)" />
        ) : (
          <rect
            key={c.from}
            x={i * w + w * 0.15}
            width={w * 0.7}
            y={height - Math.max(3, height - y(c.value))}
            height={Math.max(3, height - y(c.value))}
            rx={Math.min(2, w * 0.3)}
            fill={typeof color === 'string' ? color : color(c.value)}
            opacity={dim ? 0.3 : inUsual ? 0.55 : 1}
            className="dash-bar"
            style={{ animationDelay: `${120 + i * (500 / cells.length)}ms` }}
          />
        )
      })}
      {cursor !== null && cells[cursor] && <rect x={cursor * w} y={0} width={w} height={height} rx={1.5} fill="none" stroke="var(--color-ink)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
    </svg>
  )
  if (!ticks) return chart
  return (
    <div className="flex gap-1.5">
      <div className="relative w-7 shrink-0 text-[10.5px] tabular-nums" style={{ ...muted, height }} aria-hidden>
        {ticks.map((tk) => (
          <span key={tk.at} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: y(tk.at) }}>
            {tk.label}
          </span>
        ))}
      </div>
      <div className="flex-1 min-w-0">{chart}</div>
    </div>
  )
}

/** Cells as a strip of colours: the pain's weather, or the flare days. The day picked stands out, the others step back. */
function Strip({ cells, cursor }: { cells: { key: string; color: string }[]; cursor: number | null }) {
  return (
    <div className="flex gap-[2px] h-6" aria-hidden>
      {cells.map((c, i) => (
        <span
          key={c.key}
          className="flex-1 rounded-[4px] dash-cell"
          style={{ background: c.color, opacity: cursor !== null && cursor !== i ? 0.35 : 1, outline: cursor === i ? '2px solid var(--color-ink)' : undefined, outlineOffset: 1, animationDelay: `${i * (450 / cells.length)}ms` }}
        />
      ))}
    </div>
  )
}

type TileId = 'pain' | 'good' | DashboardMeasure | 'meds' | 'physio' | 'trial' | 'flares'

/**
 * « Mon tableau de bord » (early access): the period of the journal in small pictures. Each measure has its reference, « ton habitude »
 * (the 3 months before, as a pale band); a touch or a slide on any chart lights the same day in all of them, with a line that sums it up.
 * The tiles rise in turn, their figures run up and their rings fill; a tap on a tile's title opens it across the page, with its chart on a
 * scale, and the way to the page that tells more. Only what the journal holds; nothing says what causes what.
 */
export function Dashboard({
  entries,
  days,
  episodes,
  medications,
  settings,
  leads = [],
  onStartTrial,
  onOpen,
}: {
  entries: LoggedEntry[]
  days: number | null
  episodes: FlareEpisode[]
  medications: Medication[] | undefined
  settings: Settings
  /** The leads of Tendances for this period, as its card shows them */
  leads?: Lead[]
  /** Starts the drawn trial of an action, as Tendances does */
  onStartTrial?: (lead: Lead) => void
  onOpen: (d: Detail | null) => void
}) {
  const i18n = useTranslation()
  const t = i18n.dashboard
  const { intlLocale, language, dateFnsLocale } = useLocale()
  const today = todayISO()
  const nav = useTreatmentsNav()
  const earlyAccess = useEarlyAccess()
  // « Montrer à… »: a way to the page made for each carer, from the board where the person looks at their weeks.
  const [showTo, setShowTo] = useState(false)
  const [open, setOpenOnly] = useState<TileId | null>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const v = dashboardView({ entries, today, days, episodes, medications, medsTracked: settings.enabledFactors.includes('medications') })
  const physio = physioActive(settings) ? seriesProgress(settings.physioSeries, sessionDates(entries, settings.pastConsultations, today), today) : null
  const exercises = physio ? countExercises(entries, v.from, today, undefined) : null
  const trial = settings.leadTrial ? trialStatus(settings.leadTrial, entries, today) : null
  const nf1 = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
  const plain = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 })
  // « 6 h 45 », « 8 h » on the hour (a quarter of an hour at most: the habit's quartiles fall anywhere).
  const hours = (h: number) => {
    const q = Math.round(h * 4) / 4
    const m = Math.round((q % 1) * 60)
    return m ? format(t.hours, { h: Math.floor(q), m: String(m).padStart(2, '0') }, language) : format(t.hoursWhole, { h: Math.floor(q) }, language)
  }
  const short = (iso: string) => formatDate(new Date(iso + 'T00:00:00'), 'd MMM', { locale: dateFnsLocale })
  const long = (iso: string) => formatDate(new Date(iso + 'T00:00:00'), 'EEEE d MMMM', { locale: dateFnsLocale })
  const usualText = (k: 'pain' | DashboardMeasure, u: Usual) =>
    format(t.usualShort, { range: k === 'sleep' ? format(t.hoursRange, { low: hours(u.low), high: hours(u.high) }, language) : format(t.range, { low: plain.format(u.low), high: plain.format(u.high) }, language) }, language)

  // The cells are the same days for every chart: the first chart gives them.
  const base = v.pain?.cells ?? Object.values(v.measures)[0]?.cells ?? []
  const n = base.length
  const cellDate = (i: number) => {
    const c = base[i]
    return !c ? '' : c.from === c.to ? long(c.from) : format(t.cellRange, { from: short(c.from), to: short(c.to) }, language)
  }
  const scrub: Scrub = { cursor, pick: setCursor, label: t.scrubLabel, valueText: cellDate }
  // Back to no day picked when the period changes: the cells are not the same days any more.
  const period = `${v.from}|${days}`
  const [seen, setSeen] = useState(period)
  if (seen !== period) {
    setSeen(period)
    setCursor(null)
  }

  // A tile opens or closes with a morph of the grid (View Transitions) where it exists, at once otherwise.
  const setOpen = (id: TileId | null) => {
    if (calm() || typeof document.startViewTransition !== 'function') return setOpenOnly(id)
    const root = document.documentElement
    root.classList.add('dash-morphing')
    const tr = document.startViewTransition(() => flushSync(() => setOpenOnly(id)))
    void tr.finished.finally(() => root.classList.remove('dash-morphing'))
  }

  // The scale on the left of an open chart; no « 0 », which would touch the dates below.
  // « Voir en grand » from a finding: the tile opens, then comes into view.
  const show = (id: TileId) => {
    setOpen(id)
    window.setTimeout(() => document.getElementById(`dash-${id}`)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }), 420)
  }
  const trialOn = settings.leadTrial ? !trialStatus(settings.leadTrial, entries, today).over : false
  const found = findings<Lead>(v, leads)
  const anyUsual = !!(v.pain?.usual || Object.values(v.measures).some((m) => m?.usual))
  const FIND_ICON: Record<'pain' | DashboardMeasure, Icon> = { pain: IconHeartbeat, sleep: IconMoon, mood: IconMoodSmile, stress: IconBolt }
  const link = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="self-start min-h-9 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
      {label}
    </button>
  )
  const findingRow = (f: Finding<Lead>, i: number) => {
    let icon: Icon = IconSparkles
    let tone = 'gentle'
    let text = ''
    let action: ReactNode = null
    if (f.kind === 'outside') {
      icon = FIND_ICON[f.measure]
      tone = f.measure
      const value = f.measure === 'sleep' ? hours(f.mean) : nf1.format(f.mean)
      text = format(t.found[f.measure][f.way], { v: value, usual: usualText(f.measure, f.usual) }, language)
      action = link(t.foundSee, () => show(f.measure))
    } else if (f.kind === 'lead') {
      text = leadSentence(f.lead, i18n.trends, nf1, language)
      const tryable = f.lead.kind === 'action' && f.lead.gap < 0 && !!onStartTrial
      action =
        settings.leadTrial?.key === f.lead.key && trialOn ? (
          <span className="text-caption font-semibold" style={muted}>{t.foundTrialOn}</span>
        ) : tryable && !trialOn ? (
          link(format(t.foundTry, { n: DRAWN_DAYS }, language), () => onStartTrial!(f.lead))
        ) : (
          link(t.foundLead, () => onOpen('habits'))
        )
    } else {
      icon = IconPill
      tone = 'meds'
      text = f.kind === 'asNeeded' ? format(t.foundAsNeeded, { name: f.name, n: f.days, of: f.noted }, language) : format(t.foundMissed, { name: f.name, n: f.n }, language)
      action = link(t.moreTreatments, () => onOpen('treatments'))
    }
    const I = icon
    return (
      <li key={i} className="flex gap-3 items-start">
        <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: `var(--cat-${tone}-soft)`, color: `var(--cat-${tone})` }} aria-hidden>
          <I size={17} stroke={1.9} />
        </span>
        <span className="flex flex-col gap-0.5 min-w-0">
          <span className="text-control">{text}</span>
          {action}
        </span>
      </li>
    )
  }
  const findingsCard =
    found.length > 0 || anyUsual ? (
      <section aria-labelledby="dash-found" className="dash-tile rounded-[22px] p-3.5 flex flex-col gap-2.5" style={{ background: 'var(--color-surface)', border: 'var(--card-border, 1px solid var(--color-hairline))', boxShadow: 'var(--card-shadow)' }}>
        <h2 id="dash-found" className="text-body font-bold">{t.foundTitle}</h2>
        {found.length > 0 ? <ul className="flex flex-col gap-3">{found.map(findingRow)}</ul> : <p className="text-control">{t.foundCalm}</p>}
        {found.some((f) => f.kind === 'lead') && <p className="text-caption" style={muted}>{t.foundCaveat}</p>}
      </section>
    ) : null

  const scaleTen = [0, 5, 10].map((at) => ({ at, label: at ? String(at) : '' }))
  const scaleSleep = [0, 4, 8, 12].map((at) => ({ at, label: at ? `${at} h` : '' }))
  const axis = (compact: boolean) => <Axis cells={base} day={short} today={today} todayLabel={t.today} compact={compact} />

  const tiles: {
    id: TileId
    wide?: boolean
    tone: string
    title: string
    picture?: ReactNode
    small: ReactNode
    big?: ReactNode
    label: string
    more?: Detail | 'journal'
    /** What the tile says, for « Garder pour mon médecin » and « En faire une question »: written out with its dates, as the doctor reads it */
    keep?: string
  }[] = []
  const periodText = format(t.cellRange, { from: short(v.from), to: short(today) }, language)
  const keepText = (what: string, facts: (string | null | false)[]) => format(t.keepLine, { what, period: periodText, facts: facts.filter(Boolean).join(', ') }, language)

  if (v.pain) {
    const p = v.pain
    tiles.push({
      id: 'pain',
      wide: true,
      tone: 'pain',
      title: t.pain,
      label: [format(t.painLabel, { v: nf1.format(p.mean) }, language), p.usual ? usualText('pain', p.usual) : null].filter(Boolean).join(' '),
      picture:
        open === 'pain' ? (
          <Bars cells={p.cells} max={10} color={colorForPainValue} height={110} usual={p.usual} ticks={scaleTen} cursor={cursor} />
        ) : (
          <Strip cells={p.cells.map((c) => ({ key: c.from, color: c.value === undefined ? 'var(--dash-track)' : colorForPainValue(c.value) }))} cursor={cursor} />
        ),
      small: (
        <span className="flex items-end justify-between gap-2 flex-wrap">
          <span className="sky-title text-[30px] leading-none font-extrabold tabular-nums">
            <Figure value={p.mean} digits={1} intl={intlLocale} />
            <span className="text-control font-bold" style={muted}> / 10</span>
          </span>
          <span className="text-caption text-right" style={muted}>
            {[p.usual ? usualText('pain', p.usual) : null, p.before !== null ? format(t.beforeShort, { days: v.days, v: nf1.format(p.before) }, language) : null].filter(Boolean).join(' · ')}
          </span>
        </span>
      ),
      big: (
        <>
          {p.usual && <p className="text-caption" style={muted}>{t.usualLegendPain}</p>}
          <p className="text-control">
            {p.before !== null ? format(t.painBefore, { now: nf1.format(p.mean), days: v.days, before: nf1.format(p.before) }, language) : format(t.painMean, { v: nf1.format(p.mean), n: p.noted }, language)}
          </p>
        </>
      ),
      more: 'journal',
      keep: keepText(t.pain, [format(t.keepMean, { v: nf1.format(p.mean) }, language), p.usual && usualText('pain', p.usual), p.before !== null && format(t.keepBefore, { days: v.days, v: nf1.format(p.before) }, language)]),
    })
  }
  if (v.good && v.good.noted >= 7) {
    tiles.push({
      id: 'good',
      tone: 'weather',
      title: t.good,
      label: format(t.goodLabel, { n: v.good.days, of: v.good.noted }, language),
      small: (
        <>
          <span className="sky-title text-[30px] leading-none font-extrabold tabular-nums">
            <Figure value={v.good.days} intl={intlLocale} />
            <span className="text-control font-bold" style={muted}> {format(t.daysUnit, { n: v.good.days }, language)}</span>
          </span>
          <span className="text-caption" style={muted}>{format(t.goodOf, { n: v.good.noted }, language)}</span>
        </>
      ),
      big: <p className="text-control">{t.goodHint}</p>,
      more: 'habits',
      keep: keepText(t.good, [format(t.keepGood, { n: v.good.days, of: v.good.noted }, language)]),
    })
  }
  for (const k of ['sleep', 'mood', 'stress'] as const) {
    const m = v.measures[k]
    if (!m) continue
    const color = `var(--cat-${k})`
    const isOpen = open === k
    tiles.push({
      id: k,
      tone: k,
      title: t[k],
      label: [k === 'sleep' ? format(t.sleepLabel, { v: hours(m.mean) }, language) : format(t.levelLabel, { what: t[k], v: nf1.format(m.mean) }, language), m.usual ? usualText(k, m.usual) : null].filter(Boolean).join(' '),
      picture: <Bars cells={m.cells} max={k === 'sleep' ? 12 : 10} color={color} height={isOpen ? 110 : 34} usual={m.usual} ticks={isOpen ? (k === 'sleep' ? scaleSleep : scaleTen) : undefined} cursor={cursor} />,
      small: (
        <>
          <span className="sky-title text-[24px] leading-none font-extrabold tabular-nums">
            {k === 'sleep' ? hours(m.mean) : <><Figure value={m.mean} digits={1} intl={intlLocale} /><span className="text-caption font-bold" style={muted}> / 10</span></>}
          </span>
          {m.usual && <span className="text-caption" style={muted}>{usualText(k, m.usual)}</span>}
        </>
      ),
      big: (
        <>
          {m.usual && <p className="text-caption" style={muted}>{t.usualLegend}</p>}
          <p className="text-control">{format(t.measureHint, { n: m.noted }, language)}</p>
        </>
      ),
      more: 'habits',
      keep: keepText(t[k], [k === 'sleep' ? format(t.keepHours, { v: hours(m.mean) }, language) : format(t.keepMean, { v: nf1.format(m.mean) }, language), m.usual && usualText(k, m.usual)]),
    })
  }
  if (v.meds) {
    const m = v.meds
    tiles.push({
      id: 'meds',
      tone: 'meds',
      title: t.meds,
      label: m.noted > 0 ? format(t.medsLabel, { n: m.taken, of: m.noted }, language) : format(t.asNeededLabel, { n: m.asNeededDays }, language),
      small:
        m.noted > 0 ? (
          <span className="flex items-center gap-2.5">
            <Ring part={m.taken} whole={m.noted} color="var(--cat-meds)" />
            <span className="sky-title text-[24px] leading-none font-extrabold tabular-nums">
              <Figure value={m.taken} intl={intlLocale} />
              <span className="text-caption font-bold" style={muted}>/{m.noted}</span>
            </span>
          </span>
        ) : (
          <span className="sky-title text-[28px] leading-none font-extrabold tabular-nums">
            <Figure value={m.asNeededDays} intl={intlLocale} />
            <span className="text-control font-bold" style={muted}> {format(t.daysUnit, { n: m.asNeededDays }, language)}</span>
          </span>
        ),
      big: (
        <p className="text-control">
          {[m.names.length ? format(t.medsEveryDay, { names: m.names.join(', ') }, language) : null, m.asNeededDays > 0 ? format(t.asNeededLabel, { n: m.asNeededDays }, language) : null].filter(Boolean).join(' ')}
        </p>
      ),
      more: 'treatments',
      keep: keepText(t.meds, [
        m.noted > 0 && format(t.keepMeds, { n: m.taken, of: m.noted }, language),
        m.asNeededDays > 0 && format(t.keepAsNeeded, { n: m.asNeededDays }, language),
        ...m.missed.map((x) => format(t.keepMissed, { name: x.name, n: x.n }, language)),
      ]),
    })
  }
  if (physio) {
    tiles.push({
      id: 'physio',
      tone: 'activity',
      title: t.physio,
      label: format(t.physioLabel, { n: physio.done, of: physio.total }, language),
      small: (
        <span className="flex items-center gap-2.5">
          <Ring part={physio.done} whole={physio.total} color="var(--cat-activity)" />
          <span className="sky-title text-[24px] leading-none font-extrabold tabular-nums">
            <Figure value={physio.done} intl={intlLocale} />
            <span className="text-caption font-bold" style={muted}>/{physio.total}</span>
          </span>
        </span>
      ),
      big: <p className="text-control">{format(t.physioHint, { n: exercises?.done ?? 0 }, language)}</p>,
    })
  }
  if (trial && !trial.over) {
    tiles.push({
      id: 'trial',
      tone: 'gentle',
      title: t.trial,
      label: format(t.trialLabel, { action: settings.leadTrial!.action, day: trial.day, of: trial.length }, language),
      small: (
        <>
          <span className="text-body font-bold leading-snug line-clamp-2">{settings.leadTrial!.action}</span>
          <span className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--dash-track)' }}>
            <span className="block h-full rounded-full dash-fill" style={{ width: `${(trial.day / trial.length) * 100}%`, background: 'var(--cat-gentle)' }} />
          </span>
          <span className="text-caption" style={muted}>{format(t.trialDay, { day: trial.day, of: trial.length }, language)}</span>
        </>
      ),
      big: (
        <div className="flex gap-1" aria-hidden>
          {trial.days.map((d) => (
            <span key={d.date} className="flex-1 h-5 rounded-md" style={{ background: d.state === 'with' ? 'var(--cat-gentle)' : d.state === 'without' ? 'var(--cat-gentle-soft)' : 'var(--dash-track)', opacity: d.state === 'future' ? 0.5 : 1 }} />
          ))}
        </div>
      ),
    })
  }
  if (v.flares) {
    const f = v.flares
    const last = f.spans.at(-1)!
    // Where the flares fell in the period, then their dates: « du 24 nov. au 9 déc. », or « en cours depuis le 3 déc. ».
    const when = f.ongoing ? format(t.flareSince, { date: short(last.start) }, language) : format(t.flareSpan, { from: short(last.start), to: short(last.end) }, language)
    tiles.push({
      id: 'flares',
      wide: true,
      tone: 'fog',
      title: t.flares,
      label: [format(t.flareDaysLabel, { n: f.days, count: f.count }, language), f.count > 1 ? format(t.flareLast, { when }, language) : when].join(' '),
      picture: <Strip cells={f.cells.map((on, i) => ({ key: base[i]?.from ?? String(i), color: on ? 'var(--cat-fog)' : 'var(--dash-track)' }))} cursor={cursor} />,
      small: (
        <span className="flex items-end justify-between gap-2 flex-wrap">
          <span className="sky-title text-[28px] leading-none font-extrabold tabular-nums">
            <Figure value={f.days} intl={intlLocale} />
            <span className="text-control font-bold" style={muted}> {format(t.flareDaysUnit, { n: f.days }, language)}</span>
          </span>
          <span className="text-caption text-right" style={muted}>
            {f.count > 1 ? `${format(t.flareCount, { n: f.count }, language)} · ${format(t.flareLast, { when }, language)}` : when}
          </span>
        </span>
      ),
      big:
        f.count > 1 ? (
          <ul className="flex flex-col gap-1 text-control">
            {f.spans.map((s) => (
              <li key={s.start}>{format(t.flareSpanLine, { from: short(s.start), to: short(s.end), n: Math.round((Date.parse(s.end) - Date.parse(s.start)) / 86_400_000) + 1 }, language)}</li>
            ))}
          </ul>
        ) : undefined,
      more: 'journal',
      keep: keepText(t.flares, [format(t.keepFlares, { n: f.days }, language), ...f.spans.map((sp) => (f.ongoing && sp === last ? format(t.flareSince, { date: short(sp.start) }, language) : format(t.flareSpan, { from: short(sp.start), to: short(sp.end) }, language)))]),
    })
  }

  if (tiles.length === 0) return <p className="text-body px-1">{t.empty}</p>

  // « Garder pour agir »: a tile's words kept for the doctor (they open « Ce que je veux aborder » in the report), or made a question
  // for the appointment already planned. Kept lines are compared as they will be stored.
  const kept = settings.dashboardKept ?? []
  const isKept = (line: string) => kept.includes(cleanLine(line))
  const question = (line: string) => cleanLine(`${line} ${t.askSuffix}`)
  const isAsked = (line: string) => !!settings.consultation?.questions.includes(question(line))
  const toggleKeep = (line: string) => void updateSettings({ dashboardKept: isKept(line) ? unkeepLine(kept, cleanLine(line)) : keepLine(kept, line) })
  const ask = (line: string) => {
    if (settings.consultation) void updateSettings({ consultation: addQuestion(settings.consultation, question(line)) })
  }
  const actionButton = (label: string, icon: ReactNode, onClick: () => void, pressed?: boolean, done?: boolean) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      disabled={done}
      className="min-h-11 px-3.5 rounded-full inline-flex items-center gap-1.5 text-control font-semibold"
      style={{ color: 'var(--color-brand)', background: pressed || done ? 'var(--dash-band)' : 'transparent', border: '1px solid var(--color-hairline)' }}
    >
      {icon}
      {label}
    </button>
  )
  const tray =
    kept.length > 0 ? (
      <section aria-labelledby="dash-tray" className="dash-open rounded-[22px] p-3.5 flex flex-col gap-2.5" style={{ background: 'var(--color-surface)', border: 'var(--card-border, 1px solid var(--color-hairline))', boxShadow: 'var(--card-shadow)' }}>
        <h2 id="dash-tray" className="text-body font-bold">{t.trayTitle}</h2>
        <ul className="flex flex-col gap-1.5">
          {kept.map((line) => (
            <li key={line} className="flex items-start gap-1">
              <span className="flex-1 text-control pt-2.5">{line}</span>
              <button type="button" onClick={() => void updateSettings({ dashboardKept: unkeepLine(kept, line) })} aria-label={format(t.trayRemove, { line }, language)} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={muted}>
                <IconX size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <p className="text-caption" style={muted}>{t.trayHint}</p>
        {nav && (
          <button type="button" onClick={nav.openReport} className="self-start min-h-11 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
            {t.trayReport}
          </button>
        )}
      </section>
    ) : null
  // Rows of two, an open tile across the page: a small tile goes up beside the first one left alone above it, and a tile still
  // alone on its row takes the whole row, as the journal's tiles do. The page follows the rows, so the reading order is the visual one.
  const rows: (typeof tiles)[] = []
  for (const tile of tiles) {
    if (tile.wide || open === tile.id) {
      rows.push([tile])
      continue
    }
    const half = rows.find((r) => r.length === 1 && !r[0]!.wide && open !== r[0]!.id)
    if (half) half.push(tile)
    else rows.push([tile])
  }
  const placed = rows.flatMap((r) => (r.length === 1 ? [{ ...r[0]!, wide: true }] : r))

  // The day picked, summed up across the tiles: what was noted that day (or the mean of the days of its cell).
  const dayLine =
    cursor !== null && base[cursor]
      ? (() => {
          const c = base[cursor]
          const parts = [
            v.pain?.cells[cursor]?.value !== undefined ? format(t.dayPain, { v: plain.format(v.pain.cells[cursor].value!) }, language) : null,
            v.measures.sleep?.cells[cursor]?.value !== undefined ? format(t.daySleep, { v: hours(v.measures.sleep.cells[cursor].value!) }, language) : null,
            v.measures.mood?.cells[cursor]?.value !== undefined ? format(t.dayMood, { v: plain.format(v.measures.mood.cells[cursor].value!) }, language) : null,
            v.measures.stress?.cells[cursor]?.value !== undefined ? format(t.dayStress, { v: plain.format(v.measures.stress.cells[cursor].value!) }, language) : null,
            v.flares?.cells[cursor] ? t.dayFlare : null,
          ].filter(Boolean)
          return { title: cellDate(cursor), text: parts.length ? parts.join(' · ') : t.dayNothing, grouped: c.from !== c.to }
        })()
      : null

  return (
    <div className="flex flex-col gap-2.5">
      {nav && (
        <button type="button" onClick={() => setShowTo(true)} aria-haspopup="dialog" className="self-end min-h-11 px-1 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
          {t.showTo}
        </button>
      )}
      {showTo && nav && (
        <ShowToSheet
          carers={carerPages(settings, earlyAccess)}
          onClose={() => setShowTo(false)}
          onPick={(c) => {
            setShowTo(false)
            if (c === 'doctor') nav.openReport()
            else if (c !== 'stranger') nav.openCarer(c)
          }}
        />
      )}
      {findingsCard}
      {dayLine ? (
        <div className="sticky z-10 rounded-2xl px-2 py-1.5 flex items-center gap-1 dash-open" style={{ top: 'calc(env(safe-area-inset-top) + 4.25rem)', background: 'var(--color-surface)', boxShadow: 'var(--card-shadow)', border: 'var(--card-border, 1px solid var(--color-hairline))' }}>
          <button type="button" onClick={() => setCursor(Math.max(0, cursor! - 1))} disabled={cursor === 0} aria-label={t.dayPrev} className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 disabled:opacity-30" style={{ color: 'var(--color-brand)' }}>
            <IconChevronLeft size={20} aria-hidden />
          </button>
          <p className="flex-1 min-w-0 text-control leading-snug" aria-live="polite">
            <b className="first-letter:uppercase inline-block">{dayLine.title}</b>
            {dayLine.grouped && <span style={muted}> {t.dayMean}</span>}
            <br />
            <span>{dayLine.text}</span>
          </p>
          <button type="button" onClick={() => setCursor(Math.min(n - 1, cursor! + 1))} disabled={cursor === n - 1} aria-label={t.dayNext} className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 disabled:opacity-30" style={{ color: 'var(--color-brand)' }}>
            <IconChevronRight size={20} aria-hidden />
          </button>
          <button type="button" onClick={() => setCursor(null)} aria-label={t.dayClose} className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={muted}>
            <IconX size={18} aria-hidden />
          </button>
        </div>
      ) : (
        n > 1 && <p className="text-caption px-1" style={muted}>{t.scrubHint}</p>
      )}
      <div className="grid grid-cols-2 gap-2.5" key={days ?? 'all'}>
        {placed.map((tile, i) => {
          const isOpen = open === tile.id
          return (
            <section
              key={tile.id}
              id={`dash-${tile.id}`}
              className={`dash-tile rounded-[22px] p-3.5 flex flex-col gap-2 ${tile.wide || isOpen ? 'col-span-2' : ''}`}
              style={{ background: 'var(--color-surface)', border: 'var(--card-border, 1px solid var(--color-hairline))', boxShadow: 'var(--card-shadow)', animationDelay: `${i * 70}ms`, '--vt': `dash-${tile.id}` } as CSSProperties}
            >
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : tile.id)} className="flex flex-col gap-2 text-left w-full">
                <span className="flex items-center justify-between gap-2 text-caption font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: `var(--cat-${tile.tone})` }} aria-hidden />
                    {tile.title}
                  </span>
                  <IconChevronDown size={16} aria-hidden className="transition-transform duration-300" style={{ ...muted, transform: isOpen ? 'rotate(180deg)' : undefined }} />
                </span>
                <span className="sr-only">{tile.label}</span>
                <span className="flex flex-col gap-1" aria-hidden>
                  {tile.small}
                </span>
              </button>
              {tile.picture && n > 0 && (
                <ScrubArea n={n} scrub={scrub}>
                  {tile.picture}
                  {axis(!(tile.wide || isOpen))}
                </ScrubArea>
              )}
              {isOpen && (
                <div className="dash-open flex flex-col gap-2.5 pt-1">
                  {tile.big}
                  {tile.keep && (
                    <div className="flex flex-wrap gap-2">
                      {actionButton(isKept(tile.keep) ? t.kept : t.keep, isKept(tile.keep) ? <IconBookmarkFilled size={17} aria-hidden /> : <IconBookmark size={17} aria-hidden />, () => toggleKeep(tile.keep!), isKept(tile.keep))}
                      {settings.consultation &&
                        actionButton(isAsked(tile.keep) ? t.asked : t.ask, isAsked(tile.keep) ? <IconCheck size={17} aria-hidden /> : <IconMessageQuestion size={17} aria-hidden />, () => ask(tile.keep!), undefined, isAsked(tile.keep))}
                    </div>
                  )}
                  {tile.more && (
                    <button type="button" onClick={() => onOpen(tile.more === 'journal' ? null : (tile.more as Detail))} className="self-start min-h-11 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
                      {tile.more === 'journal' ? t.moreJournal : tile.more === 'treatments' ? t.moreTreatments : t.moreHabits}
                    </button>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
      {tray}
    </div>
  )
}
