import { format as formatDate } from 'date-fns'
import { IconStretching } from '@tabler/icons-react'
import { fr as dateFr, enUS as dateEn } from 'date-fns/locale'
import type { Illness } from '../../db/types'
import { ageOn } from '../../lib/careSheet'
import { IS_DEMO } from '../../lib/demoMode'
import { AppLogo } from '../ui/AppLogo'
import { getIllnessLabel } from '../../lib/illnessNames'
import { colorForPainValue } from '../../lib/painWeather'
import { homeGoalParts, type PhysioSheet } from '../../lib/physio'
import { format, getTranslations, type Language } from '../../i18n'
import './physioSheet.css'

const INTL: Record<Language, string> = { fr: 'fr-FR', en: 'en-US' }

export interface PhysioSheetInput {
  language: Language
  today: string
  sheet: PhysioSheet
  /** The physio's name, as noted in the appointments. */
  therapist?: string
  /** Shown only when the person chose to. */
  name?: string
  birthDate?: string
  illnesses: Illness[]
  otherIllnessName?: string
  /** Shown only when the person chose to. */
  questions: string[]
}

/** A day's pain in a square of its weather colour, the figure inside (readable in greys too); the session day is ringed. */
function Cell({ v, ring = false, label }: { v?: number; ring?: boolean; label?: string }) {
  return (
    <span className={`ps-cell${ring ? ' ps-ring' : ''}`} style={{ background: v === undefined ? '#f3eef9' : colorForPainValue(v), color: v === undefined ? '#6b7480' : v >= 6 ? '#ffffff' : '#1f1d44' }}>
      {v === undefined ? '–' : (label ?? v)}
    </span>
  )
}

/**
 * « Pour ton kiné » on one A4 sheet, to print or send the physio: the pain since the last session, around the last sessions, the exercises
 * and why the days without, the person's questions, a few lines for the physio, and the series so far. In the Aube look of the doctor
 * report, always light. Nothing is read into the figures; the footer says so.
 */
