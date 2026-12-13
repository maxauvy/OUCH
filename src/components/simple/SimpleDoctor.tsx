import { Suspense, lazy, useState } from 'react'
import { IconFileText } from '@tabler/icons-react'
import { useTranslation } from '../../i18n'
import { SimpleScreen } from './SimpleScreen'
import { SIMPLE_TEXT } from './simpleUi'

const DoctorReportPage = lazy(() => import('../../pages/DoctorReportPage').then((m) => ({ default: m.DoctorReportPage })))

/** « Mon médecin », the second tab of the « Version simple »: one sentence and one button, which opens the doctor's report. */
export function SimpleDoctor() {
  const t = useTranslation().simple
  const [reporting, setReporting] = useState(false)

  if (reporting) {
    return (
      <Suspense fallback={null}>
        <DoctorReportPage onBack={() => setReporting(false)} />
      </Suspense>
    )
  }

  return (
    <div className="pb-28">
      <SimpleScreen title={t.doctorTitle} lead={t.doctorBody} listen={[t.doctorTitle, t.doctorBody, t.doctorOpen].join('. ')}>
        <button
          type="button"
          onClick={() => setReporting(true)}
          className="min-h-[64px] rounded-full flex items-center justify-center gap-3 font-bold"
          style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)', fontSize: SIMPLE_TEXT.button }}
        >
          <IconFileText size={26} stroke={2} aria-hidden />
          {t.doctorOpen}
        </button>
      </SimpleScreen>
    </div>
  )
}
