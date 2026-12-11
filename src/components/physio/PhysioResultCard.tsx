// The end of a physio series, « l’anneau plein ». On « Pour ton kiné », the whole result: the ring of its sessions closed around the
// figure, one sentence, the series day by day as a curve, the pain of its first days against its last ones, the exercises and the reasons
// for the days without, then what the person notes on it (« Et maintenant ? » for each goal, a question for the doctor, « Garder »). On the
// day's page, for a week, a short card in its place: the sentence, the two figures, what is left to note, and the way to the whole result.
// Described, never judged; the caveat always comes with the whole result.
import { useEffect, useRef, useState } from 'react'
import { format as formatDate } from 'date-fns'
import { IconStretching } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import type { PhysioSeries } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { colorForPainValue } from '../../lib/painWeather'
import { MAX_SERIES_QUESTION, resultLeft, seriesQuestions, type GoalTrack, type SeriesResult, type SeriesWay } from '../../lib/physio'
import { cleanLine, kindOf, MAX_QUESTIONS } from '../../lib/consultation'
import { useSettings } from '../../hooks/useSettings'
import { Slider } from '../ui/Slider'

/** Where the short card is on the day's page, for the line under the title to bring it into view. */
export const PHYSIO_RESULT_ID = 'physio-result'

const EMPTY = 'var(--chip-bg, var(--color-surface-raised))'
const inkOn = (v: number) => (v >= 5.5 ? '#ffffff' : '#1f1d44')

