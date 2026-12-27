import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IconCheck, IconChevronLeft, IconDeviceFloppy, IconFileText, IconMicroscope, type Icon } from '@tabler/icons-react'
import { db, updateSettings } from '../../db'
import type { ParentGender } from '../../db/types'
import { countFollowed, GENTLE_MEASURES, planForIllnesses, planSettingsPatch, type IndicatorKey } from '../../lib/indicatorCatalog'
import { useEarlyAccess } from '../../lib/earlyAccess'
import { TrackingStep } from './TrackingStep'
import { StepList } from './StepList'
import { ClinicianPage } from './ClinicianPage'
import { useSettings } from '../../hooks/useSettings'
import { useMedications } from '../../hooks/useMedications'
import { useLiveQuery } from 'dexie-react-hooks'
import { radioGroupProps, radioProps } from '../../lib/a11y'
import { setupPace, type ToolsPace } from '../../lib/toolsPace'
import { formatIllnessList } from '../../lib/illnessNames'
import { newConsultation } from '../../lib/consultation'
import { format, LANGUAGES, useDictionary, useLanguage, useLocale, useTranslation, type Language, type Translations } from '../../i18n'
import { AboutCard } from '../about/AboutCard'
import { Acronym } from '../about/Acronym'
import { AppLogo } from '../ui/AppLogo'
import { Card } from '../ui/Card'
import { MedicationsSection } from '../settings/MedicationsSection'
import { IllnessPicker } from '../settings/IllnessPicker'
import { startDemo } from '../../lib/demoSession'
import { InstallFold } from '../install/InstallCard'
import { peekRestoreReturn } from '../../lib/restoreReturn'
import { RestoredView, RestoreStepView, WelcomeDoors, type Restored } from './Restore'
import { SimpleSetup } from '../simple/SimpleSetup'
import { useInstallKind } from '../../hooks/useInstall'

// First-run setup. Every step is optional and saved as soon as it is changed
// (same as Settings), so leaving halfway keeps what was chosen. The steps
// start from the illness being tracked, then cover what the doctor report
// relies on: a name to prefill, the factors it describes, the medication
// registry, and regular logging.

export type Step = 'welcome' | 'illness' | 'pace' | 'profile' | 'tracking' | 'medications' | 'done'
/** Taking one's journal back from a backup, outside the numbered steps: the import, then « Te revoilà ». */
type RestoreScreen = 'restore' | 'restored'


const inputStyle = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }

