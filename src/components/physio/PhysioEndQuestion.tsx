import { format as formatDate } from 'date-fns'
import { IconStretching } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import type { DailyEntry, Settings } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { closeSeries, endQuestion, sessionDates } from '../../lib/physio'
import { Chip } from '../ui/Chip'

/**
 * « Tes séances de kiné sont finies ? », on the day's page three weeks after the last session under way (see `endQuestion`). « Oui » ends the
 * series on that session, and its result shows from today; « Pas encore » changes nothing and is asked once more two weeks later. OUCH never
 * ends a series by itself: a break or a holiday is not an end.
 */
export function PhysioEndQuestion({ settings, allEntries, today }: { settings: Settings; allEntries: readonly DailyEntry[]; today: string }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const sessions = sessionDates(allEntries, settings.pastConsultations, today)
  const ask = endQuestion({ series: settings.physioSeries, sessions, today, asked: settings.physioEndAsk })
  if (!ask) return null
  const yes = () => {
    const next = closeSeries(settings.physioSeries, sessions, ask.last, today)
    if (next) void updateSettings({ physioSeries: next, physioEndAsk: undefined })
  }
  const notYet = () => {
    const again = settings.physioEndAsk?.last === ask.last
    void updateSettings({ physioEndAsk: { last: ask.last, on: today, ...(again ? { again: true as const } : {}) } })
  }
  const date = formatDate(new Date(ask.last + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale })
  return (
    <section aria-labelledby="physio-end" className="rounded-[var(--radius-card)] p-4 flex flex-col gap-3 physio-bg" style={{ border: 'var(--card-border, 1px solid var(--color-hairline))' }}>
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-full grid place-items-center shrink-0" style={{ background: 'var(--physio-soft)' }} aria-hidden>
          <IconStretching size={22} style={{ color: 'var(--physio-accent)' }} />
        </span>
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <h2 id="physio-end" className="text-heading font-bold">
            {t.endAskTitle}
          </h2>
          <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>
            {format(t.endAskText, { date }, language)}
          </p>
        </div>
      </div>
      <div role="group" aria-labelledby="physio-end" className="flex flex-wrap gap-2">
        <Chip label={t.endAskYes} selected={false} onClick={yes} />
        <Chip label={t.endAskNo} selected={false} onClick={notYet} />
      </div>
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {t.endAskHint}
      </p>
    </section>
  )
}
