import { useEffect, useState } from 'react'
import { IconPills, IconChartLine, IconPill } from '@tabler/icons-react'
import { useSettings } from '../hooks/useSettings'
import { updateSettings } from '../db'
import { prescriptionEnd } from '../lib/prescription'
import { todayISO } from '../lib/dates'
import { format as formatDate } from 'date-fns'
import { format, useLanguage, useLocale, useTranslation } from '../i18n'
import { Card } from '../components/ui/Card'
import { LinkRow } from '../components/ui/LinkRow'
import { PageBack } from '../components/layout/PageBack'
import { Footer } from '../components/layout/Footer'
import { MedicationsSection } from '../components/settings/MedicationsSection'
import { PrescriptionSheet } from '../components/prescription/PrescriptionSheet'
import { useTreatmentsNav } from '../components/treatments/treatmentsNav'
import { useEarlyAccess } from '../lib/earlyAccess'
import { PharmacyPage } from './PharmacyPage'

/**
 * « Mes traitements », in Consultations: the one home of what the person takes (the list, a dose changed, a treatment stopped) and of
 * the prescription, where a visit to the doctor is prepared. What the treatments did is read in the journal, a tap away.
 */
export function TreatmentsPage({ onBack }: { onBack: () => void }) {
  const i18n = useTranslation()
  const t = i18n.treatments
  const language = useLanguage()
  const { dateFnsLocale } = useLocale()
  const settings = useSettings()
  const nav = useTreatmentsNav()
  const today = todayISO()
  const [renewing, setRenewing] = useState(false)
  // « Pour ton pharmacien » (early access): the last four weeks as a pill organiser, to show at the counter.
  const earlyAccess = useEarlyAccess()
  const [pharmacy, setPharmacy] = useState(false)
  const tracked = settings.enabledFactors.includes('medications')
  const p = settings.prescription
  const day = (iso: string) => formatDate(new Date(iso + 'T00:00:00'), 'd MMMM', { locale: dateFnsLocale })
  const prescriptionHint = p ? [format(i18n.prescription.settingsCurrent, { end: day(prescriptionEnd(p)) }, language), p.label].filter(Boolean).join(' · ') : i18n.prescription.settingsNone

  useEffect(() => {
    if (!pharmacy) window.scrollTo(0, 0)
  }, [pharmacy])

  if (pharmacy) return <PharmacyPage onBack={() => setPharmacy(false)} />

  return (
    <PageBack label={i18n.tabs.consultation} onBack={onBack}>
      <div className="flex flex-col gap-4 px-4 pt-2 pb-28">
        <div className="px-1">
          <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
            {t.kicker}
          </p>
          <h1 className="page-title dawn-title text-title font-bold leading-tight">{i18n.medications.title}</h1>
        </div>

        <Card>
          {tracked ? (
            <MedicationsSection />
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-body">{t.notTracked}</p>
              <button
                type="button"
                onClick={() => void updateSettings({ enabledFactors: [...settings.enabledFactors, 'medications'] })}
                className="btn-secondary self-start"
              >
                {t.startTracking}
              </button>
            </div>
          )}
        </Card>

        <Card>
          <LinkRow icon={IconPill} title={i18n.consultation.prescriptionRow} hint={prescriptionHint} onClick={() => setRenewing(true)} />
        </Card>

        {tracked && earlyAccess && settings.pharmacyScreen && (
          <Card>
            <LinkRow icon={IconPills} title={i18n.pharmacy.row} hint={i18n.pharmacy.rowHint} onClick={() => setPharmacy(true)} />
          </Card>
        )}

        {tracked && nav && (
          <Card>
            <LinkRow icon={IconChartLine} title={t.effectsRow} hint={t.effectsHint} onClick={nav.openEffects} />
          </Card>
        )}
        <Footer />
      </div>
      {renewing && <PrescriptionSheet settings={settings} today={today} onClose={() => setRenewing(false)} />}
    </PageBack>
  )
}