export function SetupWizard({
  onDone,
  onWebdav,
  wiped = false,
  byDoctor = false,
  simpleLink = false,
}: {
  onDone: () => void
  /** After a restore: ends the setup and opens the settings on the backup, to link the person's server again. */
  onWebdav?: () => void
  wiped?: boolean
  /** Opened from a doctor's card (`?de=medecin`). */
  byDoctor?: boolean
  /** Opened from a link for the « Version simple » (`?version=simple`), handed out by a doctor or a carer: its setup at once. */
  simpleLink?: boolean
}) {
  const t = useTranslation()
  const settings = useSettings()
  const earlyAccess = useEarlyAccess()
  const ids = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const tracksMedications = settings.enabledFactors.includes('medications')
  const steps: Step[] = ['welcome', 'illness', 'pace', 'profile', 'tracking', ...(tracksMedications ? (['medications'] as const) : []), 'done']
  // Back from Dropbox while taking the journal back: straight to that screen.
  const [step, setStep] = useState<Step | RestoreScreen>(() => (peekRestoreReturn() ? 'restore' : 'welcome'))
  const [restored, setRestored] = useState<Restored | null>(null)
  const restoring = step === 'restore' || step === 'restored'
  // The welcome comes in two screens for someone who starts: the presentation, whole, with one button, then the screen of the doors (start,
  // « Version simple », take one's journal back). Back from Dropbox or from a door, the doors' screen is where one returns.
  const [choosing, setChoosing] = useState(() => !!peekRestoreReturn())
  // A page for healthcare professionals, over the setup (reached from the welcome screen).
  const [clinician, setClinician] = useState(false)
  // The setup of the « Version simple », in place of the steps (its own screens, one question each).
  const [simple, setSimple] = useState(simpleLink)
  const clinicianLinkRef = useRef<HTMLButtonElement>(null)
  // Run again from Settings by someone who already logs: no "first day".
  const hasEntries = !!useLiveQuery(() => db.entries.count(), [])
  const index = Math.max(0, steps.indexOf(step as Step))
  // The plan is applied once, the first time the tracking step is reached by someone who has not started yet:
  // coming back to it, or running the setup again from Settings, never changes a choice.
  const firstPass = !hasEntries && !settings.onboardingDone
  const [appliedKeys, setAppliedKeys] = useState<IndicatorKey[] | null>(null)

  // New step: back to the top, and focus its title so screen readers say where they are.
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    window.scrollTo(0, 0)
    headingRef.current?.focus()
  }, [step, choosing])

  // On a computer the title and the buttons are two boxes of the left column, with the cards between them in the page's order: the
  // buttons hold in place under the title once its height is known.
  const colsRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const head = headRef.current
    if (!head) return
    const measure = () => colsRef.current?.style.setProperty('--setup-head-height', `${head.offsetHeight}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(head)
    return () => observer.disconnect()
  }, [clinician, simple, restoring])

  const go = (delta: number) => goTo(steps[Math.min(steps.length - 1, Math.max(0, index + delta))]!)
  const goTo = (next: Step) => {
    // The pace shown is kept when leaving its step, so the questions' step can follow it.
    if (step === 'pace' && !settings.toolsPace) void updateSettings({ toolsPace: setupPace(settings, firstPass) })
    if (next === 'tracking' && firstPass && appliedKeys === null) {
      // « Doucement »: pain and GENTLE_MEASURES measures to begin with; the others the plan would tick stay suggested, and the invitation
      // offers them after the first week. « Tout de suite »: the whole plan, and no invitation (the person chose here).
      const gentle = setupPace(settings, firstPass) === 'gradual'
      const plan = planForIllnesses(settings.illnesses, { earlyAccess, ...(gentle ? { maxMeasures: GENTLE_MEASURES, withDetails: false } : {}) })
      void updateSettings({ ...planSettingsPatch(plan), indicatorInviteDone: !gentle })
      setAppliedKeys(plan.recommended)
    }
    setStep(next)
  }
  const isLast = step === 'done'
  // The welcome of someone who has not started: first the presentation, then the doors.
  const firstWelcome = step === 'welcome' && !hasEntries
  const doors = firstWelcome && choosing
  // The pace of the tools is kept as shown at the end (« Doucement » unless changed), before the setup closes: two writes at once
  // would each start from the same settings and the second would undo the first.
  const finish = async () => {
    if (!settings.toolsPace) await updateSettings({ toolsPace: setupPace(settings, firstPass) })
    onDone()
  }

  const progress = format(t.setup.progress, { n: index + 1, total: steps.length })
  // Focus lands on the title at each step, so the step number is read with it.
  const heading = (text: string) => (
    <h1 id={`${ids}-title`} ref={headingRef} tabIndex={-1} className="text-title font-semibold outline-none">
      {step !== 'welcome' && !restoring && <span className="sr-only">{progress}, </span>}
      {text}
    </h1>
  )

  // The steps by name, on a computer, once the setup has begun; the count and the bar above stand in for it everywhere else.
  const listed = step !== 'welcome' && !restoring

  // The title and the sentence of each screen, and the note under its cards. The welcome and the restore write their own.
  const texts: Record<Step, { title: string; intro: string; hint?: string }> = {
    welcome: { title: t.restore.doorsTitle, intro: t.restore.doorsIntro },
    illness: { title: t.setup.illnessTitle, intro: t.setup.illnessIntro, hint: t.setup.illnessOther },
    pace: { title: t.tools.setupTitle, intro: t.tools.setupIntro },
    profile: { title: t.setup.profileTitle, intro: t.setup.profileIntro },
    tracking: { title: t.setup.trackingTitle, intro: t.setup.trackingIntro, hint: t.setup.changeLater },
    medications: { title: t.setup.medicationsTitle, intro: t.setup.medicationsIntro, hint: t.setup.medicationsLater },
    done: { title: t.setup.doneTitle, intro: t.setup.doneIntro },
  }
  const text = step === 'restore' || step === 'restored' ? { title: '', intro: '', hint: undefined } : texts[step]

  if (simple) {
    return (
      <div role="dialog" aria-modal="true" aria-label={t.simple.door} className="fixed inset-0 z-50 overflow-y-auto flex" style={{ background: 'var(--look-bg, var(--color-paper))' }}>
        <SimpleSetup onBack={() => setSimple(false)} onDone={onDone} />
      </div>
    )
  }

  if (clinician) {
    return (
      <ClinicianPage
        onBack={() => {
          setClinician(false)
          requestAnimationFrame(() => clinicianLinkRef.current?.focus())
        }}
      />
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${ids}-title`}
      className="fixed inset-0 z-50 overflow-y-auto"
      // Keeps keyboard focus clear of the sticky buttons at the bottom.
      style={{ background: 'var(--look-bg, var(--color-paper))', scrollPaddingBottom: 96 }}
    >
      <div className="min-h-full flex justify-center px-5 pt-5">
        <div className={`setup-column ${restoring ? '' : 'setup-wide'} ${listed ? 'setup-listed' : ''} w-full max-w-sm flex flex-col gap-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3 min-h-11">
            {doors ? (
              <button
                type="button"
                onClick={() => setChoosing(false)}
                className="min-h-11 -ml-2 px-2 inline-flex items-center gap-1 text-control font-semibold"
                style={{ color: 'var(--color-brand)' }}
              >
                <IconChevronLeft size={20} aria-hidden />
                {t.setup.back}
              </button>
            ) : step === 'welcome' || restoring ? (
              <LanguagePicker />
            ) : (
              <p className="setup-count text-caption font-medium" style={{ color: 'var(--color-ink-muted)' }} aria-hidden>
                {progress}
              </p>
            )}
            {!isLast && !restoring && (
              <button
                type="button"
                onClick={onDone}
                className="ml-auto min-h-11 px-2 text-caption font-semibold underline underline-offset-2"
                style={{ color: 'var(--color-brand)' }}
              >
                {t.setup.skipAll}
              </button>
            )}
          </div>
          {!restoring && <div className="setup-bar h-1 rounded-full overflow-hidden" style={{ background: 'var(--color-hairline)' }} aria-hidden>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${((index + 1) / steps.length) * 100}%`, background: 'var(--color-brand)' }}
            />
          </div>}

          <div ref={colsRef} className={restoring ? 'contents' : 'setup-cols'}>
          {!restoring && (
            <div ref={headRef} className="setup-head">
              {step === 'welcome' && !doors ? (
                <>
                  {wiped && <WipedNotice />}
                  <AppLogo adaptive size={72} className="setup-logo self-center" />
                  <div className="setup-title text-center">
                    {heading(t.welcome.title)}
                    <Acronym className="text-caption mt-1" />
                  </div>
                </>
              ) : (
                <>
                  {heading(text.title)}
                  <Intro>{text.intro}</Intro>
                </>
              )}
            </div>
          )}

          <div className={restoring ? 'contents' : 'setup-cards'}>
          {doors && (
            <>
              <WelcomeDoors byDoctor={byDoctor} onStart={() => go(1)} onSimple={() => setSimple(true)} onResume={() => setStep('restore')} />
              {/* Discovering first, with fictional data in a space of its own: nothing is saved of the person. */}
              <div className="flex flex-col">
                <button
                  type="button"
                  onClick={() => startDemo(settings.language)}
                  className="min-h-11 text-control font-semibold underline underline-offset-4"
                  style={{ color: 'var(--color-brand)' }}
                >
                  {t.demo.startLink}
                </button>
                <button
                  type="button"
                  ref={clinicianLinkRef}
                  onClick={() => setClinician(true)}
                  className="min-h-11 text-control font-semibold underline underline-offset-4"
                  style={{ color: 'var(--color-brand)' }}
                >
                  {t.clinician.link}
                </button>
              </div>
            </>
          )}

          {step === 'welcome' && !doors && (
            <>
              {byDoctor && <FromDoctorCard />}
              <AboutCard />
            </>
          )}

          {step === 'illness' && (
            <Card>
              <IllnessPicker />
            </Card>
          )}

          {step === 'profile' && (
            <>
              <Card>
                <label htmlFor={`${ids}-name`} className="block text-control font-medium mb-2">
                  {t.settings.firstNameTitle}
                </label>
                <input
                  id={`${ids}-name`}
                  defaultValue={settings.displayName}
                  key={settings.displayName}
                  onBlur={(e) => updateSettings({ displayName: e.target.value.trim() })}
                  placeholder={t.settings.firstNamePlaceholder}
                  autoComplete="given-name"
                  aria-describedby={`${ids}-name-help`}
                  className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none"
                  style={inputStyle}
                />
                <p id={`${ids}-name-help`} className="text-caption mt-2" style={{ color: 'var(--color-ink-muted)' }}>
                  {t.setup.profileHelper}
                </p>
              </Card>
              <KidsQuestion />
            </>
          )}

          {step === 'pace' && <PaceChoice firstPass={firstPass} />}

          {step === 'tracking' && (
            <TrackingStep applied={appliedKeys} firstPass={firstPass} gentle={setupPace(settings, firstPass) === 'gradual'} />
          )}

          {step === 'medications' && (
            <Card>
              <MedicationsSection />
            </Card>
          )}

          {step === 'done' && <DoneStep />}

          {step === 'restore' && (
            <RestoreStepView
              heading={heading(t.restore.title)}
              onRestored={(r) => {
                setRestored(r)
                setStep('restored')
              }}
            />
          )}
          {step === 'restored' && restored && <RestoredView heading={heading} restored={restored} onWebdav={onWebdav ?? onDone} />}

          </div>

          <div className={restoring ? 'contents' : 'setup-foot'}>
          {step === 'welcome' && !doors && <Intro>{t.setup.welcomeIntro}</Intro>}
          {text.hint && <Hint>{text.hint}</Hint>}
          {/* Sticky so the buttons stay reachable when a step is taller than the screen; the doors' screen has its doors in the page. */}
          {!doors && (
          <div className="setup-buttons sticky bottom-0 -mx-1 px-1 pt-2 pb-5 mt-auto flex flex-col gap-2">
            {firstWelcome ? (
              <button type="button" onClick={() => setChoosing(true)} className="btn-primary w-full">
                {t.restore.toDoors}
              </button>
            ) : step === 'restore' ? (
              <button type="button" onClick={() => setStep('welcome')} className="btn-secondary">
                {t.restore.back}
              </button>
            ) : step === 'restored' ? (
              <button type="button" onClick={onDone} className="btn-primary w-full">
                {t.restore.toToday}
              </button>
            ) : (
            <div className="flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => go(-1)}
                className="btn-secondary"
              >
                {t.setup.back}
              </button>
            )}
            <button
              type="button"
              onClick={isLast ? () => void finish() : () => go(1)}
              className="btn-primary flex-1"
            >
              {step === 'welcome' ? t.setup.begin : isLast ? (hasEntries ? t.setup.finishRerun : t.setup.finish) : t.setup.next}
            </button>
            </div>
            )}
          </div>
          )}
          {listed && <StepList steps={steps} current={step as Step} onGo={goTo} />}
          </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Intro({ children }: { children: ReactNode }) {
  return (
    <p className="text-control leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
      {children}
    </p>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="text-caption px-1" style={{ color: 'var(--color-ink-muted)' }}>
      {children}
    </p>
  )
}

