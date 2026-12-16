import { format as formatDate } from 'date-fns'
import { IconBolt, IconMoodSmile, IconMoon, type Icon } from '@tabler/icons-react'
import type { LoggedEntry } from '../../db/types'
import { format, useLocale, useTranslation } from '../../i18n'
import { dashboardView, type Cell, type DashboardMeasure, type Usual } from '../../lib/dashboard'
import { todayISO } from '../../lib/dates'

const muted = { color: 'var(--color-ink-muted)' }
const MEASURES: { key: DashboardMeasure; icon: Icon }[] = [
  { key: 'sleep', icon: IconMoon },
  { key: 'mood', icon: IconMoodSmile },
  { key: 'stress', icon: IconBolt },
]
const HEIGHT = 110

/**
 * « Mes mesures », a page of the journal's reading: the sleep, the mood and the stress over the period, one card each, one bar per day
 * (two days or more per bar past 45). Each says where it sits « en général » and draws « ton habitude » (the middle half of the 3 months
 * before) as a pale band; the bars out of it are brighter. A day without the measure is a short grey line. Only what was noted.
 */
export function MeasuresCards({ entries, days }: { entries: LoggedEntry[]; days: number | null }) {
  const i18n = useTranslation()
  const t = i18n.measures
  const { intlLocale, language, dateFnsLocale } = useLocale()
  const today = todayISO()
  const v = dashboardView({ entries, today, days })
  const nf1 = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
  const plain = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 })
  const hours = (h: number) => {
    const q = Math.round(h * 4) / 4
    const m = Math.round((q % 1) * 60)
    return m ? format(i18n.standsOut.hours, { h: Math.floor(q), m: String(m).padStart(2, '0') }, language) : format(i18n.standsOut.hoursWhole, { h: Math.floor(q) }, language)
  }
  const usualText = (k: DashboardMeasure, u: Usual) =>
    format(i18n.standsOut.usual, { range: format(i18n.standsOut.range, k === 'sleep' ? { low: hours(u.low), high: hours(u.high) } : { low: plain.format(u.low), high: plain.format(u.high) }, language) }, language)
  const short = (iso: string) => formatDate(new Date(iso + 'T00:00:00'), 'd MMM', { locale: dateFnsLocale })
  const shown = MEASURES.filter((m) => v.measures[m.key])

  if (shown.length === 0)
    return (
      <div className="rounded-[var(--radius-card)] p-4" style={{ background: 'var(--color-surface)', boxShadow: 'var(--card-shadow)', border: 'var(--card-border, none)' }}>
        <p className="text-control" style={muted}>{t.empty}</p>
      </div>
    )

  return (
    <>
      {shown.map(({ key, icon: I }) => {
        const m = v.measures[key]!
        const max = key === 'sleep' ? 12 : 10
        const ticks = key === 'sleep' ? [4, 8, 12].map((at) => ({ at, label: `${at} h` })) : [5, 10].map((at) => ({ at, label: String(at) }))
        const mean = key === 'sleep' ? format(t.meanSleep, { v: hours(m.mean) }, language) : format(t.meanLevel, { v: nf1.format(m.mean) }, language)
        return (
          <section key={key} aria-labelledby={`measure-${key}`} className="rounded-[var(--radius-card)] p-4 flex flex-col gap-2" style={{ background: 'var(--color-surface)', boxShadow: 'var(--card-shadow)', border: 'var(--card-border, none)' }}>
            <h2 id={`measure-${key}`} className="flex items-center gap-2 text-body font-bold">
              <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: `var(--cat-${key}-soft)`, color: `var(--cat-${key})` }} aria-hidden>
                <I size={17} stroke={1.9} />
              </span>
              {t[key]}
            </h2>
            <p className="text-control">
              <b>{mean}</b>
              {m.usual && <span style={muted}> · {usualText(key, m.usual)}</span>}
            </p>
            <Bars cells={m.cells} max={max} color={`var(--cat-${key})`} usual={m.usual} ticks={ticks} />
            <Axis cells={m.cells} day={short} today={today} todayLabel={t.today} />
            <p className="text-caption" style={muted}>{format(t.noted, { n: m.noted }, language)}</p>
          </section>
        )
      })}
      {shown.some((m) => v.measures[m.key]?.usual) && <p className="text-caption px-1" style={muted}>{t.legend}</p>}
    </>
  )
}

/** The first, middle and last day under a chart: « 10 nov. … 25 nov. … auj. ». */
function Axis({ cells, day, today, todayLabel }: { cells: Cell[]; day: (iso: string) => string; today: string; todayLabel: string }) {
  const first = cells[0]
  const last = cells.at(-1)
  if (!first || !last) return null
  const mid = cells.length >= 14 ? cells[Math.floor(cells.length / 2)] : undefined
  return (
    <div className="flex justify-between text-caption leading-none pl-[2.875rem] tabular-nums" style={muted} aria-hidden>
      <span>{day(first.from)}</span>
      {mid && <span>{day(mid.from)}</span>}
      <span>{last.to === today ? todayLabel : day(last.to)}</span>
    </div>
  )
}

/** The cells as bars over 0 to `max`, the scale on the left; « ton habitude » as a pale band behind, the bars inside it softer. */
function Bars({ cells, max, color, usual, ticks }: { cells: Cell[]; max: number; color: string; usual: Usual | null; ticks: { at: number; label: string }[] }) {
  const w = 100 / cells.length
  const y = (v: number) => HEIGHT - (Math.min(v, max) / max) * HEIGHT
  return (
    <div className="flex gap-1.5 mt-2">
      <div className="relative w-10 shrink-0 text-caption tabular-nums whitespace-nowrap" style={{ ...muted, height: HEIGHT }} aria-hidden>
        {ticks.map((tk) => (
          <span key={tk.at} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: y(tk.at) }}>
            {tk.label}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className="flex-1 min-w-0 block overflow-visible" style={{ height: HEIGHT }} aria-hidden>
        {ticks.map((tk) => <line key={tk.at} x1={0} x2={100} y1={y(tk.at)} y2={y(tk.at)} stroke="var(--color-hairline)" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
        {usual && <rect x={0} width={100} y={y(usual.high)} height={Math.max(2, y(usual.low) - y(usual.high))} rx={2} fill="var(--measure-band)" />}
        {cells.map((c, i) => {
          if (c.value === undefined) return <rect key={c.from} x={i * w + w * 0.15} y={HEIGHT - 2} width={w * 0.7} height={2} rx={1} fill="var(--measure-track)" />
          const inUsual = usual && c.value >= usual.low && c.value <= usual.high
          const h = Math.max(3, HEIGHT - y(c.value))
          return <rect key={c.from} x={i * w + w * 0.15} width={w * 0.7} y={HEIGHT - h} height={h} rx={Math.min(2, w * 0.3)} fill={color} opacity={inUsual ? 0.55 : 1} className="measure-bar" style={{ animationDelay: `${120 + i * (500 / cells.length)}ms` }} />
        })}
      </svg>
    </div>
  )
}
