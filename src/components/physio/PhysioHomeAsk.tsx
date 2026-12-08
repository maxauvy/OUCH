import { useState } from 'react'
import { updateSettings } from '../../db'
import type { PhysioSeries, Settings } from '../../db/types'
import { format, useLanguage, useTranslation } from '../../i18n'
import { homeFrom, MAX_HOME_LENGTH, runningExercises } from '../../lib/physio'

const field = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }

/**
 * « Et maintenant, chez toi ? », on the day's page under the end-of-series result: the exercises under way can go on as « Ton programme à la
 * maison », asked each evening for as long as the person wants. Without exercises noted, one line of their own starts the programme.
 * « Pas pour l'instant » hides it for this series; nothing else changes. Réglages › Suivi kiné edits or stops the programme.
 */
export function PhysioHomeAsk({ settings, series, today }: { settings: Settings; series: PhysioSeries; today: string }) {
  const t = useTranslation().physio
  const td = useTranslation().decisions
  const language = useLanguage()
  const [draft, setDraft] = useState('')
  // Said here: the thanks stay until the page changes.
  const [done, setDone] = useState(false)
  const home = settings.physioHome
  const kept = !!home && !home.stopped && home.start >= series.start
  if (done)
    return (
      <p role="status" className="text-caption px-1" style={{ color: 'var(--color-ink-muted)' }}>
        {t.homeAskDone}
      </p>
    )
  if (kept || settings.physioHomeDeclined === series.start) return null
  const running = runningExercises(settings.pastConsultations, today, home)
  const given = running && !running.home ? running.decision : null
  const keep = () => {
    const text = draft.replace(/\s+/g, ' ').trim().slice(0, MAX_HOME_LENGTH)
    const next = given ? homeFrom(given, today) : text ? { exercises: [text], start: today } : null
    if (!next) return
    void updateSettings({ physioHome: next })
    setDone(true)
  }
  return (
    <section aria-labelledby="physio-home-ask" className="rounded-[var(--radius-card)] p-4 flex flex-col gap-3" style={{ background: 'var(--color-surface)', boxShadow: 'var(--card-shadow), inset 0 0 0 2px var(--physio-accent)' }}>
      <h2 id="physio-home-ask" className="text-heading font-bold">
        {t.homeAskTitle}
      </h2>
      <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>
        {t.homeAskText}
      </p>
      {given ? (
        <div className="rounded-2xl px-3 py-2.5 flex flex-col gap-0.5" style={{ background: 'var(--physio-soft)' }}>
          <p className="text-control font-semibold">{given.text}</p>
          {(given.perWeek || given.gentle) && (
            <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {[given.perWeek ? (given.perWeek === 7 ? td.everyDay : format(t.homePerWeek, { n: given.perWeek }, language)) : '', given.gentle ? t.homeAskGentle : ''].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      ) : (
        <input
          value={draft}
          maxLength={MAX_HOME_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && keep()}
          placeholder={t.homePlaceholder}
          aria-label={t.homeExercises}
          className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none"
          style={field}
        />
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" className="btn-primary" disabled={!given && !draft.trim()} onClick={keep}>
          {t.homeAskYes}
        </button>
        <button type="button" className="text-control font-semibold underline underline-offset-2 min-h-11" style={{ color: 'var(--color-ink-muted)' }} onClick={() => void updateSettings({ physioHomeDeclined: series.start })}>
          {t.homeAskNo}
        </button>
      </div>
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {t.homeAskNote}
      </p>
    </section>
  )
}