/** The series' sessions as a closed ring, the figure in the middle. */
function FullRing({ total, size = 76 }: { total: number; size?: number }) {
  const stroke = 6
  const r = size / 2 - stroke
  const c = 2 * Math.PI * r
  const step = c / total
  const gap = total > 12 ? 2 : 3
  return (
    <span className="relative grid place-items-center shrink-0" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        {Array.from({ length: total }, (_, i) => (
          <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--physio-accent)" strokeWidth={stroke} strokeDasharray={`${Math.max(step - gap, 1)} ${c}`} strokeDashoffset={-step * i} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        ))}
      </svg>
      <IconStretching size={30} style={{ color: 'var(--physio-accent)' }} />
    </span>
  )
}

/** A mean pain in its weather colour; a dash when there are too few days. */
function Pill({ v, text }: { v: number | null; text: string }) {
  return (
    <span className="inline-grid place-items-center min-w-10 h-[30px] px-1.5 rounded-[9px] font-extrabold tabular-nums" style={{ background: v === null ? EMPTY : colorForPainValue(v), color: v === null ? 'var(--color-ink-muted)' : inkOn(v) }}>
      {v === null ? '–' : text}
    </span>
  )
}

/** The series day by day: a bar per day noted, in its weather colour; a dot under each session; the two means as dotted lines. */
function SeriesCurve({ result, nf }: { result: SeriesResult; nf: (v: number) => string }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = 150
  const pad = 6
  const base = H - 14
  const top = 16
  const n = result.days.length
  const x = (i: number) => pad + (n > 1 ? (i * (width - 2 * pad)) / (n - 1) : (width - 2 * pad) / 2)
  const y = (p: number) => base - (p / 10) * (base - top)
  const bar = Math.max(2, Math.min(7, (width - 2 * pad) / n - 2))
  const mean = (m: number | null, from: number, to: number, end: 'start' | 'end') =>
    m === null ? null : (
      <g>
        <line x1={x(from)} x2={x(to)} y1={y(m)} y2={y(m)} stroke="var(--color-ink)" strokeWidth={2} strokeDasharray="4 3" />
        <text x={end === 'start' ? x(from) : x(to)} y={y(m) - 5} textAnchor={end} fontSize={11} fontWeight={700} fill="var(--color-ink)">
          {nf(m)}
        </text>
      </g>
    )
  return (
    <div ref={box} className="relative" style={{ height: H }}>
      {width > 0 && (
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} aria-hidden className="absolute inset-0">
          <line x1={pad} x2={width - pad} y1={base} y2={base} stroke="var(--color-hairline)" strokeWidth={1.5} />
          {result.days.map((d, i) => (d.pain === undefined ? null : <rect key={d.date} x={x(i) - bar / 2} y={y(d.pain)} width={bar} height={Math.max(base - y(d.pain), 2)} rx={bar / 2} fill={colorForPainValue(d.pain)} opacity={0.9} />))}
          {mean(result.first.mean, 0, result.window - 1, 'start')}
          {mean(result.last.mean, n - result.window, n - 1, 'end')}
          {result.days.map((d, i) => (d.session ? <circle key={d.date} cx={x(i)} cy={base + 8} r={3.4} fill="var(--physio-accent)" /> : null))}
        </svg>
      )}
    </div>
  )
}

const lowerFirst = (s: string) => s.charAt(0).toLocaleLowerCase() + s.slice(1)

/**
 * « Une question pour ton médecin ? » under the result on the day's page: questions that follow the result and the first goal, or one in the
 * person's words. Picking one keeps the result for the doctor with it (it goes in the report's physio block); when an appointment with a
 * doctor is noted, it is added to its questions too (the report then shows it once, with them). Touched again, it goes from both.
 */
function QuestionBlock({ series, way }: { series: PhysioSeries; way: SeriesWay }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const settings = useSettings()
  const options = seriesQuestions(way, settings.physioGoals).map((q) => (q.key === 'goal' ? format(t.questionOptions.goal, { goal: lowerFirst(q.goal) }, language) : t.questionOptions[q.key]))
  const current = series.question
  const custom = current && !options.includes(current) ? current : ''
  const [draft, setDraft] = useState(custom)
  const c = settings.consultation
  const doctor = c && kindOf(c) !== 'kine' ? c : undefined
  const choose = (q: string | undefined) => {
    const clean = q ? cleanLine(q, MAX_SERIES_QUESTION) : ''
    let consultation = doctor
    if (doctor) {
      let questions = current ? doctor.questions.filter((x) => x !== current) : doctor.questions
      if (clean && !questions.includes(clean) && questions.length < MAX_QUESTIONS) questions = [...questions, clean]
      consultation = { ...doctor, questions }
    }
    const { question: _old, ...rest } = series
    void updateSettings({ physioSeries: clean ? { ...rest, kept: true, question: clean } : rest, ...(consultation ? { consultation } : {}) })
  }
  const commitDraft = () => {
    const text = cleanLine(draft, MAX_SERIES_QUESTION)
    if (text ? text !== current : !!custom) choose(text || undefined)
  }
  return (
    <div className="flex flex-col gap-2 pt-3" style={{ borderTop: '1px solid var(--color-hairline)' }}>
      <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
        {t.questionTitle}
      </p>
      <div role="group" aria-label={t.questionTitle} className="flex flex-col gap-2">
        {options.map((q) => {
          const on = current === q
          return (
            <button
              key={q}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setDraft('')
                choose(on ? undefined : q)
              }}
              className={`rounded-[14px] px-3 py-2.5 text-left text-control min-h-11${on ? ' font-semibold' : ''}`}
              style={{ background: 'var(--color-surface)', boxShadow: on ? 'inset 0 0 0 2px var(--color-brand)' : 'inset 0 0 0 1px var(--color-hairline)' }}
            >
              {on && <span aria-hidden style={{ color: 'var(--physio-accent)' }}>✓ </span>}
              {q}
            </button>
          )
        })}
      </div>
      <input
        value={draft}
        maxLength={MAX_SERIES_QUESTION}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commitDraft()
          }
        }}
        placeholder={t.questionOwn}
        aria-label={t.questionOwn}
        className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none"
        style={{ background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }}
      />
      {current && (
        <p className="text-caption" role="status" style={{ color: 'var(--color-ink-muted)' }}>
          {doctor ? format(t.questionWithAppointment, { date: formatDate(new Date(doctor.date + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale }) }, language) : t.questionKept}
        </p>
      )}
    </div>
  )
}

/** A goal's first rating and its last, as two soft squares: the numbers only, no comment. */
function GoalRow({ track, t }: { track: GoalTrack; t: { goalFirst: string; goalNow: string } }) {
  const first = track.points[0]?.value
  const cell = 'inline-grid place-items-center w-10 h-[30px] rounded-[9px] font-extrabold tabular-nums'
  return (
    <span className="flex items-center gap-2 flex-wrap">
      {first !== undefined && (
        <>
          <span className={cell} style={{ background: 'var(--physio-soft)', color: 'var(--physio-accent)' }}>{first}</span>
          <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>{t.goalFirst}</span>
          <span aria-hidden>→</span>
        </>
      )}
      <span className={cell} style={{ background: 'var(--physio-accent)', color: 'var(--color-surface)' }}>{track.end}</span>
      <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>{t.goalNow}</span>
    </span>
  )
}

