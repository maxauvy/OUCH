import { useState } from 'react'
import { format as formatDate } from 'date-fns'
import { IconStretching } from '@tabler/icons-react'
import type { DailyEntry, PhysioSkipReason, Settings } from '../../db/types'
import { PHYSIO_SKIP_REASONS } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { shiftISO } from '../../lib/dates'
import { updateSettings } from '../../db'
import { appointmentOn, EXERCISES_LABELS, exercisesDone, exercisesPart, hasSession, homeGoalAsk, isExercisesLabel, isSessionLabel, lastGoalRating, openSessions, runningExercises, SESSION_LABELS, sessionDates } from '../../lib/physio'
import { SectionTitle } from '../ui/Card'
import { Chip } from '../ui/Chip'
import { Slider } from '../ui/Slider'
import { PhysioLastSession, type LastBefore } from './PhysioLastSession'

const EMPTY = 'var(--chip-bg, var(--color-surface-raised))'
/** Where the card is, for the line under the title to bring it into view. */
export const PHYSIO_CARD_ID = 'physio-card'
/** The four answers: « Faits » carries the feeling (both stored as done, with `physioStrain` for « ça a tiré »). */
const CHOICES = ['ok', 'strain', 'part', 'no'] as const
type Choice = (typeof CHOICES)[number]
/** The reasons after which the gentle version the physio planned is offered. */
const GENTLE_REASONS: readonly PhysioSkipReason[] = ['pain', 'tired']

/**
 * « Tes exercices du kiné », in the day's form while exercises given by the physio run: done, in part, or not today. Done and in part also put
 * the exercises among the day's actions (what the follow-up counts); taking the answer back takes them off. « Pas aujourd'hui » offers a reason,
 * never required, for the physio. The week is shown in soft cells, with no streak and no colour for a day without.
 *
 * On the day of a physio appointment, until the session is noted, a row on top offers to note it (« Séance de kiné » among the day's actions,
 * what the series counts; taken back in « Ce qui a aidé », like any action). Once a session is noted, here or there, the card asks where the
 * person is with each of their goals (« Ton objectif », 0 impossible to 10 as before), without recalling the last rating.
 * On the lighter form of a hard day, the card stays, shorter: the answers and the reason, without the week. « Faits » carries the feeling (« ça allait », « ça a tiré »); after « Pas aujourd'hui » for pain or tiredness, the gentle version the physio planned is offered.
 */
