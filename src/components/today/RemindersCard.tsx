import { Suspense, lazy, useState, type ReactNode } from 'react'
import { format as formatDate } from 'date-fns'
import { IconCalendarEvent, IconConfetti, IconPill, IconX, type Icon } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import { useSettings } from '../../hooks/useSettings'
import { useYear } from '../../hooks/useYear'
import { consultationCard, daysUntil, kindOf } from '../../lib/consultation'
import { closeCard, prescriptionCard, prescriptionEnd, snoozeCard } from '../../lib/prescription'
import { entryCardYear, type YearReview } from '../../lib/yearReview'
import { todayISO } from '../../lib/dates'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { Card } from '../ui/Card'
import { kindLabel } from '../consultation/kindLabel'
import { PrescriptionSheet } from '../prescription/PrescriptionSheet'
import { YearStory } from '../year/YearEntry'
import { CORAL } from '../year/yearStyle'

// The appointment sheet is loaded when it opens (and early, with the Consultations tab, once the app is idle): not on the day's page.
const ConsultationSheet = lazy(() => import('../consultation/ConsultationSheet').then((m) => ({ default: m.ConsultationSheet })))

/**
 * « À ne pas oublier », on the day's page right after the pain: what is due soon, one short row each (an appointment to prepare or to note,
 * a prescription to renew, the year that is ready). It comes after the one thing noted every day, so it is seen even on a day noted in a
 * second, yet it never stands between the person and that note. Each row has its action and a ✕ that puts it off, as the cards it
 * replaces did. Nothing due, no card.
 */
export function RemindersCard() {
  const t = useTranslation()
  const r = t.reminders
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const settings = useSettings()
  const today = todayISO()
  const review = useYear()
  // The sheets live outside the card: the row that opens one may go at once (« C'est fait »), the sheet stays.
  const [appointment, setAppointment] = useState<{ after: boolean } | null>(null)
  const [renewing, setRenewing] = useState(false)
  const [story, setStory] = useState<YearReview | null>(null)

  const day = (iso: string) => formatDate(new Date(iso + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale })
  const rows: ReactNode[] = []

  const apt = consultationCard(settings, today)
  const c = settings.consultation
  if (apt && c) {
    const who = c.doctor ?? kindLabel(kindOf(c), t.consultation)
    const title = format(apt === 'soon' ? r.aptSoonTitle : r.aptAfterTitle, { date: day(c.date) }, language)
    rows.push(
      <Row
        key="apt"
        icon={IconCalendarEvent}
        tint="var(--cat-mood-soft)"
        ink="var(--cat-mood)"
        title={title}
        sub={apt === 'soon' ? `${who} · ${format(r.aptInDays, { n: daysUntil(c, today) }, language)}` : r.aptAfterSub}
        action={apt === 'soon' ? t.consultation.prepare : t.consultation.note}
        onAction={() => setAppointment({ after: apt === 'after' })}
        laterLabel={format(r.laterOf, { what: title }, language)}
        onLater={() => void updateSettings({ consultationCardClosed: { date: c.date, kind: apt } })}
      />
    )
  }

  const pre = prescriptionCard(settings, today)
  const p = settings.prescription
  if (pre && p) {
    rows.push(
      <Row
        key="prescription"
        icon={IconPill}
        tint="var(--cat-meds-soft)"
        ink="var(--cat-meds)"
        title={t.prescription.cardLabel}
        sub={format(pre === 'soon' ? r.prescriptionSoonSub : r.prescriptionEndedSub, { date: day(prescriptionEnd(p)) }, language)}
        action={t.prescription.done}
        onAction={() => {
          void updateSettings({ prescriptionCardState: closeCard(p) })
          setRenewing(true)
        }}
        laterLabel={t.prescription.later}
        onLater={() => void updateSettings({ prescriptionCardState: snoozeCard(p, today) })}
      />
    )
  }

  // From 15 December to 15 January: the year is ready. Once opened or put off, it goes for that year.
  if (review && entryCardYear(today, settings.yearCardDone) === review.year) {
    const title = format(t.year.tileTitle, { year: review.year }, language)
    rows.push(
      <Row
        key="year"
        icon={IconConfetti}
        tint="linear-gradient(135deg,#ffe3d1,#efe2fb)"
        ink={CORAL}
        title={title}
        sub={r.yearSub}
        action={r.yearOpen}
        onAction={() => setStory(review)}
        laterLabel={format(r.laterOf, { what: title }, language)}
        onLater={() => void updateSettings({ yearCardDone: review.year })}
      />
    )
  }

  return (
    <>
      {rows.length > 0 && (
        <Card className="!py-2">
          <section aria-labelledby="reminders-title">
            <h2 id="reminders-title" className="text-caption font-semibold uppercase tracking-[0.06em] pt-2" style={{ color: 'var(--color-ink-muted)' }}>
              {r.title}
            </h2>
            <ul>{rows}</ul>
          </section>
        </Card>
      )}
      {appointment && c && (
        <Suspense fallback={null}>
          <ConsultationSheet settings={settings} today={today} startAfter={appointment.after} onClose={() => setAppointment(null)} />
        </Suspense>
      )}
      {renewing && <PrescriptionSheet settings={settings} today={today} initialStart={today} onClose={() => setRenewing(false)} />}
      {story && (
        <Suspense fallback={null}>
          <YearStory review={story} onClose={() => setStory(null)} />
        </Suspense>
      )}
    </>
  )
}

/** One thing to remember: its sign, what it is in a few words, the one thing to do, and a ✕ to put it off. */
function Row({
  icon: I,
  tint,
  ink,
  title,
  sub,
  action,
  onAction,
  laterLabel,
  onLater,
}: {
  icon: Icon
  tint: string
  ink: string
  title: string
  sub: string
  action: string
  onAction: () => void
  laterLabel: string
  onLater: () => void
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 py-2.5 border-t first:border-t-0" style={{ borderColor: 'var(--color-hairline)' }}>
      <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style={{ background: tint, color: ink }} aria-hidden>
        <I size={20} stroke={1.8} />
      </span>
      {/* At least 8 rem for the words: with large text, the buttons go under them rather than leave a few letters per line. */}
      <span className="flex-1 min-w-[8rem]">
        <span className="block text-body font-semibold leading-snug">{title}</span>
        <span className="block text-caption" style={{ color: 'var(--color-ink-muted)' }}>
          {sub}
        </span>
      </span>
      <button type="button" onClick={onAction} className="min-h-11 ml-auto shrink-0 px-1 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
        {action}
      </button>
      <button type="button" onClick={onLater} aria-label={laterLabel} title={laterLabel} className="w-11 min-h-11 -mr-3 shrink-0 flex items-center justify-center" style={{ color: 'var(--color-ink-muted)' }}>
        <IconX size={18} stroke={1.8} aria-hidden />
      </button>
    </li>
  )
}
