import { format as formatDate } from 'date-fns'
import { useSettings } from '../../hooks/useSettings'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { simpleAppointmentDays } from '../../lib/consultation'

/** « Version simple »: the line that says when the next appointment is (« Rendez-vous mardi 23 décembre, dans 5 jours. »), or nothing
 * outside the two weeks before it. Asked at the welcome when the person came from the doctor's card. */
export function useAppointmentLine(today: string): string | undefined {
  const t = useTranslation().simple
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const settings = useSettings()
  const days = simpleAppointmentDays(settings, today)
  const c = settings.consultation
  if (days === null || !c) return undefined
  const date = formatDate(new Date(c.date + 'T00:00:00'), 'EEEE d MMMM', { locale: dateFnsLocale })
  return format(t.aptLine, { date, when: days === 0 ? t.aptToday : format(t.aptIn, { n: days }, language) }, language)
}
