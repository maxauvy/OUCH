import { Suspense, useRef, useState, useEffect } from 'react'
import { lazyPage } from '../lib/lazyPage'
import { format as formatDate } from 'date-fns'
import { IconCalendarCheck, IconCalendarHeart, IconFileText, IconMessageQuestion, IconNotes, IconPill, IconFolder, IconUsers } from '@tabler/icons-react'
import { useSettings } from '../hooks/useSettings'
import { consultationCard, daysUntil, hasNotes, kindOf, pastConsultations } from '../lib/consultation'
import { prescriptionEnd } from '../lib/prescription'
import { todayISO } from '../lib/dates'
import { format, useLanguage, useLocale, useTranslation } from '../i18n'
import { Card } from '../components/ui/Card'
import { LinkRow } from '../components/ui/LinkRow'
import { Footer } from '../components/layout/Footer'
import { AppointmentNotes } from '../components/consultation/AppointmentNotes'
import { ConsultationSheet } from '../components/consultation/ConsultationSheet'
import { PastConsultationSheet } from '../components/consultation/PastConsultationSheet'
import { GroupCaption } from '../components/ui/Card'
import type { PastConsultation } from '../db/types'
import { useRichLook } from '../lib/look'
import { PageSky } from '../components/entry/TodaySky'
import { kindLabel } from '../components/consultation/kindLabel'
import { PhysioSeriesCard } from '../components/physio/PhysioSeriesCard'
import { usePhysio } from '../hooks/usePhysio'
import { useMedications } from '../hooks/useMedications'
import { isStopped } from '../lib/medications'
import { TreatmentsPage } from './TreatmentsPage'
import { useEarlyAccess } from '../lib/earlyAccess'
import { carerPages, type Carer } from '../lib/carers'
import { ShowToSheet, type ShowToPick } from '../components/consultation/ShowToSheet'

// Loaded on demand, and fetched once this page has been drawn: opened for the first time, they would otherwise show an empty page while their code comes.
const { Page: CareSheetPage, load: loadCareSheet } = lazyPage(() => import('./CareSheetPage').then((m) => m.CareSheetPage))
const { Page: PhysioPage, load: loadPhysio } = lazyPage(() => import('./PhysioPage').then((m) => m.PhysioPage))
const { Page: PharmacyPage, load: loadPharmacy } = lazyPage(() => import('./PharmacyPage').then((m) => m.PharmacyPage))
const { Page: PsySessionPage, load: loadPsy } = lazyPage(() => import('./PsySessionPage').then((m) => m.PsySessionPage))
const { Page: MdphPage, load: loadMdph } = lazyPage(() => import('./MdphPage').then((m) => m.MdphPage))
const { Page: DoctorReportPage, load: loadDoctorReport } = lazyPage(() => import('./DoctorReportPage').then((m) => m.DoctorReportPage))

/**
 * Everything that prepares a visit to the doctor, in one place: the appointment, its questions, the report, the treatments and the
 * prescription. `openTreatments`: open « Mes traitements » at once (asked from the settings or the journal).
 */