/** After the data was deleted. The language went with it, so the sentence is
 * given in both until one is picked just above. */
function WipedNotice() {
  // Each line as soon as its dictionary is there.
  const dicts: [Language, Translations | undefined][] = [
    ['fr', useDictionary('fr')],
    ['en', useDictionary('en')],
  ]
  return (
    <p role="status" className="rounded-[var(--radius-card)] px-4 py-3 text-body" style={{ background: 'var(--color-brand-soft)' }}>
      {dicts.map(([code, dict]) =>
        dict ? (
          <span key={code} lang={code} className="block">
            {dict.deleteData.wiped}
          </span>
        ) : null,
      )}
    </p>
  )
}

function LanguagePicker() {
  const t = useTranslation()
  const { language } = useLocale()
  return (
    <div className="flex gap-2" {...radioGroupProps(t.settings.languageTitle)}>
      {LANGUAGES.map((lang) => (
        <button
          key={lang.code}
          type="button"
          {...radioProps(language === lang.code)}
          onClick={() => updateSettings({ language: lang.code })}
          className="min-h-11 rounded-[var(--radius-control)] px-4 text-caption font-semibold"
          style={{
            background: language === lang.code ? 'var(--color-brand)' : 'var(--color-brand-soft)',
            color: language === lang.code ? 'var(--color-on-brand)' : 'var(--color-brand)',
          }}
        >
          {lang.label}
        </button>
      ))}
    </div>
  )
}

