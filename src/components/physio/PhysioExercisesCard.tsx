import { format as formatDate } from 'date-fns'
import { IconStretching } from '@tabler/icons-react'
import type { DailyEntry, PhysioExercisesAnswer, PhysioSkipReason, Settings } from '../../db/types'
import { PHYSIO_EXERCISES_ANSWERS, PHYSIO_SKIP_REASONS } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { shiftISO } from '../../lib/dates'
import { appointmentOn, exercisesDone, exercisesPart, hasSession, isExercisesLabel, isSessionLabel, runningExercises, SESSION_LABELS } from '../../lib/physio'
import { SectionTitle } from '../ui/Card'
import { Chip } from '../ui/Chip'

const EMPTY = 'var(--chip-bg, var(--color-surface-raised))'
/** Where the card is, for the line under the title to bring it into view. */
export const PHYSIO_CARD_ID = 'physio-card'

/**
 * « Tes exercices du kiné », in the day's form while exercises given by the physio run: done, in part, or not today. Done and in part also put
 * the exercises among the day's actions (what the follow-up counts); taking the answer back takes them off. « Pas aujourd'hui » offers a reason,
 * never required, for the physio. The week is shown in soft cells, with no streak and no colour for a day without.
 *
 * On the day of a physio appointment, a row on top notes the session (« Séance de kiné » among the day's actions, what the series counts).
 * On the lighter form of a hard day, the card stays, shorter: the three answers and the reason, without the week.
 */
export function PhysioExercisesCard({ date, local, setField, settings, allEntries, light = false }: { date: string; local: Partial<DailyEntry>; setField: <K extends keyof DailyEntry>(key: K, value: DailyEntry[K]) => void; settings: Settings; allEntries: readonly DailyEntry[]; light?: boolean }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const found = runningExercises(settings.pastConsultations, date)
  const running = found && found.date < date ? found : null
  const actions = local.positiveActions ?? []
  const session = hasSession(local)
  const sessionDay = session || appointmentOn(settings.consultation, date)
  if (!running && !sessionDay) return null
  const answer: PhysioExercisesAnswer | undefined = local.physioExercises ?? (exercisesDone(local) ? 'done' : undefined)
  const reason = answer === 'no' ? local.physioSkipReason : undefined

  const choose = (v: PhysioExercisesAnswer) => {
    const next = answer === v ? undefined : v
    const without = actions.filter((a) => !isExercisesLabel(a))
    setField('physioExercises', next)
    if (next !== 'no') setField('physioSkipReason', undefined)
    setField('positiveActions', next === 'done' || next === 'part' ? [...without, running!.decision.action!] : without)
  }
  const chooseReason = (r: PhysioSkipReason) => setField('physioSkipReason', reason === r ? undefined : r)
  const toggleSession = () => setField('positiveActions', session ? actions.filter((a) => !isSessionLabel(a)) : [...actions, SESSION_LABELS[language]])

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
        {sessionDay && (
          <div className="flex items-center gap-3 rounded-[16px] px-3 py-2" style={{ background: 'var(--physio-soft)' }}>
            <IconStretching size={22} aria-hidden style={{ color: 'var(--physio-accent)', flex: 'none' }} />
            <span className="flex-1 text-control font-semibold">{t.sessionRow}</span>
            <Chip label={session ? t.sessionDone : t.sessionAsk} selected={session} onClick={toggleSession} />
          </div>
        )}
        {running && (
          <>
            <div className="flex items-start gap-3">
              {!light && (
                <span className="w-10 h-10 rounded-full grid place-items-center shrink-0" style={{ background: 'var(--physio-soft)' }} aria-hidden>
                  <IconStretching size={22} style={{ color: 'var(--physio-accent)' }} />
                </span>
              )}
              <div className="flex-1 min-w-0">
              <SectionTitle>{t.cardTitle}</SectionTitle>
              <p className="text-caption -mt-2" style={{ color: 'var(--color-ink-muted)' }}>
                {running.decision.perWeek ? format(t.cardPlan, { text: running.decision.text, n: running.decision.perWeek }, language) : running.decision.text}
              </p>
              </div>
            </div>
            <div role="group" aria-label={t.cardTitle} className="flex flex-wrap gap-2">
              {PHYSIO_EXERCISES_ANSWERS.map((v) => (
                <Chip key={v} label={t.answers[v]} selected={answer === v} onClick={() => choose(v)} />
              ))}
            </div>
            {answer === 'no' && (
              <div className="flex flex-col gap-2 pt-3" style={{ borderTop: '1px solid var(--color-hairline)' }}>
                <p className="text-caption">{t.cardWhy}</p>
                <div role="group" aria-label={t.cardWhy} className="flex flex-wrap gap-2">
                  {PHYSIO_SKIP_REASONS.map((r) => (
                    <Chip key={r} label={t.reasons[r]} selected={reason === r} onClick={() => chooseReason(r)} />
                  ))}
                </div>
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
