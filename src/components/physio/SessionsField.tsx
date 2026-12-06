import { format as formatDate } from 'date-fns'
import { IconMinus, IconPlus } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import type { Settings } from '../../db/types'
import { useAllEntries } from '../../hooks/useEntries'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { SERIES_MAX, SERIES_MIN, SERIES_TOTALS, seriesProgress, sessionDates, withSeriesTotal } from '../../lib/physio'
import { Chip } from '../ui/Chip'

/** In the appointment sheet, for a physio appointment: how many sessions the series has. The usual numbers in one tap, any other from 1 to 40
 * with − and + (from none, + starts at 1). Kept at once; « Je ne sais pas » keeps none. */
export function SessionsField({ settings, today, appointment }: { settings: Settings; today: string; appointment?: string }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const entries = useAllEntries()
  const series = settings.physioSeries
  const progress = seriesProgress(series, sessionDates(entries ?? [], settings.pastConsultations, today), today)
  const restartDay = appointment && appointment < today ? appointment : today
  const total = series?.total
  const set = (n: number) => void updateSettings({ physioSeries: withSeriesTotal(series, Math.min(SERIES_MAX, Math.max(SERIES_MIN, n)), today, appointment) })
  const step = 'w-11 h-11 rounded-full grid place-items-center shrink-0 disabled:opacity-40'
  return (
    <div role="group" aria-label={t.sessionsTitle}>
      <p className="text-caption font-semibold mb-1.5">{t.sessionsTitle}</p>
      <div className="flex flex-wrap gap-2">
        {SERIES_TOTALS.map((n) => (
          <Chip key={n} label={String(n)} selected={total === n} onClick={() => set(n)} />
        ))}
        <Chip label={t.sessionsUnsure} selected={!series} onClick={() => void updateSettings({ physioSeries: undefined })} />
      </div>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-control whitespace-nowrap" style={{ color: 'var(--color-ink-muted)' }}>
          {t.sessionsOther}
        </span>
        <button type="button" aria-label={t.sessionsFewer} disabled={!total || total <= SERIES_MIN} onClick={() => total && set(total - 1)} className={step} style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }}>
          <IconMinus size={18} aria-hidden />
        </button>
        <span className="min-w-[5.5rem] text-center text-control font-semibold tabular-nums" aria-live="polite">
          {total ? format(t.sessionsCount, { n: total }, language) : <span aria-label={t.sessionsNone}>–</span>}
        </span>
        <button type="button" aria-label={t.sessionsMore} disabled={!!total && total >= SERIES_MAX} onClick={() => set(total ? total + 1 : SERIES_MIN)} className={step} style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }}>
          <IconPlus size={18} aria-hidden />
        </button>
      </div>
      <p className="text-caption mt-1.5" style={{ color: 'var(--color-ink-muted)' }}>
        {t.sessionsHint}
      </p>
      {series && progress && progress.done >= progress.total && series.start < restartDay && (
        <button
          type="button"
          onClick={() => void updateSettings({ physioSeries: { total: series.total, start: restartDay } })}
          className="min-h-11 text-control font-semibold underline underline-offset-4"
          style={{ color: 'var(--color-brand)' }}
        >
          {format(t.seriesRestart, { date: formatDate(new Date(restartDay + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale }) }, language)}
        </button>
      )}
    </div>
  )
}