/** Same choice as in Settings: the Kids tab's sentences are written for
 * "maman" or "papa", with the matching French agreement. */
/** Whether to have the Kids tab at all. Nothing is preselected, and no answer
 * is a no: the tab stays off until "yes". The choice of maman or papa only
 * appears once it is. */
function KidsQuestion() {
  const t = useTranslation()
  const settings = useSettings()
  const ids = useId()
  // Whether the question was answered here; a stored "off" is not an answer.
  const [answer, setAnswer] = useState<'yes' | 'no' | undefined>(settings.kidsTabEnabled ? 'yes' : undefined)
  const options: { value: 'yes' | 'no'; label: string }[] = [
    { value: 'yes', label: t.setup.kidsYes },
    { value: 'no', label: t.setup.kidsNo },
  ]
  return (
    <>
      <Card>
        <p className="text-control font-medium mb-1">{t.setup.kidsTitle}</p>
        <p id={`${ids}-kids-help`} className="text-caption mb-3" style={{ color: 'var(--color-ink-muted)' }}>
          {t.setup.kidsHelper}
        </p>
        <div className="flex gap-2" {...radioGroupProps(t.setup.kidsTitle)} aria-describedby={`${ids}-kids-help`}>
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              {...radioProps(answer === opt.value)}
              onClick={() => {
                setAnswer(opt.value)
                void updateSettings({ kidsTabEnabled: opt.value === 'yes' })
              }}
              className="flex flex-1 min-h-11 items-center justify-center rounded-[var(--radius-control)] px-2 py-2 text-center text-control font-semibold"
              style={{
                background: answer === opt.value ? 'var(--color-brand)' : 'var(--color-brand-soft)',
                color: answer === opt.value ? 'var(--color-on-brand)' : 'var(--color-brand)',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Card>
      {answer === 'yes' && (
        <Card>
          <ParentPicker />
        </Card>
      )}
    </>
  )
}

function ParentPicker() {
  const t = useTranslation()
  const settings = useSettings()
  const ids = useId()
  const options: { value: ParentGender; label: string }[] = [
    { value: 'maman', label: t.settings.parentGenderMaman },
    { value: 'papa', label: t.settings.parentGenderPapa },
  ]
  return (
    <>
      <p className="text-control font-medium mb-1">
        {t.settings.parentGenderTitle}
      </p>
      <p id={`${ids}-parent-help`} className="text-caption mb-3" style={{ color: 'var(--color-ink-muted)' }}>
        {t.settings.parentGenderHelper}
      </p>
      <div className="flex gap-2" {...radioGroupProps(t.settings.parentGenderTitle)} aria-describedby={`${ids}-parent-help`}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            {...radioProps(settings.parentGender === opt.value)}
            onClick={() => updateSettings({ parentGender: opt.value })}
            className="flex-1 min-h-11 rounded-[var(--radius-control)] py-2 text-control font-semibold"
            style={{
              background: settings.parentGender === opt.value ? 'var(--color-brand)' : 'var(--color-brand-soft)',
              color: settings.parentGender === opt.value ? 'var(--color-on-brand)' : 'var(--color-brand)',
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </>
  )
}

function DoneStep() {
  const t = useTranslation()
  const settings = useSettings()
  const earlyAccess = useEarlyAccess()
  const medications = useMedications()
  const tracksMedications = settings.enabledFactors.includes('medications')
  const described = medications?.filter((m) => m.regimen !== 'unspecified').length ?? 0

  const language = useLanguage()
  const installKind = useInstallKind()
  const items: { done: boolean; text: string }[] = [
    {
      done: settings.illnesses.length > 0,
      text: settings.illnesses.length
        ? format(t.setup.checkIllness, { illness: formatIllnessList(language, settings.illnesses, { status: settings.illnessStatus, otherName: settings.otherIllnessName, year: settings.illnessYear }) })
        : t.setup.checkNoIllness,
    },
    { done: !!settings.displayName, text: settings.displayName ? format(t.setup.checkName, { name: settings.displayName }) : t.setup.checkNoName },
    {
      done: true,
      text: format(t.setup.checkParent, {
        parent: settings.parentGender === 'papa' ? t.settings.parentGenderPapa : t.settings.parentGenderMaman,
      }),
    },
    { done: true, text: format(t.setup.checkFactors, { n: countFollowed(settings.enabledFactors, earlyAccess) }) },
    ...(tracksMedications
      ? [{ done: described > 0, text: described > 0 ? format(t.setup.checkMedications, { n: described }) : t.setup.checkNoMedications }]
      : []),
    ...(installKind === 'installed' ? [] : [{ done: false, text: t.setup.checkNotInstalled }]),
  ]

  return (
    <div className="setup-pair">
      <div>
      <Card>
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.text} className="flex gap-3 items-start">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: item.done ? 'var(--color-brand)' : 'transparent',
                  boxShadow: item.done ? undefined : 'inset 0 0 0 1.5px var(--color-control-off)',
                  color: 'var(--color-on-brand)',
                }}
                aria-hidden
              >
                {item.done && <IconCheck size={14} stroke={3} />}
              </span>
              <span className="text-control">{item.text}</span>
            </li>
          ))}
        </ul>
      </Card>
      <InstallFold />
      </div>
      <div>
      <Card>
        <div className="flex flex-col gap-4">
          <InfoRow icon={IconFileText} title={t.setup.reportTitle} body={t.setup.reportBody} />
          <InfoRow icon={IconDeviceFloppy} title={t.setup.backupTitle} body={t.setup.backupBody} />
        </div>
      </Card>
      <Card>
        <InfoRow icon={IconMicroscope} title={t.setup.sourcesTitle} body={t.setup.sourcesBody} />
      </Card>
      </div>
    </div>
  )
}