export function PhysioResultCard({ result, series, goals = [] }: { result: SeriesResult; series: PhysioSeries; /** The person's goals: their first and last rating, and « Et maintenant ? » to set. */ goals?: GoalTrack[] }) {
  const i18n = useTranslation()
  const t = i18n.physio
  const language = useLanguage()
  const { dateFnsLocale, intlLocale } = useLocale()
  const nf = (v: number) => new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(v)
  const short = (iso: string) => formatDate(new Date(iso + 'T00:00:00'), 'd MMM', { locale: dateFnsLocale }).replace('.', '')
  const [start, word] = t.resultLines[result.way]
  const after = result.way === 'higher' ? t.resultHigher : result.way === 'few' ? t.resultFew : ''
  const ex = result.exercises
  const exText = ex
    ? (ex.count.planned ? format(t.exercisesDone, { done: nf(ex.count.done).replace(/[,.]0$/, ''), planned: ex.count.planned }, language) : format(t.exercisesDoneNoPlan, { done: nf(ex.count.done).replace(/[,.]0$/, '') }, language)) +
      (ex.count.part ? format(t.exercisesPart, { n: ex.count.part }, language) : '') +
      (ex.count.gentle ? format(t.exercisesGentle, { n: ex.count.gentle }, language) : '')
    : null
  const reasons = result.reasons.map((r) => format(t.exercisesReason, { reason: t.reasons[r.reason].toLocaleLowerCase(), n: r.n }, language)).join(', ')
  const kept = !!series.kept
  const row = 'flex gap-2.5 items-baseline pt-2 border-t first:border-t-0 first:pt-0'
  const key = 'w-[84px] shrink-0 text-caption font-bold'

  return (
    <section aria-label={`${start} ${word}`} className="physio-bg rounded-[var(--radius-card)] p-4 flex flex-col gap-3 scroll-mt-24">
      <div className="flex items-center gap-3.5">
        <FullRing total={result.total} />
        <div className="min-w-0">
          <span className="block text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
            {format(t.resultEyebrow, { total: result.total, from: short(result.start), to: short(result.end) }, language)}
          </span>
          <h2 className="section-title text-heading font-extrabold leading-tight" style={{ textWrap: 'balance' }}>
            {start} <span className="physio-word">{word}</span>
          </h2>
        </div>
      </div>
      {after && <p className="text-control">{after}</p>}
      <div role="img" aria-label={format(t.resultCurve, { first: result.first.mean === null ? t.resultUnknown : nf(result.first.mean), last: result.last.mean === null ? t.resultUnknown : nf(result.last.mean) }, language)}>
        <SeriesCurve result={result} nf={nf} />
        <div className="flex justify-between gap-2 text-caption mt-1" style={{ color: 'var(--color-ink-muted)' }}>
          <span>
            <span style={{ color: 'var(--physio-accent)' }} aria-hidden>
              ●
            </span>{' '}
            {t.resultSession}
          </span>
          <span>{format(t.resultMean, { n: result.window }, language)}</span>
        </div>
      </div>
      <ul className="flex flex-col gap-2 text-control" style={{ borderColor: 'var(--color-hairline)' }}>
        <li className={row} style={{ borderColor: 'var(--color-hairline)' }}>
          <span className={key} style={{ color: 'var(--color-ink-muted)' }}>
            {t.resultPain}
          </span>
          <span className="flex items-center gap-2 flex-wrap">
            <Pill v={result.first.mean} text={result.first.mean === null ? '' : nf(result.first.mean)} />
            <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {format(t.resultFirst, { n: result.window }, language)}
            </span>
            <span aria-hidden>→</span>
            <Pill v={result.last.mean} text={result.last.mean === null ? '' : nf(result.last.mean)} />
            <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {format(t.resultLast, { n: result.window }, language)}
            </span>
          </span>
        </li>
        {exText && (
          <li className={row} style={{ borderColor: 'var(--color-hairline)' }}>
            <span className={key} style={{ color: 'var(--color-ink-muted)' }}>
              {t.resultExercises}
            </span>
            <span>{exText}</span>
          </li>
        )}
        {reasons && (
          <li className={row} style={{ borderColor: 'var(--color-hairline)' }}>
            <span className={key} style={{ color: 'var(--color-ink-muted)' }}>
              {t.resultWithout}
            </span>
            <span>{reasons}</span>
          </li>
        )}
      </ul>
      {goals.length > 0 && (
        <div className="flex flex-col gap-3 pt-3" style={{ borderTop: '1px solid var(--color-hairline)' }}>
          <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
            {t.goalEndQuestion}
          </p>
          {goals.map((g) => (
            <div key={g.goal.id} className="flex flex-col gap-2">
              <Slider label={g.goal.text} value={g.end} onChange={(v) => void updateSettings({ physioSeries: { ...series, goalsEnd: { ...series.goalsEnd, [g.goal.id]: v } } })} endLabels={t.goalEnds} accent="var(--physio-accent)" />
              {g.end !== undefined && <GoalRow track={g} t={t} />}
            </div>
          ))}
        </div>
      )}
      <QuestionBlock series={series} way={result.way} />
      <p className="text-caption rounded-[14px] px-3 py-2.5" style={{ background: EMPTY, color: 'var(--color-ink-muted)' }}>
        {t.resultCaveat}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={kept} onClick={() => void updateSettings({ physioSeries: kept ? unkept(series) : { ...series, kept: true } })} className="btn-secondary">
          {kept ? `✓ ${t.resultKept}` : t.resultKeep}
        </button>
      </div>
    </section>
  )
}

