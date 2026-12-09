import { format as formatDate } from 'date-fns'
import { updateSettings } from '../../db'
import type { PhysioHome } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { homeGoalParts, type HomeReading } from '../../lib/physio'
import { PainCell } from './PainCell'

const EMPTY = 'var(--chip-bg, var(--color-surface-raised))'

/** One dot per time planned, or done when more: full, half for a day in part, empty. */
function Dots({ done, slots }: { done: number; slots: number }) {
  return (
    <span className="flex flex-wrap gap-1.5" aria-hidden>
      {Array.from({ length: slots }, (_, i) => {
        const fill = Math.max(0, Math.min(1, done - i))
        return (
          <span
            key={i}
            className="w-3.5 h-3.5 rounded-full"
            style={{ background: fill >= 1 ? 'var(--physio-accent)' : fill > 0 ? `linear-gradient(90deg, var(--physio-accent) 50%, ${EMPTY} 50%)` : EMPTY }}
          />
        )
      })}
    </span>
  )
}

/**
 * On « Pour ton kiné », while « Ton programme à la maison » runs: a sentence on the pain since the end of the series (when there was one), the
 * exercises a week on average, then one line per week (the exercises as dots against those planned, the week's mean pain), the end of the
 * series first as a landmark. Everything as noted; the physio judges. « Garder pour mon médecin » puts the same reading in the doctor's report.
 */
export function PhysioHomeWeeks({ reading, home }: { reading: HomeReading; home: PhysioHome }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { dateFnsLocale, intlLocale } = useLocale()
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 })
  const day = (d: string) => formatDate(new Date(d + 'T00:00:00'), 'd MMM', { locale: dateFnsLocale })
  const { perWeek, reference, way } = reading
  const headline = way ? t.homeReadWay[way] : reading.pain !== null ? format(t.homeReadPain, { v: nf.format(reading.pain) }, language) : t.homeReadFirst
  const exercises =
    reading.perWeekDone === null ? '' : perWeek ? format(t.homeReadExercises, { v: nf.format(reading.perWeekDone), n: perWeek }, language) : format(t.homeReadExercisesNoPlan, { v: nf.format(reading.perWeekDone) }, language)
  // As many dots as planned, more when more were done.
  const slots = (done: number) => Math.max(perWeek ?? 1, Math.ceil(done))
  const grid = 'grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-x-3'

  return (
    <section aria-labelledby="physio-home-weeks" className="physio-bg rounded-[var(--radius-card)] p-4 flex flex-col gap-3" style={{ border: 'var(--card-border, 1px solid var(--color-hairline))' }}>
      <div>
        <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
          {format(t.homeReadSince, { date: day(reading.start) }, language)}
        </p>
        <h2 id="physio-home-weeks" className="text-heading font-bold">
          {headline}
        </h2>
        {exercises && <p className="text-control mt-1">{exercises}</p>}
        {reading.part && (
          <p className="text-control mt-1">
            {format(t.partRead, { days: reading.part.days, list: reading.part.skipped.map((x) => format(t.partReadItem, { text: x.text, n: x.n }, language)).join(', ') }, language)}
          </p>
        )}
      </div>
      <ul className="flex flex-col">
        <li className={`${grid} pb-1`} aria-hidden>
          <span />
          <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
            {perWeek ? format(t.homeReadColPlanned, { n: perWeek }, language) : t.homeReadCol}
          </span>
          <span className="text-caption min-w-8 text-center whitespace-nowrap" style={{ color: 'var(--color-ink-muted)' }}>
            {t.homeReadColPain}
          </span>
        </li>
        {reference && (
          <li className={`${grid} min-h-11`} aria-label={format(t.homeReadRefLabel, { date: day(reference.end), pain: nf.format(reference.mean) }, language)}>
            <span className="text-control font-semibold">{t.homeReadRef}</span>
            <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {day(reference.end)}
            </span>
            <span className="min-w-8 flex justify-center">
              <PainCell v={reference.mean} label={nf.format(reference.mean)} />
            </span>
          </li>
        )}
        {reading.weeks.map((w) => {
          const label = w.current ? t.homeReadCurrent : format(t.homeReadWeek, { date: day(w.start) }, language)
          const pain = w.pain === null ? undefined : Math.round(w.pain * 10) / 10
          return (
            <li
              key={w.start}
              className={`${grid} min-h-11`}
              style={{ borderTop: '1px solid var(--color-hairline)' }}
              aria-label={format(perWeek ? t.homeReadRowLabel : t.homeReadRowLabelNoPlan, { week: label, done: nf.format(w.done), n: perWeek ?? 0, pain: pain === undefined ? '–' : nf.format(pain) }, language)}
            >
              <span className="text-control">{label}</span>
              <Dots done={w.done} slots={slots(w.done)} />
              <span className="min-w-8 flex justify-center">
                <PainCell v={pain} label={pain === undefined ? undefined : nf.format(pain)} />
              </span>
            </li>
          )
        })}
      </ul>
      {reading.goals.length > 0 && (
        <div className="flex flex-col gap-1 pt-3" style={{ borderTop: '1px solid var(--color-hairline)' }}>
          <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
            {format(t.goalEyebrow, { n: reading.goals.length }, language)}
          </p>
          {reading.goals.map((g) => {
            const { end, endAt, points } = homeGoalParts(g)
            const list = [end === null ? '' : format(endAt === 'end' ? t.homeGoalEnd : t.homeGoalSession, { v: end }, language), ...points.map((p) => format(t.homeGoalPoint, { v: p.value, date: day(p.date) }, language))].filter(Boolean).join(', ').replace(/\.$/, '')
            return (
              <p key={g.goal.id} className="text-control">
                {format(t.homeGoalLine, { text: g.goal.text, list }, language)}
              </p>
            )
          })}
          <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
            {t.homeGoalScale}
          </p>
        </div>
      )}
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {t.homeReadHint}
      </p>
      <div>
        <button type="button" aria-pressed={!!home.kept} onClick={() => void updateSettings({ physioHome: home.kept ? unkept(home) : { ...home, kept: true } })} className="btn-secondary">
          {home.kept ? `✓ ${t.resultKept}` : t.resultKeep}
        </button>
      </div>
    </section>
  )
}

function unkept(home: PhysioHome): PhysioHome {
  const { kept: _kept, ...rest } = home
  return rest
}
