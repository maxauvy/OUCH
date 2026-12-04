import type { DailyEntry, OwnIndicator } from '../../db/types'
import { OWN_TOP, ownValueFits } from '../../lib/ownIndicators'
import { ownToShow, summarizeOwn } from '../../lib/ownSummary'
import { format, useLocale, useTranslation } from '../../i18n'
import { Card, SectionTitle } from '../ui/Card'

/** The grid shows at most this many days (the latest); the sentence counts the whole range. */
const GRID_DAYS = 90

const muted = { color: 'var(--color-ink-muted)' }

/** Journal › Mes habitudes: what the person's own indicators show over the range, each in its form. Described, never judged.
 * Nothing when the person has none, or only retired ones with no day in the range. */
export function OwnJournalCard({ list, entries }: { list: OwnIndicator[] | undefined; entries: DailyEntry[] }) {
  const t = useTranslation().ownIndicators
  const shown = ownToShow(list, entries)
  if (!shown.length) return null
  const days = [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  return (
    <Card>
      <SectionTitle>{t.journalTitle}</SectionTitle>
      <ul className="flex flex-col gap-5">
        {shown.map((o) => (
          <OwnItem key={o.id} o={o} days={days} />
        ))}
      </ul>
      <p className="text-caption mt-4" style={muted}>
        {t.journalNote}
      </p>
    </Card>
  )
}

function OwnItem({ o, days }: { o: OwnIndicator; days: DailyEntry[] }) {
  const t = useTranslation().ownIndicators
  const { language, intlLocale } = useLocale()
  const nf = (v: number) => new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 }).format(v)
  const s = summarizeOwn(o, days)
  const sentence = !s.noted
    ? t.journalNone
    : o.form === 'scale'
      ? format(t.journalScale, { v: nf(s.mean!), n: s.noted }, language)
      : o.form === 'presence'
        ? format(t.journalPresence, { d: s.little! + s.yes!, n: s.noted, a: s.little!, b: s.yes! }, language)
        : format(t.journalCount, { d: s.atLeastOnce!, n: s.noted, total: s.total! }, language)

  return (
    <li>
      <p className="text-control font-semibold">
        {o.name}
        {o.retired && (
          <span className="ml-2 text-caption font-normal" style={muted}>
            {t.retired}
          </span>
        )}
      </p>
      {o.form === 'scale' && o.low && o.high && (
        <p className="text-caption" style={muted}>
          0 {o.low} · 10 {o.high}
        </p>
      )}
      {s.noted > 0 && (o.form === 'scale' ? <ScaleLine o={o} days={days} /> : <DayGrid o={o} days={days} />)}
      <p className="text-control mt-2" style={muted}>
        {sentence}
      </p>
    </li>
  )
}

/** The values noted, with the pain dotted beside them, on the same 0–10 scale. Drawn for the eye; the sentence says it. */
function ScaleLine({ o, days }: { o: OwnIndicator; days: DailyEntry[] }) {
  const t = useTranslation().ownIndicators
  const W = 300
  const H = 72
  const n = days.length
  const x = (i: number) => (n === 1 ? W / 2 : 4 + (i * (W - 8)) / (n - 1))
  const y = (v: number) => 4 + ((10 - v) * (H - 8)) / 10
  const path = (pts: [number, number][]) => pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('')
  const pain = days.flatMap((d, i) => (d.painLevel === undefined ? [] : [[x(i), y(d.painLevel)] as [number, number]]))
  const own = days.flatMap((d, i) => {
    const v = d.own?.[o.id]
    return ownValueFits('scale', v) ? [[x(i), y(v)] as [number, number]] : []
  })
  return (
    <div aria-hidden className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" style={{ height: H }} preserveAspectRatio="none">
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--color-hairline)" vectorEffect="non-scaling-stroke" />
        <path d={path(pain)} fill="none" stroke="var(--color-ink-muted)" strokeWidth={1.2} strokeDasharray="3 4" vectorEffect="non-scaling-stroke" opacity={0.7} />
        <path d={path(own)} fill="none" stroke="var(--cat-own)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="text-caption mt-1 flex gap-3" style={muted}>
        <span>
          <i className="inline-block align-middle mr-1 rounded-full" style={{ width: 16, height: 2.5, background: 'var(--cat-own)' }} />
          {o.name}
        </span>
        <span>
          <svg width={16} height={4} className="inline-block align-middle mr-1">
            <line x1={0} x2={16} y1={2} y2={2} stroke="var(--color-ink-muted)" strokeWidth={1.5} strokeDasharray="3 3" />
          </svg>
          {t.journalPain}
        </span>
      </p>
    </div>
  )
}

/** One square per day of the journal: filled as strongly as the answer, an outline when it was not noted that day. */
function DayGrid({ o, days }: { o: OwnIndicator; days: DailyEntry[] }) {
  const top = OWN_TOP[o.form]
  return (
    <ul aria-hidden className="flex flex-wrap gap-1 mt-2">
      {days.slice(-GRID_DAYS).map((d) => {
        const v = d.own?.[o.id]
        const noted = ownValueFits(o.form, v)
        return (
          <li
            key={d.date}
            className="block rounded-[3px] box-border"
            style={{
              width: 12,
              height: 12,
              border: `1.5px solid ${noted ? 'var(--cat-own)' : 'var(--color-hairline)'}`,
              background: noted && v > 0 ? `color-mix(in srgb, var(--cat-own) ${Math.round((v / top) * 100)}%, transparent)` : 'transparent',
            }}
          />
        )
      })}
    </ul>
  )
}
