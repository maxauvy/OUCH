// A drawn trial on the day's page: a line under the title (the trial's action, today's day, a ring that counts the days),
// and in the form, just before « Ce qui a aidé », its card: today's card face up, tomorrow's face down until the evening,
// turned over by the person once the day is logged; then, the day after the last one, the answer.
//
// Each gesture plays once, when the thing happens (the cards dealt, the morning's card sliding into place, tomorrow's
// card ready, the answer): opening the app again, everything is already in place. Nothing loops, nothing plays on a
// hard day, and with reduced motion each gesture is a short fade (index.css).
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { updateSettings } from '../../db'
import type { LoggedEntry, Settings } from '../../db/types'
import { useEntry } from '../../hooks/useEntries'
import { useLeadList } from '../../hooks/useLeadList'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { actionInSentence, actionKey, choiceFor } from '../../lib/leads'
import { archiveTrial, nextDayWay, restartTrial, trialCards, trialOutcome, trialStatus, type LeadTrial, type TrialArm, type TrialDay } from '../../lib/leadTrial'
import { setHelped } from '../entry/trialStrip'
import { capitalise } from '../trends/leadTexts'
import { BUTTON, PRIMARY, SECONDARY } from '../today/cardStyles'

/** Where the card is, for the line under the title to bring it into view. */
const CARD_ID = 'trial-card'

// ---- Once only ----------------------------------------------------------------
// Which moments were already shown, per device (a convenience: losing it only replays a gesture).
const SEEN_KEY = 'ouch.trialMoments'
const decided = new Map<string, number>()
/** True for a moment never shown on this device, for a short while after it is first asked about (a page drawn twice, or the card and the line together, agree). */
function moment(key: string, still: boolean): boolean {
  if (still) return false
  const at = decided.get(key)
  if (at !== undefined) return at > 0 && Date.now() - at < 2500
  let fresh = false
  try {
    const seen: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    fresh = !seen.includes(key)
    if (fresh) localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, key].slice(-40)))
  } catch {
    fresh = false
  }
  decided.set(key, fresh ? Date.now() : 0)
  return fresh
}
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ---- Small pictures -------------------------------------------------------------
function Sun({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="trial-sun">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => {
        const r = (Math.PI * d) / 180
        return <line key={d} x1={20 + 12 * Math.cos(r)} y1={20 + 12 * Math.sin(r)} x2={20 + 17 * Math.cos(r)} y2={20 + 17 * Math.sin(r)} stroke="#ff9a76" strokeWidth="2.2" strokeLinecap="round" />
      })}
      <circle cx="20" cy="20" r="8.5" fill="#ff8a6b" />
    </svg>
  )
}
function Moon({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="trial-sun">
      <path d="M25 7a13 13 0 1 0 8 22A11 11 0 0 1 25 7z" fill="#b59cf0" />
    </svg>
  )
}
const ArmIcon = ({ arm, size }: { arm: TrialArm; size?: number }) => (arm === 'with' ? <Sun size={size} /> : <Moon size={size} />)
/** Two cards, one face down, one face up: the trial's sign. */
function Deck() {
  return (
    <svg width="40" height="44" viewBox="0 0 44 44" aria-hidden style={{ flex: 'none' }}>
      <rect x="8" y="6" width="22" height="30" rx="6" transform="rotate(-11 19 21)" fill="#f6d6e6" stroke="#b59cf0" strokeWidth="1.5" />
      <rect x="14" y="8" width="22" height="30" rx="6" transform="rotate(7 25 23)" fill="var(--color-surface)" stroke="#ff9a76" strokeWidth="1.5" />
      <circle cx="25" cy="23" r="4.5" fill="#ff9a76" />
    </svg>
  )
}

