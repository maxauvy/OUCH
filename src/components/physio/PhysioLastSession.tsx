import { useState } from 'react'
import { format as formatDate } from 'date-fns'
import { updateSettings } from '../../db'
import type { PhysioSeries } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { todayISO } from '../../lib/dates'
import { closeSeries, openSessions } from '../../lib/physio'

/** The series as it was before it was said to be over (`series` undefined: there was none), to put it back; null when nothing was said. Kept
 * by the card, which stays mounted when it has nothing else to show. */
export type LastBefore = { series: PhysioSeries | undefined } | null

/**
 * « C'était ma dernière séance », under a session noted on `date` while sessions are under way (a series not finished, or sessions with no
 * number planned). A soft link, then a short confirmation that says what comes next; once said, the series is over on that session and its
 * result comes the next day. « Annuler » puts the series back as it was, for as long as the page stays open.
 */
export function PhysioLastSession({ date, sessions, series, before, setBefore }: { date: string; sessions: readonly string[]; series: PhysioSeries | undefined; before: LastBefore; setBefore: (b: LastBefore) => void }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const [asking, setAsking] = useState(false)
  const open = openSessions(series, sessions, date)
  const offer = !!open && open.list.includes(date)
  if (!offer && !before) return null

  if (before)
    return (
      <p className="text-caption flex flex-wrap items-center gap-x-2" role="status" style={{ color: 'var(--color-ink-muted)' }}>
        {date < todayISO() ? t.lastDoneNow : t.lastDone}
        <button
          type="button"
          className="text-caption font-semibold underline underline-offset-2 min-h-11"
          style={{ color: 'var(--physio-accent)' }}
          onClick={() => {
            void updateSettings({ physioSeries: before.series })
            setBefore(null)
            setAsking(false)
          }}
        >
          {t.lastUndo}
        </button>
      </p>
    )

  if (!asking)
    return (
      <div>
        <button type="button" className="text-control font-semibold underline underline-offset-2 min-h-11" style={{ color: 'var(--physio-accent)' }} onClick={() => setAsking(true)}>
          {t.lastSession}
        </button>
      </div>
    )

  const list = open!.list
  const short = (d: string) => formatDate(new Date(d + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale })
  const count = list.length === 1 ? format(t.lastCountOne, { to: short(date) }, language) : format(t.lastCount, { n: list.length, from: short(list[0]), to: short(date) }, language)
  const close = () => {
    const next = closeSeries(series, sessions, date, todayISO())
    if (!next) return
    setBefore({ series })
    void updateSettings({ physioSeries: next })
  }
  return (
    <div role="group" aria-label={t.lastTitle} className="rounded-2xl p-3.5 flex flex-col gap-2" style={{ background: 'var(--color-surface)', boxShadow: 'inset 0 0 0 1px var(--color-hairline)' }}>
      <div className="flex flex-wrap gap-1.5" aria-hidden>
        {list.map((d) => (
          <span key={d} className="w-3 h-3 rounded-full" style={{ background: 'var(--physio-accent)' }} />
        ))}
      </div>
      <p className="text-body font-semibold">{t.lastTitle}</p>
      <p className="text-control">{count}</p>
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {date < todayISO() ? t.lastNextNow : t.lastNext}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={close}>
          {t.lastYes}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setAsking(false)}>
          {t.lastNo}
        </button>
      </div>
    </div>
  )
}
