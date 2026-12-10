import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { IconChevronDown } from '@tabler/icons-react'
import type { FlareEpisode } from '../../lib/flares'
import type { LoggedEntry, Medication, Settings } from '../../db/types'
import { format, useLocale, useTranslation } from '../../i18n'
import { colorForPainValue } from '../../lib/painWeather'
import { dashboardView, type Cell, type DashboardMeasure } from '../../lib/dashboard'
import { physioActive, seriesProgress, sessionDates, countExercises } from '../../lib/physio'
import { trialStatus } from '../../lib/leadTrial'
import { todayISO } from '../../lib/dates'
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

/** The cells as bars, rising one after the other. `scale` is the top of the bars; `color` a colour, or one per value. */
function Bars({ cells, scale, color, height = 44 }: { cells: Cell[]; scale: number; color: string | ((v: number) => string); height?: number }) {
  const w = 100 / cells.length
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full block" style={{ height }} aria-hidden>
      {cells.map((c, i) =>
        c.value === undefined ? (
          <rect key={c.from} x={i * w + w * 0.15} y={height - 2} width={w * 0.7} height={2} rx={1} fill="var(--dash-track)" />
        ) : (
          <rect
            key={c.from}
            x={i * w + w * 0.15}
            width={w * 0.7}
            y={height - Math.max(3, (c.value / scale) * height)}
            height={Math.max(3, (c.value / scale) * height)}
            rx={Math.min(2, w * 0.3)}
            fill={typeof color === 'string' ? color : color(c.value)}
            className="dash-bar"
            style={{ animationDelay: `${120 + i * (500 / cells.length)}ms` }}
          />
        ),
      )}
    </svg>
  )
}

/** The pain cells as a strip of the weather's colours, sweeping in from the left. */
function Sky({ cells }: { cells: Cell[] }) {
  return (
    <div className="flex gap-[2px] h-6" aria-hidden>
      {cells.map((c, i) => (
        <span
          key={c.from}
          className="flex-1 rounded-[4px] dash-cell"
          style={{ background: c.value === undefined ? 'var(--dash-track)' : colorForPainValue(c.value), animationDelay: `${i * (450 / cells.length)}ms` }}
        />
      ))}
    </div>
  )
}

type TileId = 'pain' | 'good' | DashboardMeasure | 'meds' | 'physio' | 'trial' | 'flares'

/**
 * « Mon tableau de bord » (early access): the period of the journal in small pictures. The tiles rise in turn, their figures run up and
 * their rings fill; a tap opens a tile across the page, with its chart and the way to the page that tells more. Only what the journal holds.
 */