export function PhysioSheetDocument({ input }: { input: PhysioSheetInput }) {
  const { language, today, sheet } = input
  const t = getTranslations(language).physio
  const locale = language === 'en' ? dateEn : dateFr
  // « le 1er décembre » in French, not « le 1 décembre ».
  const day = (iso: string, f: string) => {
    const text = formatDate(new Date(iso + 'T00:00:00'), f, { locale })
    return language === 'fr' ? text.replace(/(^|\s)1 (?=\p{L})/u, (_, before: string) => `${before}1er `) : text
  }
  const nf = (v: number) => new Intl.NumberFormat(INTL[language], { maximumFractionDigits: 1 }).format(v)
  const age = ageOn(input.birthDate, today)
  const illnesses = input.illnesses
    .map((i) => (i === 'autre' ? input.otherIllnessName?.trim() : getIllnessLabel(language, i)))
    .filter(Boolean)
    .join(', ')
  const who = [age !== null ? format(t.docAge, { n: age }, language) : '', illnesses].filter(Boolean).join(' · ')
  const s = sheet.series
  const eyebrow = input.therapist ? format(t.docFor, { name: input.therapist }, language) : t.docForAnon
  const since = sheet.session ? format(t.docSince, { date: day(sheet.session, 'EEEE d MMMM') }, language) : t.docDays
  const title = s?.today ? `${format(t.docSessionToday, { n: s.done + 1, total: s.total }, language)} · ${since.charAt(0).toLowerCase()}${since.slice(1)}` : since
  const reasons = (list: { reason: keyof typeof t.reasons; n: number }[]) => list.map((r) => format(t.exercisesReason, { reason: t.reasons[r.reason].toLocaleLowerCase(), n: r.n }, language)).join(', ')
  const ex = sheet.exercises
  const r = sheet.result
  const h = sheet.home
  // The last 5 weeks: the column of the sheet holds no more next to the end of the series.
  const homeWeeks = h?.weeks.slice(-5) ?? []

  return (
    <section className="report-page ps">
      <div className="r-running">
        <span className="r-brand">
          <AppLogo size={15} className="r-logo" />
          OUCH · {t.docRunning}
          {input.name && (
            <>
              {' · '}
              <span className="r-who">{input.name}</span>
            </>
          )}
        </span>
        <span>{format(t.docGiven, { date: day(today, 'd MMMM yyyy') }, language)}</span>
      </div>
      {IS_DEMO && <div className="r-demo">{getTranslations(language).report.demoBand}</div>}
      <div className="r-body ps-body">
      <div className="r-titlebar">
        <span className="r-pastille" style={{ width: 44, height: 44, background: '#e4f4ea', color: '#1c7a4a' }} aria-hidden>
          <IconStretching size={27} stroke={1.8} />
        </span>
        <div>
          <p className="ps-label">{eyebrow}</p>
          <h1 className="r-h1">{title}</h1>
          {who && <div className="r-sub">{who}</div>}
        </div>
      </div>

      <div className="ps-cols">
        <div className="ps-col">
          <section className="r-card">
            <h2 className="r-h2">{sheet.session ? t.docPain : t.docPainDays}</h2>
            <table className="ps-cells">
              <thead>
                <tr>
                  {sheet.days.map((d) => (
                    <th key={d.date} scope="col">
                      {d.date === sheet.session ? t.sessionMark : day(d.date, 'EEE').replace('.', '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {sheet.days.map((d) => (
                    <td key={d.date}>
                      <Cell v={d.pain} ring={d.date === sheet.session} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
            <p className="ps-small">
              {[sheet.nextDay !== undefined ? format(t.painNextDay, { v: sheet.nextDay }, language) : '', sheet.median !== null ? format(t.docMedian, { v: nf(sheet.median) }, language) : ''].filter(Boolean).join(' ')}
            </p>
          </section>
          <section className="r-card">
            <h2 className="r-h2">{t.aroundTitle}</h2>
            {sheet.around.length ? (
              <table className="ps-cells">
                <thead>
                  <tr>
                    <th scope="col" />
                    {t.aroundCols.map((c, i) => (
                      <th key={c} scope="col" className={i === 1 ? 'ps-strong' : undefined}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheet.around.map((a) => (
                    <tr key={a.date}>
                      <th scope="row">{day(a.date, 'd MMM').replace('.', '')}</th>
                      {a.pain.map((v, i) => (
                        <td key={i}>
                          <Cell v={v} ring={i === 1} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="ps-small">{t.aroundNone}</p>
            )}
          </section>
          {h && (
            <section className="r-card">
              <h2 className="r-h2">
                {t.reportHomeTitle} <span className="ps-hint">{format(t.docHomeSince, { date: day(h.start, 'd MMMM') }, language)}</span>
              </h2>
              {(h.pain !== null || h.perWeekDone !== null) && (
                <p>
                  {[
                    h.pain === null ? '' : h.way && h.reference ? format(t.reportHomePainRef, { v: nf(h.pain), ref: nf(h.reference.mean), way: t.reportHomeWays[h.way] }, language) : format(t.reportHomePain, { v: nf(h.pain) }, language),
                    h.perWeekDone === null ? '' : format(h.perWeek ? t.reportHomeExercises : t.reportHomeExercisesNoPlan, { v: nf(h.perWeekDone), n: h.perWeek ?? 0 }, language),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                </p>
              )}
              {h.part && <p>{format(t.partRead, { days: h.part.days, list: h.part.skipped.map((x) => format(t.partReadItem, { text: x.text, n: x.n }, language)).join(', ') }, language)}</p>}
              <table className="ps-cells ps-home">
                <thead>
                  <tr>
                    <td />
                    {h.reference && <th scope="col">{t.reportHomeRef}</th>}
                    {homeWeeks.map((w) => (
                      <th key={w.start} scope="col">
                        {w.current ? t.reportHomeCurrent : day(w.start, 'd MMM').replace('.', '')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">{t.reportHomeRowExercises}</th>
                    {h.reference && <td>–</td>}
                    {homeWeeks.map((w) => (
                      <td key={w.start} className="num">
                        <b>{nf(w.done)}</b>
                        {h.perWeek ? ` / ${h.perWeek}` : ''}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{t.reportHomeRowPain}</th>
                    {h.reference && (
                      <td>
                        <Cell v={h.reference.mean} label={nf(h.reference.mean)} />
                      </td>
                    )}
                    {homeWeeks.map((w) => (
                      <td key={w.start}>
                        <Cell v={w.pain ?? undefined} label={w.pain === null ? undefined : nf(w.pain)} />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
              {h.goals.map((g) => {
                const { end, endAt, points } = homeGoalParts(g)
                const list = [end === null ? '' : format(endAt === 'end' ? t.homeGoalEnd : t.homeGoalSession, { v: end }, language), ...points.map((p) => format(t.homeGoalPoint, { v: p.value, date: day(p.date, 'd MMM').replace('.', '') }, language))].filter(Boolean).join(', ')
                return <p key={g.goal.id}>{format(t.homeGoalLine, { text: g.goal.text, list }, language)}</p>
              })}
              {h.goals.length > 0 && <p className="ps-small">{t.homeGoalScale}</p>}
            </section>
          )}
        </div>

        <div className="ps-col">
          <section className="r-card tint">
            <h2 className="r-h2">{t.docExercises}</h2>
            {ex ? (
              <>
                <p className="ps-big">
                  <b>{ex.planned ? format(t.exercisesDone, { done: nf(ex.done), planned: ex.planned }, language) : format(t.docExDoneNoPlan, { done: nf(ex.done) }, language)}</b>
                  {ex.part ? format(t.exercisesPart, { n: ex.part }, language) : ''}
                  {ex.gentle ? format(t.exercisesGentle, { n: ex.gentle }, language) : ''}
                </p>
                {ex.strain > 0 && <p>{format(t.docStrain, { n: ex.strain, m: ex.done - ex.part / 2 }, language)}</p>}
                <p className="ps-small">{ex.perWeek ? format(t.docExPlan, { text: ex.text, n: ex.perWeek, date: day(ex.given, 'd MMMM') }, language) : format(t.docExGiven, { text: ex.text, date: day(ex.given, 'd MMMM') }, language)}</p>
                {ex.reasons.length > 0 && <p>{format(t.docWithout, { list: reasons(ex.reasons) }, language)}</p>}
              </>
            ) : (
              <p className="ps-small">{t.docExNone}</p>
            )}
          </section>
          {sheet.goals.length > 0 && (
            <section className="r-card">
              <h2 className="r-h2">{format(t.docGoals, { n: sheet.goals.length }, language)}</h2>
              {sheet.goals.map((g) => (
                <div key={g.goal.id} className="ps-goal">
                  <p>
                    <b>{g.goal.text}</b>
                  </p>
                  <div className="ps-spark" aria-hidden>
                    {[...g.points.map((p) => ({ k: p.date, v: p.value, end: false })), ...(g.end !== undefined ? [{ k: 'end', v: g.end, end: true }] : [])].slice(-10).map((p) => (
                      <span key={p.k}>
                        <i style={{ height: `${Math.max(p.v, 0.4) * 10}%`, background: p.end ? '#1f1d44' : '#2d6f9e' }} />
                        {p.v}
                      </span>
                    ))}
                  </div>
                  <p className="ps-sr">{[...g.points.map((p) => p.value), ...(g.end !== undefined ? [`${t.docGoalEnd} ${g.end}`] : [])].join(', ')}</p>
                </div>
              ))}
              <p className="ps-small">{t.docGoalsScale}</p>
            </section>
          )}
          {input.questions.length > 0 && (
            <section className="r-card">
              <h2 className="r-h2">{t.docQuestions}</h2>
              <ul>
                {input.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </section>
          )}
          <section className="r-card">
            <h2 className="r-h2">{t.docNotes}</h2>
            <div className="ps-line" />
            <div className="ps-line" />
            <div className="ps-line" />
          </section>
        </div>
      </div>

      {s && (
        <section className="r-card">
          <h2 className="r-h2">{r ? t.reportResultTitle : t.docSeries}</h2>
          <div className="ps-bar" aria-hidden>
            {Array.from({ length: s.total }, (_, i) => (
              <span key={i} style={{ background: i < s.done ? '#2d6f9e' : i === s.done && s.today ? '#d4502f' : '#ece5f6' }} />
            ))}
          </div>
          <p>
            {format(t.docSeriesLine, { done: Math.min(s.done, s.total), total: s.total, date: day(s.start, 'd MMMM') }, language)}
            {s.today && s.done < s.total ? t.docSeriesToday : ''}.{' '}
            {sheet.seriesExercises ? (sheet.seriesExercises.planned ? format(t.docSeriesEx, { done: nf(sheet.seriesExercises.done), planned: sheet.seriesExercises.planned }, language) : format(t.docSeriesExNoPlan, { done: nf(sheet.seriesExercises.done) }, language)) + '.' : ''}
            {sheet.seriesExercises?.reasons.length ? ` ${format(t.docWithout, { list: reasons(sheet.seriesExercises.reasons) }, language)}` : ''}
          </p>
          {r && (
            <>
              <p>{format(t.reportResult, { first: r.first.mean === null ? '–' : nf(r.first.mean), n: r.window, nFirst: r.first.n, last: r.last.mean === null ? '–' : nf(r.last.mean), nLast: r.last.n, way: t.reportResultWays[r.way] }, language)}</p>
              <p className="ps-small">{t.reportResultCaveat}</p>
            </>
          )}
        </section>
      )}

      </div>
      <div className="r-foot">
        <span>{t.docFoot}</span>
        <span className="num">1 / 1</span>
      </div>
    </section>
  )
}