export function PhysioExercisesCard({ date, local, setField, settings, allEntries, light = false }: { date: string; local: Partial<DailyEntry>; setField: <K extends keyof DailyEntry>(key: K, value: DailyEntry[K]) => void; settings: Settings; allEntries: readonly DailyEntry[]; light?: boolean }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const [lastBefore, setLastBefore] = useState<LastBefore>(null)
  const found = runningExercises(settings.pastConsultations, date, settings.physioHome)
  const running = found && found.date < date ? found : null
  const actions = local.positiveActions ?? []
  const session = hasSession(local)
  const sessionRow = !session && appointmentOn(settings.consultation, date)
  const goals = session ? (settings.physioGoals ?? []) : []
  // The sessions with this day's own answer (fresher than the list): « C'était ma dernière séance » under a session noted while some are under way.
  const sessions = sessionDates([...allEntries.filter((e) => e.date !== date), { date, positiveActions: actions }], settings.pastConsultations, date)
  const lastOffer = session && !!openSessions(settings.physioSeries, sessions, date)?.list.includes(date)
  if (!running && !sessionRow && !goals.length && !lastOffer && !lastBefore) return null
  const ratings = local.physioGoals ?? {}
  const rate = (id: string, v: number) => setField('physioGoals', { ...ratings, [id]: v })
  // During the programme at home: one goal now and then, under the answer (see `homeGoalAsk`).
  const homeGoal = running?.home && settings.physioHome
    ? homeGoalAsk({ goals: settings.physioGoals, allEntries, home: settings.physioHome, today: date, todayRatings: ratings, quiet: light, skipped: settings.physioGoalSkipped, session })
    : null
  const homeGoalLast = homeGoal && settings.physioHome ? lastGoalRating(homeGoal, allEntries, date, settings.physioSeries, settings.physioHome.start) : null
  // A day of the gentle version is stored « in part », but it was « Pas aujourd'hui » for the person: the card shows it so.
  const raw = local.physioExercises ?? (exercisesDone(local) ? 'done' : undefined)
  const answer: Choice | undefined = local.physioGentle ? 'no' : raw === 'done' ? (local.physioStrain ? 'strain' : 'ok') : raw
  const reason = answer === 'no' ? local.physioSkipReason : undefined
  // « Lesquels ? » after « En partie », for the programme at home with 2 or 3 exercises: the ones done, by their text.
  const partList = answer === 'part' && running?.home && settings.physioHome && settings.physioHome.exercises.length > 1 ? settings.physioHome.exercises : []
  const partDone = local.physioPartDone ?? []
  const togglePart = (x: string) => {
    const next = partDone.includes(x) ? partDone.filter((y) => y !== x) : [...partDone, x]
    setField('physioPartDone', next.length ? next : undefined)
  }
  const gentleText = running?.decision.gentle
  const gentleOffer = !!gentleText && !!reason && GENTLE_REASONS.includes(reason)
  const gentle = !!local.physioGentle
  const without = actions.filter((a) => !isExercisesLabel(a))
  // The programme kept at home is noted with the person's own label; exercises given at an appointment with the decision's.
  const exercisesAction = running?.home ? EXERCISES_LABELS[language] : running?.decision.action ?? EXERCISES_LABELS[language]

  const choose = (v: Choice) => {
    const next = answer === v ? undefined : v
    setField('physioExercises', next === 'ok' || next === 'strain' ? 'done' : next)
    setField('physioStrain', next === 'strain' ? true : undefined)
    setField('physioGentle', undefined)
    setField('physioPartDone', undefined)
    if (next !== 'no') setField('physioSkipReason', undefined)
    setField('positiveActions', next && next !== 'no' ? [...without, exercisesAction] : without)
  }
  // The gentle version done, or taken back: half a day with the exercises among the day's actions, or « Pas aujourd'hui » again.
  const setGentle = (on: boolean) => {
    setField('physioExercises', on ? 'part' : 'no')
    setField('physioGentle', on ? true : undefined)
    setField('physioPartDone', undefined)
    setField('positiveActions', on ? [...without, exercisesAction] : without)
  }
  const chooseReason = (r: PhysioSkipReason) => {
    const next = reason === r ? undefined : r
    setField('physioSkipReason', next)
    if (gentle && !(next && GENTLE_REASONS.includes(next))) setGentle(false)
  }
  const noteSession = () => setField('positiveActions', [...actions.filter((a) => !isSessionLabel(a)), SESSION_LABELS[language]])

  // The week of the day, Monday to Sunday.
  const dow = (new Date(date + 'T00:00:00').getDay() + 6) % 7
  const week = Array.from({ length: 7 }, (_, i) => shiftISO(date, i - dow))
  const byDate = new Map(allEntries.map((e) => [e.date, e]))
  const state = (d: string): 'on' | 'half' | 'none' | 'future' => {
    if (d > date) return 'future'
    const e = d === date ? { ...byDate.get(d), ...local, positiveActions: actions } : byDate.get(d)
    if (!e || !exercisesDone(e)) return 'none'
    return exercisesPart(e) ? 'half' : 'on'
  }
  const states = week.map(state)
  const full = states.filter((s) => s === 'on').length
  const half = states.filter((s) => s === 'half').length
  const noted = reason ? format(t.cardWhyNoted, { reason: lowerFirst(t.reasons[reason]) }, language) : t.cardNote

  return (
    <div id={PHYSIO_CARD_ID} className="scroll-mt-24 rounded-[var(--radius-card)]">
      {/* Not a Card: its own background would cover the physio's sea-blue glow. Same edge and shadow; plain on a hard day. */}
      <div
        className={`rounded-[var(--radius-card)] p-4 flex flex-col gap-3${light ? '' : ' physio-bg'}`}
        style={{ border: 'var(--card-border, 1px solid var(--color-hairline))', ...(light ? { background: 'var(--color-surface)', boxShadow: 'var(--card-shadow)' } : {}) }}
      >
        {sessionRow && (
          <div className="flex items-center gap-3 rounded-[16px] px-3 py-2" style={{ background: 'var(--physio-soft)' }}>
            <IconStretching size={22} aria-hidden style={{ color: 'var(--physio-accent)', flex: 'none' }} />
            <span className="flex-1 text-control font-semibold">{t.sessionRow}</span>
            <Chip label={t.sessionAsk} selected={false} onClick={noteSession} />
          </div>
        )}
        {goals.length > 0 && (
          <div role="group" aria-label={format(t.goalEyebrow, { n: goals.length }, language)} className="flex flex-col gap-3 pb-1" style={running ? { borderBottom: '1px solid var(--color-hairline)', paddingBottom: 14 } : undefined}>
            <div>
              <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
                {format(t.goalEyebrow, { n: goals.length }, language)}
              </p>
              <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>
                {t.goalQuestion}
              </p>
            </div>
            {goals.map((g) => (
              <Slider key={g.id} label={g.text} value={ratings[g.id]} onChange={(v) => rate(g.id, v)} endLabels={t.goalEnds} accent="var(--physio-accent)" />
            ))}
            {goals.some((g) => ratings[g.id] !== undefined) && (
              <p className="text-caption" role="status" style={{ color: 'var(--color-ink-muted)' }}>
                {t.goalNoted}
              </p>
            )}
          </div>
        )}
        {(lastOffer || lastBefore) && <PhysioLastSession date={date} sessions={sessions} series={settings.physioSeries} before={lastBefore} setBefore={setLastBefore} />}
        {running && (
          <>
            <div className="flex items-start gap-3">
              {!light && (
                <span className="w-10 h-10 rounded-full grid place-items-center shrink-0" style={{ background: 'var(--physio-soft)' }} aria-hidden>
                  <IconStretching size={22} style={{ color: 'var(--physio-accent)' }} />
                </span>
              )}
              <div className="flex-1 min-w-0">
              {running.home && (
                <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
                  {t.homeEyebrow}
                </p>
              )}
              <SectionTitle>{t.cardTitle}</SectionTitle>
              <p className="text-caption -mt-2" style={{ color: 'var(--color-ink-muted)' }}>
                {running.decision.perWeek ? format(t.cardPlan, { text: running.decision.text, n: running.decision.perWeek }, language) : running.decision.text}
              </p>
              </div>
            </div>
            <div role="group" aria-label={t.cardTitle} className="flex flex-wrap gap-2">
              {CHOICES.map((v) => (
                <Chip key={v} label={t.answers[v]} selected={answer === v} onClick={() => choose(v)} />
              ))}
            </div>
            {partList.length > 0 && (
              <fieldset className="flex flex-col pt-2" style={{ borderTop: '1px solid var(--color-hairline)' }}>
                <legend className="text-caption pt-2">{t.partWhich}</legend>
                {partList.map((x) => (
                  <label key={x} className="flex items-center gap-3 min-h-11 text-control">
                    <input type="checkbox" checked={partDone.includes(x)} onChange={() => togglePart(x)} className="w-5 h-5 shrink-0 accent-[var(--physio-accent)]" />
                    {x}
                  </label>
                ))}
              </fieldset>
            )}
            {answer === 'no' && (
              <div className="flex flex-col gap-2 pt-3" style={{ borderTop: '1px solid var(--color-hairline)' }}>
                <p className="text-caption">{t.cardWhy}</p>
                <div role="group" aria-label={t.cardWhy} className="flex flex-wrap gap-2">
                  {PHYSIO_SKIP_REASONS.map((r) => (
                    <Chip key={r} label={t.reasons[r]} selected={reason === r} onClick={() => chooseReason(r)} />
                  ))}
                </div>
                {gentleOffer && (
                  <div className="flex flex-col gap-2 rounded-[16px] px-3 py-3 mt-1" style={{ background: 'var(--physio-soft)' }}>
                    <p className="text-control">
                      {t.gentleTitle} <b>{gentleText}</b>
                    </p>
                    <div className="flex items-center gap-3 flex-wrap">
                      <Chip label={t.gentleDo} selected={gentle} onClick={() => setGentle(!gentle)} />
                      {gentle && (
                        <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }} role="status">
                          {t.gentleNoted}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {homeGoal && (
              <div role="group" aria-labelledby="physio-home-goal" className="flex flex-col gap-2 pt-3" style={{ borderTop: '1px solid var(--color-hairline)' }}>
                <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
                  {format(t.goalEyebrow, { n: 1 }, language)} · {t.homeGoalEyebrow}
                </p>
                <p id="physio-home-goal" className="text-control -mt-2" style={{ color: 'var(--color-ink-muted)' }}>
                  {t.goalQuestion}
                </p>
                <Slider
                  label={homeGoal.text}
                  value={ratings[homeGoal.id]}
                  onChange={(v) => rate(homeGoal.id, v)}
                  endLabels={t.goalEnds}
                  accent="var(--physio-accent)"
                />
                {ratings[homeGoal.id] !== undefined ? (
                  <p className="text-caption" role="status" style={{ color: 'var(--color-ink-muted)' }}>
                    {t.goalNoted}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-4">
                    {homeGoalLast !== null && (
                      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
                        {format(t.homeGoalLast, { v: homeGoalLast }, language)}
                      </p>
                    )}
                    <button type="button" className="text-caption font-semibold underline underline-offset-2 min-h-11" style={{ color: 'var(--color-ink-muted)' }} onClick={() => void updateSettings({ physioGoalSkipped: date })}>
                      {t.homeGoalSkip}
                    </button>
                  </div>
                )}
              </div>
            )}
            {!light && (
              <div className="flex gap-1.5" aria-hidden>
                {week.map((d, i) => {
                  const s = states[i]
                  return (
                    <span key={d} className="flex-1 flex flex-col items-center gap-1">
                      <span
                        className="w-full h-6 rounded-[8px]"
                        style={{
                          background: s === 'on' ? 'var(--physio-accent)' : s === 'half' ? `linear-gradient(90deg, var(--physio-accent) 50%, ${EMPTY} 50%)` : s === 'future' ? 'transparent' : EMPTY,
                          boxShadow: s === 'future' ? 'inset 0 0 0 1.5px var(--color-hairline)' : undefined,
                        }}
                      />
                      <span className="text-[11px]" style={{ color: 'var(--color-ink-muted)', fontWeight: d === date ? 700 : 400 }}>
                        {formatDate(new Date(d + 'T00:00:00'), 'EEEEE', { locale: dateFnsLocale })}
                      </span>
                    </span>
                  )
                })}
              </div>
            )}
            <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {light ? (reason ? noted : t.cardHard) : (
                <>
                  {format(t.cardWeek, { done: full }, language)}
                  {half ? format(t.cardWeekPart, { n: half }, language) : ''}. {noted}
                </>
              )}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

const lowerFirst = (s: string) => s.charAt(0).toLocaleLowerCase() + s.slice(1)