export function Dashboard({ entries, days, episodes, medications, settings, onOpen }: { entries: LoggedEntry[]; days: number | null; episodes: FlareEpisode[]; medications: Medication[] | undefined; settings: Settings; onOpen: (d: Detail | null) => void }) {
  const i18n = useTranslation()
  const t = i18n.dashboard
  const { intlLocale, language } = useLocale()
  const today = todayISO()
  const [open, setOpenOnly] = useState<TileId | null>(null)
  const v = dashboardView({ entries, today, days, episodes, medications, medsTracked: settings.enabledFactors.includes('medications') })
  const physio = physioActive(settings) ? seriesProgress(settings.physioSeries, sessionDates(entries, settings.pastConsultations, today), today) : null
  const exercises = physio ? countExercises(entries, v.from, today, undefined) : null
  const trial = settings.leadTrial ? trialStatus(settings.leadTrial, entries, today) : null
  const nf1 = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
  const hours = (h: number) => format(t.hours, { h: Math.floor(h), m: String(Math.round((h % 1) * 60)).padStart(2, '0') }, language)

  // A tile opens or closes with a morph of the grid (View Transitions) where it exists, at once otherwise.
  const setOpen = (id: TileId | null) => {
    if (calm() || typeof document.startViewTransition !== 'function') return setOpenOnly(id)
    const root = document.documentElement
    root.classList.add('dash-morphing')
    const tr = document.startViewTransition(() => flushSync(() => setOpenOnly(id)))
    void tr.finished.finally(() => root.classList.remove('dash-morphing'))
  }

  const tiles: { id: TileId; wide?: boolean; tone: string; title: string; picture?: ReactNode; small: ReactNode; big: ReactNode; /** The open tile shows its own, larger chart in place of the picture */ chart?: true; label: string; more?: Detail | 'journal' }[] = []

  if (v.pain) {
    const p = v.pain
    const trendText = p.trend && t.trend[p.trend]
    tiles.push({
      id: 'pain',
      wide: true,
      tone: 'pain',
      title: t.pain,
      label: format(t.painLabel, { v: nf1.format(p.mean) }, language),
      chart: true,
      picture: <Sky cells={p.cells} />,
      small: (
        <>
          <span className="flex items-end justify-between gap-2">
            <span className="sky-title text-[30px] leading-none font-extrabold tabular-nums">
              <Figure value={p.mean} digits={1} intl={intlLocale} />
              <span className="text-control font-bold" style={muted}> / 10</span>
            </span>
            {trendText && <span className="text-caption font-semibold rounded-full px-2.5 py-1" style={{ background: 'var(--dash-track)' }}>{trendText}</span>}
          </span>
        </>
      ),
      big: (
        <>
          <Bars cells={p.cells} scale={10} color={colorForPainValue} height={90} />
          <p className="text-control">
            {p.before !== null ? format(t.painBefore, { now: nf1.format(p.mean), before: nf1.format(p.before) }, language) : format(t.painMean, { v: nf1.format(p.mean), n: p.noted }, language)}
          </p>
        </>
      ),
      more: 'journal',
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
    })
  }
  for (const k of ['sleep', 'mood', 'stress'] as const) {
    const m = v.measures[k]
    if (!m) continue
    const color = `var(--cat-${k})`
    tiles.push({
      id: k,
      tone: k,
      title: t[k],
      label: k === 'sleep' ? format(t.sleepLabel, { v: hours(m.mean) }, language) : format(t.levelLabel, { what: t[k], v: nf1.format(m.mean) }, language),
      chart: true,
      picture: <Bars cells={m.cells} scale={10} color={color} height={34} />,
      small: (
        <>
          <span className="sky-title text-[24px] leading-none font-extrabold tabular-nums">
            {k === 'sleep' ? hours(m.mean) : <><Figure value={m.mean} digits={1} intl={intlLocale} /><span className="text-caption font-bold" style={muted}> / 10</span></>}
          </span>
        </>
      ),
      big: (
        <>
          <Bars cells={m.cells} scale={10} color={color} height={90} />
          <p className="text-control">{format(t.measureHint, { n: m.noted }, language)}</p>
        </>
      ),
      more: 'habits',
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
    tiles.push({
      id: 'flares',
      tone: 'fog',
      title: t.flares,
      label: format(f.ongoing ? t.flaresOngoing : t.flaresPast, { n: f.count, days: f.days }, language),
      small: (
        <>
          <span className="sky-title text-[28px] leading-none font-extrabold tabular-nums">
            <Figure value={f.days} intl={intlLocale} />
            <span className="text-control font-bold" style={muted}> {format(t.daysUnit, { n: f.days }, language)}</span>
          </span>
          <span className="text-caption" style={muted}>{f.ongoing ? t.flareNow : format(t.flareDone, { n: f.count }, language)}</span>
        </>
      ),
      big: <p className="text-control">{format(f.ongoing ? t.flaresOngoing : t.flaresPast, { n: f.count, days: f.days }, language)}</p>,
      more: 'journal',
    })
  }

  if (tiles.length === 0) return <p className="text-body px-1">{t.empty}</p>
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

  return (
    <div className="grid grid-cols-2 gap-2.5" key={days ?? 'all'}>
      {placed.map((tile, i) => {
        const isOpen = open === tile.id
        return (
          <section
            key={tile.id}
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
              <span className="flex flex-col gap-2" aria-hidden>
                {!(isOpen && tile.chart) && tile.picture}
                {tile.small}
              </span>
            </button>
            {isOpen && (
              <div className="dash-open flex flex-col gap-2.5 pt-1">
                {tile.big}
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
  )
}