/** « Comment veux-tu commencer ? », its own step after the illnesses: few questions and OUCH's tools day by day (pre-selected on a first
 * setup), or the whole plan and all the tools at once. It decides what the questions' step pre-ticks. Changed later in Réglages. */
function PaceChoice({ firstPass }: { firstPass: boolean }) {
  const t = useTranslation().tools
  const settings = useSettings()
  const pace = setupPace(settings, firstPass)
  const options: { value: ToolsPace; title: string; hint: string }[] = [
    { value: 'gradual', title: t.setupGradual, hint: t.setupGradualHint },
    { value: 'all', title: t.setupAll, hint: t.setupAllHint },
  ]
  return (
    <Card>
      <div {...radioGroupProps(t.setupTitle)} className="flex flex-col gap-2">
        {options.map((o) => {
          const on = pace === o.value
          return (
            <button
              key={o.value}
              type="button"
              {...radioProps(on)}
              onClick={() => void updateSettings({ toolsPace: o.value })}
              className="flex items-center gap-3 rounded-2xl px-4 py-3 text-left min-h-11"
              style={{ background: on ? 'var(--color-brand-soft)' : 'transparent', boxShadow: on ? 'inset 0 0 0 2px var(--color-brand)' : 'inset 0 0 0 1px var(--color-input-ring)' }}
            >
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                style={{ boxShadow: on ? 'inset 0 0 0 6px var(--color-brand)' : 'inset 0 0 0 1.5px var(--color-control-off)' }}
                aria-hidden
              />
              <span className="flex flex-col">
                <span className="text-control font-semibold">{o.title}</span>
                <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
                  {o.hint}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </Card>
  )
}

/** A titled note with a small icon in a soft circle, as on the About card. */
function InfoRow({ icon: IconComponent, title, body }: { icon: Icon; title: string; body: string }) {
  return (
    <div className="flex gap-3">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }}
        aria-hidden="true"
      >
        <IconComponent size={20} stroke={1.75} />
      </span>
      <div>
        <p className="text-control font-medium mb-1">{title}</p>
        <p className="text-caption leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
          {body}
        </p>
      </div>
    </div>
  )
}

/** Opened from the card a doctor hands out: who suggested the journal, and the next appointment, so the report is ready on the right day. Nothing goes to the doctor. */
function FromDoctorCard() {
  const t = useTranslation().setup
  const settings = useSettings()
  const ids = useId()
  const date = settings.consultation?.date ?? ''
  return (
    <section aria-labelledby={`${ids}-t`} className="rounded-[var(--radius-card)] p-4 flex flex-col gap-2" style={{ background: 'var(--color-brand-soft)', boxShadow: 'var(--tint-edge, none)' }}>
      <h2 id={`${ids}-t`} className="text-body font-bold">
        {t.byDoctorTitle}
      </h2>
      <p className="text-body">{t.byDoctorBody}</p>
      <label htmlFor={`${ids}-d`} className="text-control font-semibold">
        {t.byDoctorDate}
      </label>
      <input
        id={`${ids}-d`}
        type="date"
        value={date}
        onChange={(e) => {
          const d = e.target.value
          void updateSettings({ consultation: d ? { ...(settings.consultation ?? newConsultation(d)), date: d, kind: 'gp' } : undefined })
        }}
        className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none"
        style={{ background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }}
      />
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {t.byDoctorHint}
      </p>
    </section>
  )
}
