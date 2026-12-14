import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { IconChevronRight, IconPencil, IconPill, IconWind, IconWoman, type Icon } from '@tabler/icons-react'
import { upsertEntry, useEntry } from '../../hooks/useEntries'
import { useMedications } from '../../hooks/useMedications'
import { useSettings } from '../../hooks/useSettings'
import { updateSettings } from '../../db'
import type { Medication } from '../../db/types'
import { format, useLanguage, useTranslation } from '../../i18n'
import { todayISO } from '../../lib/dates'
import { hasPain } from '../../lib/loggedEntries'
import { periodOn } from '../../lib/medications'
import { answerIntake, dailyMedications, faceForPain, faceForSleep, momentsText, painForFace, questionCount, sleepForFace, type PainFace, type SleepFace } from '../../lib/simpleVersion'
import { useOpenRelief } from '../relief/reliefContext'
import { BodyMap } from '../entry/BodyMap'
import { ModalSheet } from '../ui/ModalSheet'
import { PainFaceIcon, SleepFaceIcon } from './Faces'
import { ChoiceRow, SimpleNav, SimpleScreen, YesNo } from './SimpleScreen'
import { SIMPLE_CARD, SIMPLE_TEXT, useFocusOnChange } from './simpleUi'
import { useAppointmentLine } from './SimpleAppointment'

const PAIN_FACE_LIST: PainFace[] = [0, 1, 2, 3, 4]
const SLEEP_FACE_LIST: SleepFace[] = [0, 1, 2]

/**
 * The day's page of the « Version simple »: the pain, each medication taken every day, the sleep, one per screen; then what was said,
 * with the few things one may add. Each answer is saved as soon as it is touched, in the fields of the full form (lib/simpleVersion.ts).
 * A day already noted, in either form, opens on what was said.
 */
export function SimpleToday({ onAnswering, onOpenSettings }: { onAnswering: (answering: boolean) => void; onOpenSettings: () => void }) {
  const t = useTranslation().simple
  const language = useLanguage()
  const date = todayISO()
  const entry = useEntry(date)
  const settings = useSettings()
  const medications = useMedications()
  const meds = useMemo(() => (medications && settings.enabledFactors.includes('medications') ? dailyMedications(medications, date) : []), [medications, settings.enabledFactors, date])
  const total = questionCount(meds.length)
  const notice = useAppointmentLine(date)
  // The screen asked for; until then, what the day holds decides: what was said if the pain is noted, else the first question.
  const [asked, setAsked] = useState<number | null>(null)
  const step = asked ?? (entry && hasPain(entry) ? total : 0)
  const done = step >= total
  const titleRef = useFocusOnChange(step)

  useEffect(() => {
    onAnswering(!done)
    return () => onAnswering(false)
  }, [done, onAnswering])

  const go = (to: number) => setAsked(Math.max(0, Math.min(total, to)))
  // An answer pins the screen it was given on: the pain just noted must not send the page to what was said.
  const answer = (patch: Parameters<typeof upsertEntry>[1]) => {
    setAsked(step)
    void upsertEntry(date, patch)
  }
  const progress = (n: number) => ({ label: format(t.question, { n, total }, language), n, total })
  const nav = (n: number, canGoOn: boolean) => (
    <SimpleNav back={n > 0 ? () => go(n - 1) : undefined} backLabel={t.back} next={() => go(n + 1)} nextLabel={n === total - 1 ? t.finish : t.next} done={n === total - 1} nextDisabled={!canGoOn} />
  )

  if (done) return <SimpleDone date={date} meds={meds} notice={notice} onChange={() => go(0)} onOpenSettings={onOpenSettings} titleRef={titleRef} />

  // The pain: needed for the day to count, so the way on waits for it.
  if (step === 0) {
    const chosen = entry?.painLevel !== undefined ? faceForPain(entry.painLevel) : undefined
    return (
      <SimpleScreen progress={progress(1)} notice={notice} title={t.painTitle} lead={t.painHint} listen={[t.painTitle, t.painHint, ...t.painFaces].join('. ')} titleRef={titleRef} footer={nav(0, chosen !== undefined)}>
        <div role="radiogroup" aria-label={t.painGroup} className="flex flex-col gap-2.5">
          {PAIN_FACE_LIST.map((face) => (
            <ChoiceRow key={face} picture={<PainFaceIcon face={face} />} label={t.painFaces[face]} checked={chosen === face} onClick={() => answer({ painLevel: painForFace(face), simple: true })} />
          ))}
        </div>
      </SimpleScreen>
    )
  }

  // One screen for each medication taken every day.
  const med = meds[step - 1]
  if (med) {
    const intake = entry?.intakes?.find((i) => i.medicationId === med.id)
    const taken = intake === undefined ? undefined : intake.doses !== 0
    const perDay = periodOn(med, date)?.perDay ?? 1
    const perDayText = momentsText(med, perDay, t.medWhenWords, language === 'fr' ? 'fr-FR' : 'en-GB') ?? format(t.medPerDay, { n: perDay }, language)
    return (
      <SimpleScreen progress={progress(step + 1)} title={t.medTitle} listen={[t.medTitle, med.name, perDayText, t.yes, t.no].join('. ')} titleRef={titleRef} footer={nav(step, true)}>
        <div className="rounded-[24px] p-5 flex items-center gap-4" style={SIMPLE_CARD}>
          <span className="w-[72px] h-[72px] shrink-0 rounded-[22px] flex items-center justify-center" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }} aria-hidden>
            <IconPill size={44} stroke={1.6} />
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <p className="font-bold break-words" style={{ fontSize: '1.5rem' }}>
              {med.name}
            </p>
            <p style={{ fontSize: SIMPLE_TEXT.lead, color: 'var(--color-ink-muted)' }}>{perDayText}</p>
          </div>
        </div>
        <YesNo
          value={taken}
          onChange={(yes) => answer({ intakes: answerIntake(entry?.intakes, med, date, yes) })}
          yes={t.yes}
          no={t.no}
          label={`${t.medTitle} ${med.name}`}
        />
        {meds.length > 1 && step === 1 && (
          <p style={{ fontSize: '1.125rem', lineHeight: 1.45, color: 'var(--color-ink-muted)' }}>{t.medsMore}</p>
        )}
      </SimpleScreen>
    )
  }

  // The sleep: the last question.
  const sleepChosen = entry?.sleepQuality !== undefined ? faceForSleep(entry.sleepQuality) : undefined
  return (
    <SimpleScreen progress={progress(total)} title={t.sleepTitle} listen={[t.sleepTitle, ...t.sleepFaces].join('. ')} titleRef={titleRef} footer={nav(total - 1, true)}>
      <div role="radiogroup" aria-label={t.sleepGroup} className="flex flex-col gap-3">
        {SLEEP_FACE_LIST.map((face) => (
          <ChoiceRow key={face} tall picture={<SleepFaceIcon face={face} size={56} />} label={t.sleepFaces[face]} checked={sleepChosen === face} onClick={() => answer({ sleepQuality: sleepForFace(face) })} />
        ))}
      </div>
    </SimpleScreen>
  )
}

