import type { ReactNode } from 'react'
import { IconArrowLeft, IconArrowRight, IconCalendarEvent, IconCheck } from '@tabler/icons-react'
import { ListenButton } from './ListenButton'
import { SIMPLE_CARD, SIMPLE_TEXT } from './simpleUi'

// The frame of every screen of the « Version simple »: where one is (« Question 1 sur 3 », with dots), « Écouter », one title, one line
// under it, the answers, and the way on. Large type, left-aligned, one idea per screen. Sizes are in rem, so the phone's text size
// still applies.

const CARD = SIMPLE_CARD

export function SimpleScreen({
  progress,
  listen,
  title,
  lead,
  children,
  footer,
  titleRef,
  notice,
}: {
  /** Where the person is: the words, and the dots. Absent on a screen outside the steps. */
  progress?: { label: string; n: number; total: number }
  /** What « Écouter » reads. */
  listen: string
  title: string
  lead?: string
  children?: ReactNode
  footer?: ReactNode
  titleRef?: React.Ref<HTMLHeadingElement>
  /** A plain line above the title (the next appointment): read first by « Écouter ». Not a button. */
  notice?: string
}) {
  return (
    <div className="min-h-[100dvh] flex flex-col gap-5 px-5 pt-6 pb-8 w-full max-w-md mx-auto" style={{ color: 'var(--color-ink)' }}>
      <div className="flex items-center justify-between gap-3">
        {progress ? (
          <div className="flex flex-col gap-2">
            <p className="font-semibold" style={{ color: 'var(--color-ink-muted)', fontSize: '1.0625rem' }}>
              {progress.label}
            </p>
            <div className="flex gap-1.5" aria-hidden>
              {Array.from({ length: progress.total }, (_, i) => (
                <span key={i} className="h-2 rounded-full" style={{ width: progress.total > 5 ? 22 : 34, background: i < progress.n ? 'var(--color-brand)' : 'var(--color-hairline)' }} />
              ))}
            </div>
          </div>
        ) : (
          <span />
        )}
        <ListenButton text={notice ? `${notice} ${listen}` : listen} />
      </div>
      {notice && (
        <p className="flex items-center gap-2.5 font-semibold" style={{ color: 'var(--color-ink-muted)', fontSize: '1.0625rem' }}>
          <IconCalendarEvent size={24} stroke={1.8} aria-hidden className="shrink-0" />
          {notice}
        </p>
      )}
      <h1 ref={titleRef} tabIndex={-1} className="outline-none font-extrabold" style={{ fontFamily: 'var(--font-display)', fontSize: SIMPLE_TEXT.title, lineHeight: 1.15, letterSpacing: '-0.01em' }}>
        {title}
      </h1>
      {lead && (
        <p className="-mt-2" style={{ color: 'var(--color-ink-muted)', fontSize: SIMPLE_TEXT.lead, lineHeight: 1.4 }}>
          {lead}
        </p>
      )}
      {children}
      <div className="flex-1" />
      {footer}
    </div>
  )
}

/** One answer among a few: a large row with its picture and its word; the chosen one is ringed and ticked, never told by colour alone. */
export function ChoiceRow({ picture, label, checked, onClick, tall = false }: { picture: ReactNode; label: string; checked: boolean; onClick: () => void; tall?: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onClick}
      className="w-full flex items-center gap-3.5 rounded-[22px] pl-3 pr-4 text-left font-bold"
      style={{ ...CARD, minHeight: tall ? 84 : 70, fontSize: SIMPLE_TEXT.answer, color: 'var(--color-ink)', ...(checked ? { boxShadow: 'inset 0 0 0 3px var(--color-brand)' } : {}) }}
    >
      {picture}
      <span className="flex-1">{label}</span>
      {checked && <IconCheck size={28} stroke={2.6} aria-hidden style={{ color: 'var(--color-brand)' }} />}
    </button>
  )
}

/** « Oui » or « Non », side by side. */
export function YesNo({ value, onChange, yes, no, label }: { value: boolean | undefined; onChange: (v: boolean) => void; yes: string; no: string; label: string }) {
  const tile = (on: boolean, text: string, mark: ReactNode) => (
    <button
      type="button"
      role="radio"
      aria-checked={value === on}
      onClick={() => onChange(on)}
      className="min-h-[120px] rounded-[24px] flex flex-col items-center justify-center gap-2.5 font-bold"
      style={{ ...CARD, fontSize: '1.5rem', color: 'var(--color-ink)', ...(value === on ? { boxShadow: 'inset 0 0 0 3px var(--color-brand)' } : {}) }}
    >
      {mark}
      {text}
    </button>
  )
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-3">
      {tile(true, yes, <IconCheck size={40} stroke={2.4} aria-hidden style={{ color: 'var(--color-brand)' }} />)}
      {tile(
        false,
        no,
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink-muted)" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M7 7l10 10" />
          <path d="M17 7L7 17" />
        </svg>,
      )}
    </div>
  )
}

/** The way on: « Retour » (when there is somewhere to go back to) and the main button. */
export function SimpleNav({ back, backLabel, next, nextLabel, done = false, nextDisabled = false }: { back?: () => void; backLabel: string; next: () => void; nextLabel: string; done?: boolean; nextDisabled?: boolean }) {
  return (
    <div className="flex gap-3">
      {back && (
        <button type="button" onClick={back} className="min-h-[60px] px-5 rounded-full flex items-center gap-2 font-bold" style={{ ...CARD, color: 'var(--color-brand)', fontSize: '1.25rem' }}>
          <IconArrowLeft size={22} stroke={2.4} aria-hidden />
          {backLabel}
        </button>
      )}
      <button
        type="button"
        onClick={next}
        disabled={nextDisabled}
        className="flex-1 min-h-[60px] rounded-full flex items-center justify-center gap-2.5 font-bold disabled:opacity-45"
        style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)', fontSize: SIMPLE_TEXT.button }}
      >
        {nextLabel}
        {done ? <IconCheck size={24} stroke={2.4} aria-hidden /> : <IconArrowRight size={24} stroke={2.4} aria-hidden />}
      </button>
    </div>
  )
}

