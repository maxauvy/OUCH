import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { format as formatDate } from 'date-fns'
import { IconCheck, IconChevronDown } from '@tabler/icons-react'
import { format, useLocale, useTranslation } from '../../i18n'

/**
 * The title of the day's page is also its choice of day: « Aujourd'hui ⌄ » opens a small menu, today and yesterday (with its date),
 * and the way to an older day, in the journal. The title says where the page is, the menu where it can go: no word twice on screen.
 * Yesterday only, on purpose: the day after, a day is still well remembered; later, much less.
 */
export function DayMenu({
  onYesterday,
  yesterday,
  onChoose,
  onOlder,
  autoFocus = false,
}: {
  onYesterday: boolean
  yesterday: string
  onChoose: (yesterday: boolean) => void
  onOlder: () => void
  /** Just switched: the page is drawn anew for the other day, and the focus comes back to the title. */
  autoFocus?: boolean
}) {
  const t = useTranslation()
  const { dateFnsLocale } = useLocale()
  // Where the menu opens: under the title, kept inside the screen. It is drawn outside the title (a portal), whose gradient would
  // otherwise paint its words too.
  const [open, setOpen] = useState<{ top: number; left: number } | null>(null)
  const menuId = useId()
  const wrap = useRef<HTMLSpanElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const label = onYesterday ? t.today.yesterday : t.tabs.today

  useEffect(() => {
    if (autoFocus) button.current?.focus()
  }, [autoFocus])

  // A touch elsewhere or Escape closes it; Escape gives the focus back to the title.
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node)) setOpen(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(null)
        button.current?.focus()
      }
    }
    // The page moving under it: the menu closes rather than float away from its title.
    const onScroll = () => setOpen(null)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })
    menu.current?.querySelector<HTMLElement>('[role=menuitemradio][aria-checked=true]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
    }
  }, [open])

  const toggle = () => {
    if (open) return setOpen(null)
    const r = button.current!.getBoundingClientRect()
    const width = Math.min(240, window.innerWidth - 24)
    setOpen({ top: r.bottom + 6, left: Math.max(12, Math.min(r.left, window.innerWidth - width - 12)) })
  }
  const choose = (y: boolean) => {
    setOpen(null)
    if (y !== onYesterday) {
      onChoose(y)
      window.scrollTo(0, 0)
    }
    button.current?.focus()
  }
  // Up and down move between the items, as in any menu.
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus()
  }

  const item = 'w-full min-h-11 px-3 rounded-xl flex items-center justify-between gap-3 text-left text-body font-semibold'
  return (
    <span ref={wrap} className="relative inline-flex">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={!!open}
        aria-controls={open ? menuId : undefined}
        aria-label={format(t.today.dayMenuLabel, { day: label })}
        onClick={toggle}
        className="inline-flex items-center gap-1 min-h-11 -my-1 text-left"
      >
        {/* The title's gradient is on the word itself: the page title's (h1.dawn-title) does not reach text inside a button, which
            then stayed transparent (invisible). */}
        <span className={`dawn-title${onYesterday ? ' past-title' : ''}`}>{label}</span>
        <IconChevronDown size={22} stroke={2.4} aria-hidden className="shrink-0" style={{ color: onYesterday ? 'var(--color-weather-1-text)' : 'var(--tab-active-icon, var(--color-brand))' }} />
      </button>
      {open &&
        createPortal(
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={t.today.dayLabel}
          onKeyDown={onMenuKey}
          className="glass-float fixed z-50 rounded-2xl p-1.5 flex flex-col gap-0.5"
          style={{ top: open.top, left: open.left, width: Math.min(240, window.innerWidth - 24), color: 'var(--color-ink)' }}
        >
          <button type="button" role="menuitemradio" aria-checked={!onYesterday} onClick={() => choose(false)} className={item} style={{ background: !onYesterday ? 'var(--color-brand-soft)' : undefined }}>
            {t.tabs.today}
            {!onYesterday && <IconCheck size={18} aria-hidden style={{ color: 'var(--color-brand)' }} />}
          </button>
          <button type="button" role="menuitemradio" aria-checked={onYesterday} onClick={() => choose(true)} className={item} style={{ background: onYesterday ? 'var(--color-brand-soft)' : undefined }}>
            <span className="flex flex-col">
              {t.today.yesterday}
              <span className="text-caption font-normal" style={{ color: 'var(--color-ink-muted)' }}>
                {formatDate(new Date(yesterday + 'T00:00:00'), 'EEEE d MMMM', { locale: dateFnsLocale })}
              </span>
            </span>
            {onYesterday && <IconCheck size={18} aria-hidden style={{ color: 'var(--color-brand)' }} />}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(null)
              onOlder()
            }}
            className={`${item} border-t !rounded-none !rounded-b-xl text-control font-normal`}
            style={{ borderColor: 'var(--color-hairline)', color: 'var(--color-ink-muted)' }}
          >
            {t.today.olderDay}
          </button>
        </div>,
          document.body,
        )}
    </span>
  )
}