export function ConsultationPage({
  openTreatments = false,
  openCarer,
}: {
  openTreatments?: boolean
  /** Opens on a carer's page: « Pour ton kiné » (asked from the day's page). */
  openCarer?: Exclude<Carer, 'doctor'>
}) {
  const i18n = useTranslation()
  const t = i18n.consultation
  const language = useLanguage()
  const { dateFnsLocale, intlLocale } = useLocale()
  const settings = useSettings()
  const today = todayISO()
  const [sheet, setSheet] = useState<'appointment' | 'after' | null>(null)
  const [treatments, setTreatments] = useState(openTreatments)
  const treatmentsRow = useRef<HTMLButtonElement>(null)
  const treatmentsFrom = useRef(false)
  const medications = useMedications()
  const [reporting, setReporting] = useState(false)
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300))
    idle(() => {
      void loadDoctorReport()
      void loadCareSheet()
      void loadMdph()
      void loadPhysio()
      void loadPsy()
      void loadPharmacy()
    })
  }, [])
  const [careSheet, setCareSheet] = useState(false)
  const [mdph, setMdph] = useState(false)
  const [physioPage, setPhysioPage] = useState(openCarer === 'physio')
  const physio = usePhysio(settings)
  // « Pour ta séance » (early access): the screen for the psychologist.
  const earlyAccess = useEarlyAccess()
  const [psyPage, setPsyPage] = useState(openCarer === 'psy')
  const [pharmacyPage, setPharmacyPage] = useState(openCarer === 'pharmacy')
  const mdphRow = useRef<HTMLButtonElement>(null)
  const mdphFrom = useRef(false)
  const [openPast, setOpenPast] = useState<PastConsultation | null>(null)
  const reportButton = useRef<HTMLButtonElement>(null)
  // The weather look: no dark block; the appointment in a light card with a small calendar page, one filled button, tiles for the rest.
  const rich = useRichLook()
  const returning = useRef(false)
  // « Montrer à… »: one row for every screen made for someone else, opening a sheet that asks who the person is seeing.
  const [showTo, setShowTo] = useState(false)
  const showToRow = useRef<HTMLButtonElement>(null)
  // Which page the focus returns to: the « Montrer à… » row (a page opened from its sheet), or the report's button.
  const showToFrom = useRef(false)

  // Back from a page: focus returns to what opened it.
  useEffect(() => {
    if (reporting || careSheet || mdph || treatments || physioPage || pharmacyPage || psyPage || !returning.current) return
    returning.current = false
    ;(treatmentsFrom.current ? treatmentsRow.current : mdphFrom.current ? mdphRow.current : showToFrom.current ? showToRow.current : reportButton.current)?.focus()
    mdphFrom.current = false
    treatmentsFrom.current = false
    showToFrom.current = false
  }, [reporting, careSheet, mdph, treatments, physioPage, pharmacyPage, psyPage])
  // Back from any page: focus goes back to what opened it (the report's button unless a row says otherwise).
  const back = (close: () => void) => () => {
    returning.current = true
    close()
  }

  if (treatments) {
    return (
      <TreatmentsPage
        onBack={() => {
          returning.current = true
          treatmentsFrom.current = true
          setTreatments(false)
        }}
      />
    )
  }

  if (reporting) {
    return (
      <Suspense fallback={null}>
        <DoctorReportPage onBack={back(() => setReporting(false))} />
      </Suspense>
    )
  }

  if (careSheet) {
    return (
      <Suspense fallback={null}>
        <CareSheetPage onBack={back(() => setCareSheet(false))} />
      </Suspense>
    )
  }

  if (mdph) {
    return (
      <Suspense fallback={null}>
        <MdphPage
          onBack={() => {
            returning.current = true
            mdphFrom.current = true
            setMdph(false)
          }}
        />
      </Suspense>
    )
  }

  if (physioPage) {
    return (
      <Suspense fallback={null}>
        <PhysioPage onBack={back(() => setPhysioPage(false))} />
      </Suspense>
    )
  }

  if (pharmacyPage) {
    return (
      <Suspense fallback={null}>
        <PharmacyPage onBack={back(() => setPharmacyPage(false))} />
      </Suspense>
    )
  }

  if (psyPage) {
    return (
      <Suspense fallback={null}>
        <PsySessionPage onBack={back(() => setPsyPage(false))} />
      </Suspense>
    )
  }

  const c = settings.consultation
  const p = settings.prescription
  // The next appointment is with the psychologist: its big button opens « Pour ta séance », as for the physio.
  const carers = carerPages(settings, earlyAccess)
  const psyOn = carers.includes('psy')
  const psyNext = psyOn && !!c && kindOf(c) === 'psy'
  // « Suivi kiné »: the next appointment is with the physio, so its big button opens the screen for them, and the report moves to a tile.
  const kineNext = physio && !!c && kindOf(c) === 'kine'
  const day = (iso: string) => formatDate(new Date(iso + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale })
  const n = c ? daysUntil(c, today) : 0
  const when = !c ? '' : n > 0 ? format(t.inDays, { n }, language) : n === 0 ? t.todayLabel : t.passedLabel
  // The note on what was said: from the day itself (whatever was closed on the day's page), then as long as its card asks for it.
  const afterKind = (!!c && n === 0) || consultationCard(settings, today) === 'after'
  // What was written for the appointment is read on its card; from the day itself, the questions can be ticked there.
  const notes = c && hasNotes(c) ? <AppointmentNotes consultation={c} ticking={n <= 0} onEdit={() => setSheet('appointment')} /> : null
  const past = pastConsultations(settings)
  const who = c ? [kindLabel(kindOf(c), t), c.doctor].filter(Boolean).join(' · ') : ''

  // « Montrer à… »: the page picked in the sheet; back from it, the focus returns to the row.
  const pickShowTo = (pick: ShowToPick) => {
    setShowTo(false)
    showToFrom.current = true
    if (pick === 'doctor') setReporting(true)
    else if (pick === 'stranger') setCareSheet(true)
    else if (pick === 'physio') setPhysioPage(true)
    else if (pick === 'pharmacy') setPharmacyPage(true)
    else setPsyPage(true)
  }
  // Its hint names who is in the sheet: « Ton médecin, ton kiné ou quelqu’un qui ne te connaît pas ».
  const whoList = new Intl.ListFormat(intlLocale, { type: 'disjunction' }).format([...carers.map((k) => t.showToWho[k]), t.showToWho.stranger])
  const showToHint = whoList.charAt(0).toLocaleUpperCase(intlLocale) + whoList.slice(1)
  // « Mes traitements »: how many are taken now, and until when the prescription runs.
  const current = (medications ?? []).filter((m) => !isStopped(m)).length
  const treatmentsHint = [
    current > 0 ? format(i18n.treatments.rowCount, { n: current }, language) : i18n.treatments.rowNone,
    p ? format(i18n.treatments.rowPrescription, { date: day(prescriptionEnd(p)) }, language) : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const treatmentsCard = (
    <Card>
      <LinkRow buttonRef={treatmentsRow} icon={IconPill} title={i18n.medications.title} hint={treatmentsHint} onClick={() => setTreatments(true)} />
    </Card>
  )

  // What goes with this appointment, under it: the note after it, and the report when the next one is with the physio.
  const hasAppointmentRows = afterKind || kineNext || psyNext
  const appointmentRows = (
    <>
      {afterKind && <LinkRow icon={IconNotes} title={kineNext ? i18n.physio.afterRow : t.afterRow} hint={kineNext ? i18n.physio.afterRowHint : t.afterRowHint} onClick={() => setSheet('after')} />}
      {(kineNext || psyNext) && <LinkRow icon={IconFileText} title={i18n.physio.reportTile} hint={i18n.physio.reportTileHint} onClick={() => setReporting(true)} />}
    </>
  )
  // The screens made for someone else, behind one row; then the MDPH file, which is for no one in particular.
  const otherCarers = (
    <>
      <section aria-labelledby="show-to-title" className="flex flex-col gap-2">
        <GroupCaption>
          <span id="show-to-title">{t.showToSection}</span>
        </GroupCaption>
        <Card>
          <LinkRow buttonRef={showToRow} icon={IconUsers} title={t.showToRow} hint={showToHint} onClick={() => setShowTo(true)} />
        </Card>
      </section>
      <section aria-labelledby="papers-title" className="flex flex-col gap-2">
        <GroupCaption>
          <span id="papers-title">{t.papersTitle}</span>
        </GroupCaption>
        <Card>
          <LinkRow buttonRef={mdphRow} icon={IconFolder} title={i18n.mdph.row} hint={i18n.mdph.rowHint} onClick={() => setMdph(true)} />
        </Card>
      </section>
    </>
  )

  return (
    <div className="wide-page relative isolate flex flex-col gap-4 px-4 pt-4 pb-28">
      <PageSky />
      <div className="px-1">
        <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
          {t.pageKicker}
        </p>
        <h1 className="page-title dawn-title text-title font-bold leading-tight">{i18n.tabs.consultation}</h1>
      </div>

      <div className="cols">
      <div className="cols-a">
      {rich ? (
        <>
          <section aria-label={c ? t.nextTitle : t.noneTitle} className="rounded-[var(--radius-card)] p-[18px] flex flex-col gap-4" style={{ background: 'var(--color-surface)', border: 'var(--card-border, none)', boxShadow: 'var(--card-shadow)' }}>
            <div className="flex items-center gap-3.5">
              {/* A small calendar page: the month and the day once an appointment is noted, an empty page until then. */}
              <span className="w-[58px] shrink-0 rounded-2xl overflow-hidden text-center" style={{ boxShadow: 'inset 0 0 0 1px var(--color-hairline)' }} aria-hidden>
                <span className="block text-[11px] font-bold uppercase tracking-wide py-0.5" style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)' }}>
                  {c ? formatDate(new Date(c.date + 'T00:00:00'), 'MMM', { locale: dateFnsLocale }).replace('.', '') : '\u00a0'}
                </span>
                <span className="sky-title flex items-center justify-center h-11 text-[26px] font-extrabold" style={{ color: c ? 'var(--color-ink)' : 'var(--color-ink-muted)' }}>
                  {c ? formatDate(new Date(c.date + 'T00:00:00'), 'd') : <IconCalendarHeart size={22} stroke={1.6} />}
                </span>
              </span>
              <div className="min-w-0">
                {c && <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>{t.nextTitle}</p>}
                <h2 className="section-title text-heading font-bold leading-snug">{c ? day(c.date) : t.noneTitle}</h2>
                <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>
                  {c ? [when, who].filter(Boolean).join(' · ') : t.noneHint}
                </p>
              </div>
            </div>
            {notes}
            <div className="flex flex-col gap-2">
              <button
                ref={reportButton}
                data-tour="report"
                type="button"
                onClick={() => (kineNext ? setPhysioPage(true) : psyNext ? setPsyPage(true) : setReporting(true))}
                // The day of the appointment, the questions come first: the report steps back.
                className={notes && n <= 0 ? 'btn-secondary' : 'btn-primary'}
              >
                <IconFileText size={18} aria-hidden />
                {kineNext ? i18n.physio.screenButton : psyNext ? i18n.psySession.title : t.prepareReport}
              </button>
              {!notes && (
                <button type="button" onClick={() => setSheet('appointment')} className="btn-secondary">
                  {c ? <IconMessageQuestion size={18} aria-hidden /> : <IconCalendarHeart size={18} aria-hidden />}
                  <span>
                    {c ? t.questionsRow : t.addAppointment}
                    {c && <span className="font-normal">{` · ${t.questionsNone}`}</span>}
                  </span>
                </button>
              )}
            </div>
            {hasAppointmentRows && <div className="flex flex-col border-t -mb-2" style={{ borderColor: 'var(--color-hairline)' }}>{appointmentRows}</div>}
          </section>

          {treatmentsCard}

          {physio && <PhysioSeriesCard settings={settings} today={today} onOpen={() => setPhysioPage(true)} showButton={false} />}
        </>
      ) : (
        <>
      <section
        aria-label={c ? t.nextTitle : t.noneTitle}
        className="rounded-[var(--radius-card)] p-5 flex flex-col gap-3"
        style={{ background: 'var(--cta-bg, var(--color-brand))', color: 'var(--color-on-brand)' }}
      >
        <div>
          <p className="text-caption opacity-90">{c ? t.nextTitle : t.noneTitle}</p>
          {c ? (
            <>
              <p className="text-display font-bold leading-tight">{day(c.date)}</p>
              <p className="text-body opacity-95">{[when, who].filter(Boolean).join(' · ')}</p>
            </>
          ) : (
            <p className="text-body mt-1 opacity-95">{t.noneHint}</p>
          )}
        </div>
        <button
          ref={reportButton}
          data-tour="report"
          type="button"
          onClick={() => (kineNext ? setPhysioPage(true) : psyNext ? setPsyPage(true) : setReporting(true))}
          className="inline-flex items-center justify-center gap-2 min-h-12 rounded-[var(--radius-control)] text-body font-semibold"
          style={{ background: 'var(--color-surface)', color: 'var(--color-brand)' }}
        >
          <IconFileText size={18} aria-hidden />
          {kineNext ? i18n.physio.screenButton : psyNext ? i18n.psySession.title : t.prepareReport}
        </button>
      </section>

      <Card>
        <div className="flex flex-col">
          {notes ?? (
            <LinkRow
              icon={c ? IconMessageQuestion : IconCalendarHeart}
              title={c ? t.questionsRow : t.addAppointment}
              hint={c ? t.questionsNone : undefined}
              onClick={() => setSheet('appointment')}
            />
          )}
          {appointmentRows}
        </div>
      </Card>

      {physio && <PhysioSeriesCard settings={settings} today={today} onOpen={() => setPhysioPage(true)} showButton={false} />}

      {treatmentsCard}
        </>
      )}
      </div>

      <div className="cols-b">
      {otherCarers}

      {past.length > 0 && (
        <section aria-labelledby="past-title" className="flex flex-col gap-2">
          <GroupCaption>
            <span id="past-title">{t.pastTitle}</span>
          </GroupCaption>
          <Card>
            <div className="flex flex-col">
              {past.map((p) => (
                <LinkRow
                  key={`${p.date}-${p.kind}`}
                  icon={IconCalendarCheck}
                  title={`${day(p.date)} ${p.date.slice(0, 4)}`}
                  hint={[kindLabel(p.kind, t), p.doctor, p.notes && p.notes.length > 60 ? `${p.notes.slice(0, 60)}…` : p.notes].filter(Boolean).join(' · ')}
                  onClick={() => setOpenPast(p)}
                />
              ))}
            </div>
          </Card>
          <p className="text-caption px-1" style={{ color: 'var(--color-ink-muted)' }}>
            {physio ? i18n.physio.pastHint : t.pastHint}
          </p>
        </section>
      )}

      <p className="text-caption px-1" style={{ color: 'var(--color-ink-muted)' }}>
        {t.reportNote}
      </p>
      </div>
      </div>
      <Footer />

      {(sheet === 'appointment' || sheet === 'after') && (
        <ConsultationSheet settings={settings} today={today} startAfter={sheet === 'after'} onSeeReport={() => { setSheet(null); setReporting(true) }} onClose={() => setSheet(null)} />
      )}
      {showTo && <ShowToSheet carers={carers} onPick={pickShowTo} onClose={() => setShowTo(false)} />}
      {openPast && <PastConsultationSheet settings={settings} past={openPast} onClose={() => setOpenPast(null)} />}
    </div>
  )
}
