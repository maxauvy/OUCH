import { useState } from 'react'
import { IconLock, IconMoon, IconPill, IconPlus, IconSun, IconSunrise, IconUsers, IconInfoCircle, IconX, type Icon } from '@tabler/icons-react'
import { db, getSettings, updateSettings } from '../../db'
import type { FactorKey } from '../../db/types'
import { format, useLanguage, useTranslation } from '../../i18n'
import { todayISO } from '../../lib/dates'
import { newMedicationId, sameName } from '../../lib/medications'
import { MOMENTS, dailyMedication, questionCount, type Moment } from '../../lib/simpleVersion'
import { PainFaceIcon, SleepFaceIcon } from './Faces'
import { SimpleNav, SimpleScreen, YesNo } from './SimpleScreen'
import { SIMPLE_CARD, SIMPLE_TEXT, useFocusOnChange } from './simpleUi'

type Step = 'name' | 'meds' | 'med' | 'ready'
interface Draft {
  name: string
  moments: Moment[]
}

const MOMENT_ICONS: Record<Moment, Icon> = { morning: IconSunrise, noon: IconSun, evening: IconMoon }
const FIELD = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 2px var(--color-brand)' } as const

/**
 * The setup of the « Version simple », from the welcome screen's third door or a link a carer hands out: the first name (optional), the
 * medications taken every day, and what OUCH will ask. No illness, no indicators to choose: someone helping can add them later in
 * Réglages. The reminder is not asked here: it is offered on the second or third day, as for everyone.
 */