/** What was said today, the way back to the answers, and the few things one may add. */
function SimpleDone({ date, meds, notice, onChange, onOpenSettings, titleRef }: { date: string; meds: Medication[]; notice?: string; onChange: () => void; onOpenSettings: () => void; titleRef: React.Ref<HTMLHeadingElement> }) {
  const t = useTranslation().simple
  const language = useLanguage()
  const entry = useEntry(date)
  const settings = useSettings()
  const openRelief = useOpenRelief()
  const [sheet, setSheet] = useState<'zones' | 'note' | 'leave' | null>(null)
  const [note, setNote] = useState('')

  const lines: { picture: ReactNode; text: string }[] = []
  if (entry?.painLevel !== undefined) {
    const face = faceForPain(entry.painLevel)
    lines.push({ picture: <PainFaceIcon face={face} size={40} />, text: format(t.donePain, { face: t.painFaces[face].toLocaleLowerCase() }, language) })
  }
  for (const med of meds) {
    const intake = entry?.intakes?.find((i) => i.medicationId === med.id)
    if (!intake) continue
    lines.push({
      picture: (
        <span className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }} aria-hidden>
          <IconPill size={26} stroke={1.6} />
        </span>
      ),
      text: format(intake.doses === 0 ? t.doneMedMissed : t.doneMedTaken, { name: med.name }, language),
    })
  }
  if (entry?.sleepQuality !== undefined) {
    const face = faceForSleep(entry.sleepQuality)
    lines.push({ picture: <SleepFaceIcon face={face} size={40} />, text: format(t.doneSleep, { word: t.sleepWords[face] }, language) })
  }

  const extras: { key: string; icon: Icon; label: string; onClick: () => void }[] = []
  if (settings.enabledFactors.includes('painLocations')) extras.push({ key: 'zones', icon: IconWoman, label: t.zones, onClick: () => setSheet('zones') })
  if (settings.enabledFactors.includes('notes'))
    extras.push({
      key: 'note',
      icon: IconPencil,
      label: t.note,
      onClick: () => {
        setNote(entry?.notes ?? '')
        setSheet('note')
      },
    })
  if (openRelief) extras.push({ key: 'breathe', icon: IconWind, label: t.breathe, onClick: () => openRelief('breath') })

  const listen = [t.doneTitle, t.doneIntro, ...lines.map((l) => l.text)].join('. ')

  return (
    <div className="flex flex-col pb-28">
      <SimpleScreen notice={notice} title={t.doneTitle} lead={t.doneIntro} listen={listen} titleRef={titleRef}>
        <div className="rounded-[24px] px-5 py-4 flex flex-col gap-3 font-semibold" style={{ ...SIMPLE_CARD, fontSize: '1.25rem' }}>
          {lines.map((l, i) => (
            <div key={i} className="flex items-center gap-3.5">
              {l.picture}
              <span className="min-w-0 break-words">{l.text}</span>
            </div>
          ))}
          <button type="button" onClick={onChange} className="self-start min-h-11 font-bold underline underline-offset-4" style={{ color: 'var(--color-brand)', fontSize: '1.125rem' }}>
            {t.change}
          </button>
        </div>
        {extras.length > 0 && (
          <>
            <p className="font-bold mt-1" style={{ fontSize: SIMPLE_TEXT.lead }}>
              {t.more}
            </p>
            <div className="rounded-[24px] flex flex-col overflow-hidden" style={SIMPLE_CARD}>
              {extras.map(({ key, icon: I, label, onClick }, i) => (
                <button
                  key={key}
                  type="button"
                  onClick={onClick}
                  className="min-h-[62px] px-[18px] flex items-center gap-3.5 font-semibold text-left"
                  style={{ fontSize: '1.25rem', color: 'var(--color-ink)', borderTop: i > 0 ? '1px solid var(--color-hairline)' : undefined }}
                >
                  <I size={28} stroke={1.8} aria-hidden style={{ color: 'var(--color-brand)' }} />
                  <span className="flex-1">{label}</span>
                  <IconChevronRight size={22} stroke={2.2} aria-hidden style={{ color: 'var(--color-ink-muted)' }} />
                </button>
              ))}
            </div>
          </>
        )}
        <div className="flex flex-wrap gap-x-6 gap-y-1 mt-2">
          <button type="button" onClick={onOpenSettings} className="min-h-11 font-semibold underline underline-offset-4" style={{ color: 'var(--color-ink-muted)', fontSize: '1.0625rem' }}>
            {t.settings}
          </button>
          <button type="button" onClick={() => setSheet('leave')} className="min-h-11 font-semibold underline underline-offset-4" style={{ color: 'var(--color-ink-muted)', fontSize: '1.0625rem' }}>
            {t.leave}
          </button>
        </div>
      </SimpleScreen>

      {sheet === 'zones' && (
        <ModalSheet title={t.zonesTitle} closeLabel={t.close} onClose={() => setSheet(null)}>
          <BodyMap value={entry?.painLocations ?? []} onChange={(painLocations) => void upsertEntry(date, { painLocations: painLocations.length ? painLocations : undefined })} />
        </ModalSheet>
      )}
      {sheet === 'note' && (
        <ModalSheet
          title={t.noteTitle}
          closeLabel={t.close}
          onClose={() => {
            const text = note.trim()
            if (text !== (entry?.notes ?? '')) void upsertEntry(date, { notes: text || undefined })
            setSheet(null)
          }}
        >
          <label className="flex flex-col gap-2">
            <span style={{ fontSize: SIMPLE_TEXT.lead }}>{t.noteLabel}</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={5}
              className="w-full rounded-[18px] p-4"
              style={{ background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)', fontSize: '1.25rem' }}
            />
          </label>
        </ModalSheet>
      )}
      {sheet === 'leave' && (
        <ModalSheet title={t.leaveTitle} closeLabel={t.close} onClose={() => setSheet(null)}>
          <p style={{ fontSize: SIMPLE_TEXT.lead, lineHeight: 1.4 }}>{t.leaveBody}</p>
          <div className="flex flex-col gap-2.5">
            <button type="button" onClick={() => void updateSettings({ simpleVersion: false })} className="min-h-[56px] rounded-full font-bold" style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)', fontSize: '1.1875rem' }}>
              {t.leaveConfirm}
            </button>
            <button type="button" onClick={() => setSheet(null)} className="min-h-[56px] rounded-full font-bold" style={{ ...SIMPLE_CARD, color: 'var(--color-brand)', fontSize: '1.1875rem' }}>
              {t.leaveCancel}
            </button>
          </div>
        </ModalSheet>
      )}
    </div>
  )
}
