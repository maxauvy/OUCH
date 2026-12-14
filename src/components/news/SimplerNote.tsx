import { IconChevronLeft } from '@tabler/icons-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSettings } from '../../hooks/useSettings'
import { format, useLanguage, useTranslation } from '../../i18n'
import { notAskedInSimple } from '../../lib/simpleVersion'
import { ModalSheet } from '../ui/ModalSheet'

type Step = 'ask' | 'pace' | 'simple'

/** « Nouveautés »: making OUCH simpler, starting from what weighs on the person rather than from the settings. One question; each answer
 * opens the way that meets it, saying what changes, what is kept and, for the simple version, what is no longer asked, with the
 * person's own questions. « Rien » closes. Nothing is erased either way. */
export function SimplerNote({ paceOn, onSimple, onGradual, onClose }: { paceOn: boolean; onSimple: () => void; onGradual: () => void; onClose: () => void }) {
  const t = useTranslation()
  const n = t.news.simpler
  const language = useLanguage()
  const settings = useSettings()
  const [step, setStep] = useState<Step>('ask')
  // The answer chosen disappears with the question: focus goes to the way back, at the top of what replaced it.
  const backRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (step !== 'ask') backRef.current?.focus()
  }, [step])

  const back = (
    <button ref={backRef} type="button" onClick={() => setStep('ask')} className="min-h-11 -ml-1 self-start flex items-center gap-1 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
      <IconChevronLeft size={18} aria-hidden />
      {n.back}
    </button>
  )

  if (step === 'pace')
    return (
      <ModalSheet title={n.paceTitle} closeLabel={n.later} onClose={onClose}>
        {back}
        <Box title={n.changes} lines={[settings.weatherShare ? n.paceScreenShared : n.paceScreen, n.paceOneByOne, n.paceBell]} />
        <Box title={n.keeps} lines={[n.paceKeeps]} />
        {paceOn ? <Quiet>{n.paceOn}</Quiet> : <Main onClick={onGradual}>{n.paceDo}</Main>}
        <Quiet center>{n.paceUndo}</Quiet>
      </ModalSheet>
    )

  if (step === 'simple') {
    const drop = notAskedInSimple(settings)
    const others = [...drop.factors.map((f) => t.factors[f].label.toLocaleLowerCase(language)), ...drop.own]
    const notAsked = [
      ...(others.length ? [format(n.notAskedOthers, { list: new Intl.ListFormat(language, { type: 'conjunction' }).format(others) }, language)] : []),
      n.notAskedPain,
      ...(settings.enabledFactors.includes('medications') ? [n.notAskedAsNeeded] : []),
      n.notAskedJournal,
    ]
    return (
      <ModalSheet title={n.simpleTitle} closeLabel={n.later} onClose={onClose}>
        {back}
        <Box title={n.changes} lines={[n.simpleChanges]} />
        <Box title={n.notAsked} lines={notAsked} />
        <Box title={n.keeps} lines={[n.simpleKeeps]} />
        <Main onClick={onSimple}>{n.simpleDo}</Main>
        <Quiet center>{n.simpleUndo}</Quiet>
        <button type="button" onClick={() => setStep('pace')} className="min-h-11 self-center text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
          {n.toOther}
        </button>
      </ModalSheet>
    )
  }

  return (
    <ModalSheet title={n.ask} closeLabel={n.later} onClose={onClose}>
      <p className="text-body leading-relaxed">{n.askIntro}</p>
      <div role="group" aria-label={n.askLabel} className="flex flex-col gap-2.5">
        <Answer title={n.tooMuch} hint={n.tooMuchHint} onClick={() => setStep('pace')} />
        <Answer title={n.hard} hint={n.hardHint} onClick={() => setStep('simple')} />
        <Answer title={n.fine} onClick={onClose} />
      </div>
      <Quiet>{n.safe}</Quiet>
    </ModalSheet>
  )
}

function Answer({ title, hint, onClick }: { title: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-14 flex flex-col items-start justify-center gap-0.5 rounded-[var(--radius-control)] px-4 py-3 text-left"
      style={{ background: 'var(--color-surface)', boxShadow: 'inset 0 0 0 1px var(--color-hairline)', color: 'var(--color-ink)' }}
    >
      <span className="text-body font-semibold">{title}</span>
      {hint && (
        <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
          {hint}
        </span>
      )}
    </button>
  )
}

/** A block of plain facts: a heading and its lines. Not a button. */
function Box({ title, lines }: { title: string; lines: string[] }) {
  return (
    <section className="flex flex-col gap-1.5 rounded-[var(--radius-card)] p-4" style={{ background: 'var(--color-surface)', border: 'var(--card-border, 1px solid var(--color-hairline))' }}>
      <h3 className="text-control font-semibold">{title}</h3>
      {lines.map((l) => (
        <p key={l} className="text-body leading-relaxed">
          {l}
        </p>
      ))}
    </section>
  )
}

function Main({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="btn-primary w-full">
      {children}
    </button>
  )
}

function Quiet({ children, center }: { children: ReactNode; center?: boolean }) {
  return (
    <p className={`text-caption${center ? ' text-center' : ''}`} style={{ color: 'var(--color-ink-muted)' }}>
      {children}
    </p>
  )
}