/**
 * The end of a series on the day's page, for a week: the ring, one sentence, the pain at the start and at the end, what is left to note on
 * the result, and the way to the whole result on « Pour ton kiné ». It takes the place of the line under the title.
 */
export function PhysioResultShort({ result, series, goals, therapist, onOpen }: { result: SeriesResult; series: PhysioSeries; goals: GoalTrack[]; therapist?: string; onOpen: () => void }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { intlLocale } = useLocale()
  const nf = (v: number) => new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(v)
  const [start, word] = t.resultShortLines[result.way]
  const eyebrow = therapist ? format(t.bannerEyebrowWith, { name: therapist }, language) : t.bannerEyebrow
  const left = resultLeft(series, goals)
  const todo = [left.goals > 0 ? format(t.resultShortGoals, { n: left.goals }, language) : null, left.question ? t.resultShortQuestion : null].filter(Boolean)
  const compared = result.way !== 'few' && result.first.mean !== null && result.last.mean !== null
  return (
    <section id={PHYSIO_RESULT_ID} aria-label={`${eyebrow}. ${start} ${word}`} className="physio-bg rounded-[var(--radius-card)] p-3.5 flex flex-col gap-2.5 scroll-mt-24">
      <div className="flex items-center gap-3">
        <FullRing total={result.total} size={52} />
        <div className="min-w-0">
          <span className="block text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
            {eyebrow}
          </span>
          <h2 className="section-title text-heading font-extrabold leading-tight" style={{ textWrap: 'balance' }}>
            {start} <span className="physio-word">{word}</span>
          </h2>
        </div>
      </div>
      {compared && (
        <p className="flex items-center gap-2 flex-wrap text-control">
          <span className="sr-only">{format(t.resultShortPain, { first: nf(result.first.mean!), last: nf(result.last.mean!) }, language)}</span>
          <span className="contents" aria-hidden>
            <span className="text-caption font-bold w-[64px]" style={{ color: 'var(--color-ink-muted)' }}>
              {t.resultPain}
            </span>
            <Pill v={result.first.mean} text={nf(result.first.mean!)} />
            <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {t.goalFirst}
            </span>
            <span>→</span>
            <Pill v={result.last.mean} text={nf(result.last.mean!)} />
            <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {t.resultShortEnd}
            </span>
          </span>
        </p>
      )}
      {todo.length > 0 && <p className="text-caption">{format(t.resultShortTodo, { what: todo.join(', ') }, language)}</p>}
      <button type="button" onClick={onOpen} className="btn-primary self-start">
        {t.bannerResult}
      </button>
    </section>
  )
}

/** The series without what was kept for the doctor (the result and its question): the rest, such as the goals' last ratings, stays. */
function unkept(series: PhysioSeries): PhysioSeries {
  const { kept: _kept, question: _question, ...rest } = series
  return rest
}