/** The days of the trial as a ring: `done` of `n` drawn in colour, and what sits in the middle. `from` animates the last step. */
function Ring({ done, n, size, stroke, from, children }: { done: number; n: number; size: number; stroke: number; from?: number; children?: ReactNode }) {
  const r = size / 2 - stroke / 2 - 1
  const c = 2 * Math.PI * r
  const arc = (k: number) => `${(c * k) / n} ${c}`
  const style = from !== undefined ? ({ '--arc-from': arc(from), '--arc-to': arc(done) } as CSSProperties) : undefined
  return (
    <span className="relative inline-grid place-items-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="absolute inset-0">
        <defs>
          <linearGradient id={`trial-ring-${size}`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#ff8a6b" />
            <stop offset="1" stopColor="#a77be8" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-hairline)" strokeWidth={stroke} />
        {done > 0 && (
          <circle
            className={from !== undefined ? 'trial-arc-step' : undefined}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#trial-ring-${size})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={arc(done)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={style}
          />
        )}
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}

/** A word of a sentence in the dawn colours (the brand colour in the plain look). */
const Word = ({ children }: { children: ReactNode }) => <span className="trial-word">{children}</span>

// ---- The line under the title ----------------------------------------------------
export function TrialBanner({ trial, entries, today, still }: { trial: LeadTrial; entries: LoggedEntry[]; today: string; still: boolean }) {
  const lh = useTranslation().leadHints
  const language = useLanguage()
  const status = trialStatus(trial, entries, today)
  const cards = trialCards(trial, status)
  const logged = entries.some((e) => e.date === today)
  const action = actionInSentence(trial.action)
  const n = status.length
  const arm = (a?: TrialArm) => (a === 'with' ? lh.trialWordWith : lh.trialWordWithout)
  let line: [string, string]
  if (status.over) line = [lh.trialBannerReady, lh.trialBannerReadyWord]
  else if (!cards.today) line = [lh.trialBannerStart, lh.trialBannerStartWord]
  else if (logged && cards.ready && !cards.turned) line = [lh.trialBannerWaiting, lh.trialBannerWaitingWord]
  else if (logged && cards.turned) line = [lh.trialBannerTomorrow, arm(cards.tomorrow?.arm)]
  else line = [lh.trialBannerToday, arm(cards.today.arm)]
  const done = status.over ? n : status.day
  // The ring moves one step on the first opening of a day (and closes on the answer's day).
  const step = done > 0 && moment(`ring:${trial.start}:${today}`, still)
  const dealt = !cards.today && !status.over && moment(`banner:${trial.start}`, still)

  const goToCard = () => {
    const card = document.getElementById(CARD_ID)
    if (!card) return
    card.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' })
    card.classList.remove('trial-glow')
    void card.offsetWidth
    card.classList.add('trial-glow')
  }
  return (
    <button
      type="button"
      onClick={goToCard}
      aria-label={format(lh.trialBannerLabel, { action, day: done, n }, language)}
      className={`trial-banner trial-bg w-full flex items-center gap-3 text-left rounded-[var(--radius-card)] px-3 py-2.5 min-h-16${dealt ? ' trial-drop' : ''}`}
    >
      <Deck />
      <span className="flex-1 min-w-0">
        <span className="block text-caption font-bold" style={{ color: 'var(--trial-accent)' }}>
          {format(lh.trialBannerEyebrow, { action }, language)}
        </span>
        <span className="block section-title text-heading font-bold leading-snug">
          {line[0]} <Word>{line[1]}</Word>
        </span>
      </span>
      <Ring done={done} n={n} size={50} stroke={5} from={step ? done - 1 : undefined}>
        <span className="section-title text-caption font-extrabold">
          {done}/{n}
        </span>
      </Ring>
    </button>
  )
}

// ---- The card in the form ----------------------------------------------------------
type CardProps = { trial: LeadTrial; settings: Settings; entries: LoggedEntry[]; today: string; still: boolean }

export function TrialTodayCard(props: CardProps) {
  const status = trialStatus(props.trial, props.entries, props.today)
  return status.over ? <TrialAnswer {...props} /> : <TrialDayCards {...props} />
}

/** A card face: the day, its sun or moon, « un jour avec la chaleur ». */
function Face({ label, arm, action }: { label: string; arm: TrialArm; action: string }) {
  const lh = useTranslation().leadHints
  return (
    <span className="trial-face trial-front">
      <span className="text-caption font-bold" style={{ color: 'var(--color-ink-muted)' }}>
        {label}
      </span>
      <ArmIcon arm={arm} />
      <span className="section-title font-extrabold leading-tight" style={{ fontSize: '1.2rem' }}>
        {lh.trialCardADay} <Word>{arm === 'with' ? lh.trialWordWith : lh.trialWordWithout}</Word>
        <span className="block text-control font-semibold" style={{ color: 'var(--color-ink-muted)', fontFamily: 'var(--font-sans)', letterSpacing: 0 }}>
          {action}
        </span>
      </span>
    </span>
  )
}
/** A card's back: what it waits for. */
function Back({ label, title, sub, ready }: { label: string; title: string; sub: ReactNode; ready?: boolean }) {
  return (
    <span className={`trial-face trial-back${ready ? ' trial-ready' : ''}`}>
      <span className="text-caption font-bold">{label}</span>
      <span className="section-title font-extrabold leading-tight" style={{ fontSize: '1.05rem' }}>
        {title}
      </span>
      <span className="text-caption leading-snug">{sub}</span>
    </span>
  )
}

function TrialDayCards({ trial, entries, today, still }: CardProps) {
  const t = useTranslation()
  const lh = t.leadHints
  const language = useLanguage()
  const todayEntry = useEntry(today)
  const status = trialStatus(trial, entries, today)
  const cards = trialCards(trial, status)
  const action = actionInSentence(trial.action)
  const logged = entries.some((e) => e.date === today)
  const [justTurned, setJustTurned] = useState(false)
  const [justDid, setJustDid] = useState(false)
  const turned = cards.turned || justTurned

  const notedToday = (todayEntry?.positiveActions ?? []).some((a) => actionKey(a) === actionKey(trial.action))
  const arm = cards.today?.arm
  const neededToday = arm === 'without' && notedToday
  const where = t.entryForm.positiveActionsTitle

  const dealt = !cards.today && moment(`deal:${trial.start}`, still)
  const slid = !!cards.today && moment(`day:${trial.start}:${today}`, still)
  const breath = logged && cards.ready && !turned && !!cards.today && moment(`ready:${trial.start}:${today}`, still)

  const turn = (day: TrialDay) => {
    setJustTurned(true)
    void updateSettings({ leadTrial: { ...trial, turned: day.date } })
  }
  /** Tomorrow's card: face down, turned over by a tap once it can be, then face up. One element all along, so the turn is seen. */
  const tomorrowCard = (day: TrialDay, label: string, cls: string) => {
    const canTurn = cards.ready && !turned
    const go = () => canTurn && turn(day)
    return (
      <span
        className={`trial-flip${turned ? ' is-turned' : ''}${justTurned ? ' just-turned' : ''}${canTurn ? ' can-turn' : ''} ${cls}`}
        {...(canTurn
          ? {
              role: 'button',
              tabIndex: 0,
              'aria-label': lh.trialCardTurnLabel,
              onClick: go,
              onKeyDown: (e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  go()
                }
              },
            }
          : {})}
      >
        <span className="trial-inner">
          <span aria-hidden={turned || undefined} className="contents">
            {cards.ready ? (
              <Back label={label} title={lh.trialCardReady} sub={<span className="trial-turn">↻ {lh.trialCardTurn}</span>} ready={!turned} />
            ) : (
              <Back label={label} title={lh.trialCardHidden} sub={lh.trialCardHiddenSub} />
            )}
          </span>
          {cards.ready && (
            <span aria-hidden={!turned || undefined} className="contents">
              <Face label={label} arm={day.arm!} action={action} />
            </span>
          )}
        </span>
      </span>
    )
  }

  let left: ReactNode
  let right: ReactNode
  if (!cards.today) {
    // The day before: tomorrow's card is the first one, already drawn.
    left = cards.tomorrow && tomorrowCard(cards.tomorrow, lh.trialCardTomorrow, dealt ? 'trial-deal-l' : '')
    right = (
      <span className={`trial-flip ${dealt ? 'trial-deal-r' : ''}`}>
        <span className="trial-inner">
          <Back label={lh.trialCardAfter} title={lh.trialCardHiddenLater} sub={lh.trialCardHiddenSub} />
        </span>
      </span>
    )
  } else {
    left = (
      <span className={`trial-flip is-plain ${slid ? 'trial-slide' : ''}`}>
        <span className="trial-inner">
          <Face label={lh.trialCardToday} arm={cards.today.arm!} action={action} />
        </span>
      </span>
    )
    right = cards.tomorrow ? (
      tomorrowCard(cards.tomorrow, lh.trialCardTomorrow, `${slid ? 'trial-arrive' : ''}${breath ? ' trial-breath' : ''}`)
    ) : (
      <span className={`trial-flip ${slid ? 'trial-arrive' : ''}`}>
        <span className="trial-inner">
          <Back label={lh.trialCardAnswer} title={lh.trialBannerReady} sub={lh.trialCardAnswerSub} />
        </span>
      </span>
    )
  }

  return (
    <section id={CARD_ID} aria-label={format(lh.trialBannerEyebrow, { action }, language)} className="trial-card trial-bg rounded-[var(--radius-card)] p-4 flex flex-col gap-3">
      <h2 className="section-title text-heading font-bold" style={{ fontSize: '1.3rem', lineHeight: 1.15 }}>
        {format(lh.trialQuestion, { action: capitalise(trial.action) }, language)} <Word>{lh.trialQuestionWord}</Word>
        {lh.trialQuestionEnd}
      </h2>
      {trial.byDoctor && (
        <p className="text-caption -mt-2" style={{ color: 'var(--color-ink-muted)' }}>
          {t.decisions.byDoctor}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        {left}
        {right}
      </div>
      <p className="text-caption leading-snug" style={{ color: 'var(--color-ink-muted)' }}>
        {cards.today ? format(lh.trialCardCaption, { day: status.day, n: status.length }, language) : format(lh.trialCardCaptionStart, { n: status.length }, language)}
      </p>
      {arm === 'with' && !notedToday && (
        <button
          type="button"
          className={`${BUTTON} self-start`}
          style={PRIMARY}
          onClick={() => {
            setJustDid(true)
            void setHelped(today, todayEntry?.positiveActions, trial.action, true)
          }}
        >
          {lh.trialDidIt}
        </button>
      )}
      {arm === 'with' && notedToday && (
        <p className="flex items-center gap-2 text-control font-semibold" style={{ color: 'var(--color-brand)' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path className={justDid ? 'save-check' : undefined} pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          <span className={justDid ? 'save-text-in' : undefined}>{format(lh.trialDidItNoted, { where })}</span>
        </p>
      )}
      {arm === 'without' && !notedToday && (
        <div className="text-caption leading-snug" style={{ color: 'var(--color-ink-muted)' }}>
          <p>{lh.trialNothingMore}</p>
          <button
            type="button"
            className="font-semibold underline underline-offset-2 min-h-11"
            style={{ color: 'var(--color-brand)' }}
            onClick={() => void setHelped(today, todayEntry?.positiveActions, trial.action, true)}
          >
            {lh.trialNeedIt}
          </button>
        </div>
      )}
      {neededToday && (
        <div className="trial-rise rounded-2xl px-3.5 py-3" style={{ background: 'var(--color-surface)' }}>
          <p className="section-title text-body font-bold">{lh.trialRescueTitle}</p>
          <p className="text-caption leading-snug" style={{ color: 'var(--color-ink-muted)' }}>
            {lh.trialRescueKept}
          </p>
          <button
            type="button"
            className="text-caption font-semibold underline underline-offset-2 min-h-11"
            style={{ color: 'var(--color-brand)' }}
            onClick={() => void setHelped(today, todayEntry?.positiveActions, trial.action, false)}
          >
            {lh.trialRescueUndo}
          </button>
        </div>
      )}
      {logged && cards.today && cards.tomorrow && cards.ready && !turned && (
        <p className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-control${breath ? ' trial-rise' : ''}`} style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)' }}>
          <Sun size={24} />
          {lh.trialReadyNote}
        </p>
      )}
    </section>
  )
}

/** The day after the last one: the ring closes, a sun (softer with) or a moon in the middle, one sentence, the two figures, then what to do. */
function TrialAnswer({ trial, settings, entries, today, still }: CardProps) {
  const t = useTranslation()
  const lh = t.leadHints
  const language = useLanguage()
  const { intlLocale } = useLocale()
  const leadList = useLeadList()
  const nf = new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const status = trialStatus(trial, entries, today)
  const r = status.result
  const n = status.length
  const action = actionInSentence(trial.action)
  const outcome = r ? trialOutcome(r) : null
  const choices = settings.leadChoices
  const history = settings.leadTrialHistory
  const kept = choices?.[trial.key]?.choice === 'kept'
  const lead = leadList ? [...leadList.shown, ...leadList.dismissed].find((l) => l.key === trial.key) : undefined
  const keepable = outcome === 'lower' && !kept && !!lead
  const [leaving, setLeaving] = useState(false)
  const shown = moment(`result:${trial.start}`, still)

  // The card goes away gently, then the trial is closed.
  const close = (change: Partial<Settings>) => {
    if (reducedMotion() || still) return void updateSettings(change)
    setLeaving(true)
    setTimeout(() => void updateSettings(change), 300)
  }
  const sentence =
    outcome === 'lower' ? [lh.trialOutcomeLower, lh.trialOutcomeLowerWord] : outcome === 'same' ? [lh.trialOutcomeSame, lh.trialOutcomeSameWord] : outcome === 'higher' ? [lh.trialOutcomeHigher, lh.trialOutcomeHigherWord] : null
  const way = r ? nextDayWay(r) : null
  const nextLine = r?.next && way ? format(way === 'same' ? lh.trialNextSame : way === 'opposite' ? lh.trialNextOpposite : lh.trialNextPlain, { a: nf.format(r.next.with.mean), b: nf.format(r.next.without.mean) }, language) : null

  return (
    <section id={CARD_ID} aria-label={format(lh.trialResultLabel, { action }, language)} className={`trial-card trial-bg rounded-[var(--radius-card)] p-4 flex flex-col gap-3${shown ? ' trial-answer-in' : ''}${leaving ? ' trial-leave' : ''}`}>
      <div className="flex items-center gap-3.5">
        <span className="relative shrink-0">
          {shown && <span aria-hidden className="trial-halo" />}
          <Ring done={n} n={n} size={80} stroke={7} from={shown ? n - 1 : undefined}>
            <span className="trial-core">
              <span className="trial-rise-sun inline-block">{outcome === 'lower' ? <Sun size={40} /> : <Moon size={40} />}</span>
            </span>
          </Ring>
        </span>
        <div className="min-w-0">
          <p className="text-caption font-bold" style={{ color: 'var(--trial-accent)' }}>
            {format(lh.trialResultEyebrow, { n }, language)}
          </p>
          <h2 className="trial-say section-title text-heading font-bold" style={{ fontSize: '1.2rem', lineHeight: 1.2 }}>
            {sentence ? (
              <>
                {format(sentence[0], { action }, language)} <Word>{sentence[1]}</Word>.
              </>
            ) : (
              lh.trialOutcomeFew
            )}
          </h2>
        </div>
      </div>
      {r && (
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              ['with', r.with.mean, lh.trialResultWith],
              ['without', r.without.mean, lh.trialResultWithout],
            ] as const
          ).map(([arm, mean, label], i) => (
            <div key={arm} className="trial-figure rounded-2xl px-3 py-2.5 flex items-center gap-2.5" style={{ background: 'var(--color-surface)', animationDelay: `${1350 + i * 120}ms` }}>
              <ArmIcon arm={arm} size={26} />
              <p className="leading-tight">
                <span className="block section-title font-extrabold" style={{ fontSize: '1.5rem' }}>
                  {nf.format(mean)}
                </span>
                <span className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
                  {label}
                </span>
              </p>
            </div>
          ))}
        </div>
      )}
      {nextLine && (
        <p className="text-caption leading-snug" style={{ color: 'var(--color-ink-muted)' }}>
          {nextLine}
        </p>
      )}
      <p className="text-caption leading-snug" style={{ color: 'var(--color-ink-muted)' }}>
        {r ? (
          <>
            {!!r.rescues && `${format(lh.trialRescues, { n: r.rescues }, language)} `}
            {format(lh.trialFirstAnswer, { n }, language)}
          </>
        ) : (
          format(lh.trialFewAgain, { n }, language)
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {keepable && lead && (
          <button
            type="button"
            className={BUTTON}
            style={PRIMARY}
            onClick={() => close({ leadChoices: { ...choices, [trial.key]: choiceFor(lead, 'kept', Date.now()) }, leadTrial: undefined, leadTrialHistory: archiveTrial(history, trial) })}
          >
            {lh.trialKeep}
          </button>
        )}
        <button type="button" className={BUTTON} style={keepable ? SECONDARY : PRIMARY} onClick={() => close({ leadTrial: restartTrial(trial, today), leadTrialHistory: archiveTrial(history, trial) })}>
          {format(lh.trialAgain, { n }, language)}
        </button>
        <button type="button" className="text-control font-semibold underline underline-offset-2 min-h-11 px-1" style={{ color: 'var(--color-ink-muted)' }} onClick={() => close({ leadTrial: undefined, leadTrialHistory: archiveTrial(history, trial) })}>
          {lh.trialEnd}
        </button>
      </div>
    </section>
  )
}