export function SimpleSetup({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const t = useTranslation().simple
  const language = useLanguage()
  const [step, setStep] = useState<Step>('name')
  const [name, setName] = useState('')
  const [takesMeds, setTakesMeds] = useState<boolean | undefined>(undefined)
  const [meds, setMeds] = useState<Draft[]>([])
  const [draft, setDraft] = useState<Draft>({ name: '', moments: [] })
  const [saving, setSaving] = useState(false)
  const titleRef = useFocusOnChange(step)

  const stepNumber = step === 'name' ? 1 : step === 'ready' ? 3 : 2
  const progress = { label: format(t.step, { n: stepNumber, total: 3 }, language), n: stepNumber, total: 3 }
  // The medication being typed counts once it has a name.
  const allMeds = draft.name.trim() ? [...meds, draft] : meds

  function addAnother() {
    if (!draft.name.trim()) return
    setMeds([...meds, draft])
    setDraft({ name: '', moments: [] })
  }

  async function finish() {
    setSaving(true)
    const list = takesMeds ? allMeds : []
    const existing = await db.medications.toArray()
    const now = Date.now()
    const start = todayISO()
    for (const m of list) {
      if (existing.some((e) => sameName(e.name, m.name))) continue
      await db.medications.add(dailyMedication({ id: newMedicationId(), name: m.name, moments: m.moments, start, now }))
    }
    const factors: FactorKey[] = ['sleep', 'painLocations', 'notes', ...(list.length ? (['medications'] as const) : [])]
    const settings = await getSettings()
    await updateSettings({
      displayName: name.trim() || settings.displayName,
      simpleVersion: true,
      enabledFactors: factors,
      // Chosen here, once and for all: no invitation to pick more indicators.
      indicatorInviteDone: true,
    })
    onDone()
  }

  if (step === 'name') {
    return (
      <SimpleScreen
        progress={progress}
        title={t.nameTitle}
        lead={t.nameHint}
        listen={[t.nameTitle, t.nameHint, t.namePrivate].join('. ')}
        titleRef={titleRef}
        footer={<SimpleNav back={onBack} backLabel={t.back} next={() => setStep('meds')} nextLabel={t.next} />}
      >
        <label className="flex flex-col gap-2">
          <span className="font-bold" style={{ fontSize: '1.125rem' }}>
            {t.nameLabel}
          </span>
          <input
            type="text"
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            className="min-h-[64px] rounded-[18px] px-[18px] font-semibold"
            style={{ ...FIELD, fontSize: '1.5rem' }}
          />
        </label>
        <Note icon={IconLock}>{t.namePrivate}</Note>
      </SimpleScreen>
    )
  }

  if (step === 'meds') {
    return (
      <SimpleScreen
        progress={progress}
        title={t.medsTitle}
        listen={[t.medsTitle, t.yes, t.no, t.medsHelp, t.medsNotHere].join('. ')}
        titleRef={titleRef}
        footer={<SimpleNav back={() => setStep('name')} backLabel={t.back} next={() => setStep(takesMeds ? 'med' : 'ready')} nextLabel={t.next} nextDisabled={takesMeds === undefined} />}
      >
        <YesNo value={takesMeds} onChange={setTakesMeds} yes={t.yes} no={t.no} label={t.medsTitle} />
        <div className="flex flex-col gap-3 rounded-[20px] p-4" style={{ background: 'color-mix(in srgb, var(--color-surface) 60%, transparent)' }}>
          <Note icon={IconUsers}>{t.medsHelp}</Note>
          <Note icon={IconInfoCircle}>{t.medsNotHere}</Note>
        </div>
      </SimpleScreen>
    )
  }

  if (step === 'med') {
    const toggle = (m: Moment) => setDraft((d) => ({ ...d, moments: d.moments.includes(m) ? d.moments.filter((x) => x !== m) : [...d.moments, m] }))
    return (
      <SimpleScreen
        progress={progress}
        title={t.medDetailTitle}
        listen={[t.medDetailTitle, t.medName, t.medWhen, ...MOMENTS.map((m) => t.moments[m]), t.medWhenHint].join('. ')}
        titleRef={titleRef}
        footer={<SimpleNav back={() => setStep('meds')} backLabel={t.back} next={() => setStep('ready')} nextLabel={t.next} nextDisabled={allMeds.length === 0} />}
      >
        {meds.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="font-bold" style={{ fontSize: '1.125rem' }}>
              {t.medList}
            </p>
            <ul className="flex flex-col gap-2">
              {meds.map((m, i) => (
                <li key={i} className="flex items-center gap-3 rounded-[18px] pl-4 pr-2 min-h-[56px]" style={SIMPLE_CARD}>
                  <IconPill size={24} stroke={1.8} aria-hidden style={{ color: 'var(--color-brand)' }} />
                  <span className="flex-1 font-semibold break-words" style={{ fontSize: '1.1875rem' }}>
                    {m.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMeds(meds.filter((_, j) => j !== i))}
                    aria-label={format(t.medRemove, { name: m.name }, language)}
                    className="w-11 h-11 rounded-full flex items-center justify-center"
                    style={{ color: 'var(--color-ink-muted)' }}
                  >
                    <IconX size={22} stroke={2} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <label className="flex flex-col gap-2">
          <span className="font-bold" style={{ fontSize: SIMPLE_TEXT.lead }}>
            {t.medName}
          </span>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            maxLength={60}
            className="min-h-[64px] rounded-[18px] px-[18px] font-semibold"
            style={{ ...FIELD, fontSize: '1.5rem' }}
          />
        </label>
        <div role="group" aria-labelledby="simple-med-when" className="flex flex-col gap-2">
          <p id="simple-med-when" className="font-bold" style={{ fontSize: SIMPLE_TEXT.lead }}>
            {t.medWhen}
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {MOMENTS.map((m) => {
              const on = draft.moments.includes(m)
              const I = MOMENT_ICONS[m]
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(m)}
                  className="min-h-[100px] rounded-[20px] flex flex-col items-center justify-center gap-2 font-bold"
                  style={{ ...SIMPLE_CARD, fontSize: '1.25rem', color: 'var(--color-ink)', ...(on ? { background: 'var(--color-brand-soft)', boxShadow: 'inset 0 0 0 3px var(--color-brand)' } : {}) }}
                >
                  <I size={34} stroke={1.8} aria-hidden style={{ color: 'var(--color-brand)' }} />
                  {t.moments[m]}
                </button>
              )
            })}
          </div>
          <p style={{ fontSize: '1.0625rem', color: 'var(--color-ink-muted)' }}>{t.medWhenHint}</p>
        </div>
        <button type="button" onClick={addAnother} disabled={!draft.name.trim()} className="min-h-11 self-start flex items-center gap-2.5 font-bold text-left disabled:opacity-45" style={{ color: 'var(--color-brand)', fontSize: SIMPLE_TEXT.lead }}>
          <IconPlus size={24} stroke={2.2} aria-hidden />
          {t.medAdd}
        </button>
      </SimpleScreen>
    )
  }

  // Ready: what OUCH will ask each day.
  const withMeds = !!takesMeds && allMeds.length > 0
  const questions: { picture: React.ReactNode; text: string }[] = [
    { picture: <PainFaceIcon face={2} size={40} />, text: t.painTitle },
    ...(withMeds
      ? [
          {
            picture: (
              <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }} aria-hidden>
                <IconPill size={26} stroke={1.6} />
              </span>
            ),
            text: t.medTitle,
          },
        ]
      : []),
    { picture: <SleepFaceIcon face={0} size={40} />, text: t.sleepTitle },
  ]
  const title = name.trim() ? format(t.readyTitleName, { name: name.trim() }, language) : t.readyTitle
  const intro = format(t.readyIntro, { n: withMeds ? questionCount(1) : questionCount(0) }, language)
  return (
    <SimpleScreen
      progress={progress}
      title={title}
      lead={intro}
      listen={[title, intro, ...questions.map((q) => q.text), t.readyPrivate].join('. ')}
      titleRef={titleRef}
      footer={<SimpleNav back={() => setStep(takesMeds ? 'med' : 'meds')} backLabel={t.back} next={() => void finish()} nextLabel={t.start} nextDisabled={saving} />}
    >
      <ol className="rounded-[24px] px-5 py-4 flex flex-col gap-3.5 font-semibold" style={{ ...SIMPLE_CARD, fontSize: '1.25rem' }}>
        {questions.map((q) => (
          <li key={q.text} className="flex items-center gap-3.5">
            {q.picture}
            {q.text}
          </li>
        ))}
      </ol>
      <Note icon={IconLock}>{t.readyPrivate}</Note>
    </SimpleScreen>
  )
}

function Note({ icon: I, children }: { icon: Icon; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <I size={28} stroke={1.8} aria-hidden className="shrink-0" style={{ color: 'var(--color-brand)' }} />
      <p style={{ fontSize: '1.125rem', lineHeight: 1.4 }}>{children}</p>
    </div>
  )
}
