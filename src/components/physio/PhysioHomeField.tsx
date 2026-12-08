import { useId, useState } from 'react'
import { format as formatDate } from 'date-fns'
import { IconX } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import type { PhysioHome, Settings } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { todayISO } from '../../lib/dates'
import { PER_WEEK } from '../../lib/decisions'
import { homeFrom, MAX_HOME_EXERCISES, MAX_HOME_LENGTH, runningExercises } from '../../lib/physio'
import { Chip } from '../ui/Chip'

const field = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }
const fieldClass = 'w-full rounded-xl px-3.5 py-2.5 text-body outline-none'
const tidy = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, MAX_HOME_LENGTH)
const link = 'text-control font-semibold underline underline-offset-2 min-h-11 self-start'

/**
 * In Réglages, under « Suivi kiné »: « Ton programme à la maison », the exercises the physio left to keep doing at home, with or without a
 * series under way. One to three exercises in the person's words, how many times a week, and a gentle version; each field is kept when left.
 * Exercises given at an appointment can be kept as the programme, or no longer asked. « Arrêter ce programme » stops the evening question.
 */
export function PhysioHomeField({ settings }: { settings: Settings }) {
  const t = useTranslation().physio
  const td = useTranslation().decisions
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const ids = useId()
  const [draft, setDraft] = useState('')
  const today = todayISO()
  const home = settings.physioHome
  const active = home && !home.stopped ? home : undefined
  const running = runningExercises(settings.pastConsultations, today, home)
  const given = running && !running.home ? running : null
  const day = (d: string) => formatDate(new Date(d + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale })
  const save = (next: PhysioHome | undefined) => void updateSettings({ physioHome: next })

  const edit = (i: number, text: string) => {
    if (!active) return
    const clean = tidy(text)
    if (clean === active.exercises[i]) return
    const exercises = clean ? active.exercises.map((x, j) => (j === i ? clean : x)) : active.exercises.filter((_, j) => j !== i)
    // The last exercise cannot be emptied away: « Arrêter ce programme » is the way to end it.
    if (exercises.length) save({ ...active, exercises })
  }
  const add = () => {
    const clean = tidy(draft)
    if (!clean) return
    if (active) {
      if (active.exercises.length < MAX_HOME_EXERCISES) save({ ...active, exercises: [...active.exercises, clean] })
    } else save({ exercises: [clean], start: today })
    setDraft('')
  }

  const draftInput = (
    <input
      value={draft}
      maxLength={MAX_HOME_LENGTH}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={add}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          add()
        }
      }}
      placeholder={active ? t.homeMore : t.homePlaceholder}
      aria-label={active ? t.homeMore : t.homeExercises}
      className={fieldClass}
      style={field}
    />
  )

  return (
    <section aria-labelledby={`${ids}-title`} className="flex flex-col gap-2 mt-3 pt-3" style={{ borderTop: '1px solid var(--color-hairline)' }}>
      <p id={`${ids}-title`} className="text-body font-semibold">
        {t.homeTitle}
      </p>
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {t.homeHint}
      </p>

      {active ? (
        <>
          <p id={`${ids}-ex`} className="text-caption font-semibold mt-1">
            {t.homeExercises}
          </p>
          {active.exercises.map((x, i) => (
            <div key={`${i}-${x}`} className="flex items-center gap-1">
              <input defaultValue={x} aria-labelledby={`${ids}-ex`} maxLength={MAX_HOME_LENGTH} onBlur={(e) => edit(i, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className={fieldClass} style={field} />
              {active.exercises.length > 1 && (
                <button type="button" onClick={() => save({ ...active, exercises: active.exercises.filter((_, j) => j !== i) })} aria-label={`${t.goalRemove} : ${x}`} className="w-11 h-11 grid place-items-center shrink-0" style={{ color: 'var(--color-ink-muted)' }}>
                  <IconX size={18} aria-hidden />
                </button>
              )}
            </div>
          ))}
          {active.exercises.length < MAX_HOME_EXERCISES && draftInput}
          <p id={`${ids}-week`} className="text-caption font-semibold mt-1">
            {td.perWeekLabel}
          </p>
          <div role="group" aria-labelledby={`${ids}-week`} className="flex flex-wrap gap-2">
            {PER_WEEK.map((n) => (
              <Chip key={n} label={n === 7 ? td.everyDay : format(td.perWeek, { n }, language)} selected={active.perWeek === n} onClick={() => save({ ...active, perWeek: active.perWeek === n ? undefined : n })} />
            ))}
          </div>
          <label htmlFor={`${ids}-gentle`} className="text-caption font-semibold mt-1">
            {t.homeGentle}
          </label>
          <input
            id={`${ids}-gentle`}
            key={active.gentle ?? ''}
            defaultValue={active.gentle ?? ''}
            maxLength={MAX_HOME_LENGTH}
            placeholder={t.homeGentlePlaceholder}
            onBlur={(e) => {
              const gentle = tidy(e.target.value)
              if (gentle !== (active.gentle ?? '')) save({ ...active, gentle: gentle || undefined })
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className={fieldClass}
            style={field}
          />
          <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
            {format(t.homeSince, { date: day(active.start) }, language)}
          </p>
          <button type="button" className={link} style={{ color: 'var(--color-ink-muted)' }} onClick={() => save({ ...active, stopped: today })}>
            {t.homeStop}
          </button>
        </>
      ) : given ? (
        <div className="flex flex-col gap-2 rounded-2xl p-3" style={{ background: 'var(--physio-soft)' }}>
          <p className="text-control">
            <b>{given.decision.text}</b>
            {given.decision.perWeek ? ` · ${given.decision.perWeek === 7 ? td.everyDay : format(t.homePerWeek, { n: given.decision.perWeek }, language)}` : ''}
          </p>
          <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
            {format(t.homeGiven, { date: day(given.date) }, language)}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Chip label={t.homeKeep} selected={false} onClick={() => save(homeFrom(given.decision, today))} />
            <button type="button" className={link} style={{ color: 'var(--color-ink-muted)' }} onClick={() => save({ ...homeFrom(given.decision, today), stopped: today })}>
              {t.homeStopGiven}
            </button>
          </div>
        </div>
      ) : (
        <>
          {home?.stopped && (
            <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {format(t.homeStopped, { date: day(home.stopped) }, language)}{' '}
              <button type="button" className="font-semibold underline underline-offset-2 min-h-11" style={{ color: 'var(--physio-accent)' }} onClick={() => save({ ...home, stopped: undefined, start: today })}>
                {t.homeResume}
              </button>
            </p>
          )}
          {draftInput}
        </>
      )}
    </section>
  )
}
