import { IconCalendar, IconHeartbeat, IconStethoscope, IconWind, type Icon } from '@tabler/icons-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useTranslation } from '../../i18n'

export type Tab = 'today' | 'journal' | 'soulager' | 'consultation'

const TAB_ICONS: Record<Tab, Icon> = {
  today: IconHeartbeat,
  journal: IconCalendar,
  soulager: IconWind,
  consultation: IconStethoscope,
}

/**
 * `badged` tabs carry a small dot, named for screen readers: something new is there, without a number. `tag` is drawn on the bar's top left
 * edge, the same place whatever the open tab (the demo's tag).
 */
export function TabBar({
  active,
  onChange,
  badged = [],
  tag,
  simple = false,
}: {
  active: Tab
  onChange: (t: Tab) => void
  badged?: Tab[]
  tag?: ReactNode
  /** « Version simple »: two tabs, the day's page and « Mon médecin », their names larger and beside their icons. */
  simple?: boolean
}) {
  const t = useTranslation()
  const pillRef = useRef<HTMLDivElement>(null)
  const place = useGlidingPill(pillRef, active)
  // The pill's width follows the text size and the language: the soft disc goes back under the open tab, without moving.
  useEffect(() => {
    const pill = pillRef.current
    if (!pill || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => place.current(false))
    observer.observe(pill)
    return () => observer.disconnect()
  }, [place])
  const ALL: { id: Tab; label: string }[] = [
    { id: 'today', label: t.tabs.today },
    { id: 'journal', label: t.tabs.journal },
    { id: 'soulager', label: t.tabs.soulager },
    { id: 'consultation', label: t.tabs.consultation },
  ]
  const TABS = simple
    ? [
        { id: 'today' as const, label: t.tabs.today },
        { id: 'consultation' as const, label: t.simple.tabDoctor },
      ]
    : ALL
  // A pill floating above the bottom edge, as the « Actualiser » bubble of OUCH Duo: the page shows
  // through its frosted glass while it scrolls. Every tab shows its name under its icon: an icon alone
  // has to be guessed, a name is read. The names are small and capped (12px, less on a narrow screen),
  // so the longest (« Consultations ») holds on a 375px phone even with a larger text size; the icon
  // and the name read out stay. On an installed iPhone it sits just above the home bar rather than
  // below the whole safe area. The pages keep 112px free at their foot (pb-28), more than the pill needs.
  // On a wide screen the same bar stands on the left as a menu (`.side-nav`, index.css), except in the simple version.
  return (
    <nav
      aria-label={t.tabs.navLabel}
      className={`${simple ? '' : 'side-nav '}fixed inset-x-0 bottom-[max(12px,calc(env(safe-area-inset-bottom)-12px))] z-40 flex justify-center px-3 pointer-events-none`}
    >
      <div
        ref={pillRef}
        className="glass-float tabbar-glass pointer-events-auto relative flex items-center w-full max-w-[440px] h-[58px] p-[5px] rounded-full"
      >
        {/* The soft disc under the open tab: one for the bar, so it can glide from a tab to the next. */}
        <span
          aria-hidden
          data-pill-disc
          className="absolute left-0 top-0 rounded-full"
          style={{ background: 'var(--tabbar-pill)', width: 0, height: 0 }}
        />
        {TABS.map((tab) => {
          const isActive = active === tab.id
          const Icon = TAB_ICONS[tab.id]
          const badge = badged.includes(tab.id)
          return (
            <button
              key={tab.id}
              data-tab={tab.id}
              onClick={() => onChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={badge ? `${tab.label}, ${tab.id === 'consultation' ? t.tabs.appointmentSoon : t.tabs.trendsNew}` : tab.label}
              className={`relative h-full flex-1 flex items-center justify-center min-w-0 px-0.5 ${simple ? 'flex-row gap-2' : 'flex-col gap-0.5'}`}
              style={{
                borderRadius: 999,
                color: isActive ? 'var(--tab-active, var(--color-ink))' : 'var(--color-ink-muted)',
              }}
            >
              <span className="relative flex shrink-0" style={{ color: isActive ? 'var(--tab-active-icon, inherit)' : undefined }}>
                <Icon size={22} stroke={isActive ? 2 : 1.6} aria-hidden />
                {badge && (
                  <span
                    aria-hidden
                    className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full"
                    style={{ background: 'var(--color-brand)', boxShadow: '0 0 0 2px var(--color-surface)' }}
                  />
                )}
              </span>
              <span
                aria-hidden
                className={`max-w-full truncate leading-tight ${simple ? 'text-[length:min(1.0625rem,4.4vw)]' : 'text-[length:min(var(--text-caption),12px,3.1vw)]'} ${isActive ? 'font-bold' : 'font-semibold'}`}
              >
                {tab.label}
              </span>
            </button>
          )
        })}
        {tag}
      </div>
    </nav>
  )
}

/** How long the soft disc takes to glide to the tab just opened (ms). */
const GLIDE_MS = 300
const GLIDE_EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)'

/**
 * Puts the soft disc under the open tab. When the tab changes, it glides there
 * instead of jumping; nothing moves with reduced motion. Returns the
 * placing, for a change of size (no glide then).
 */
function useGlidingPill(pillRef: RefObject<HTMLDivElement | null>, active: Tab) {
  // Where each tab and the disc were after the last placing, from the pill's top left corner (the tabs are in a row, or in a column on a wide screen).
  const spots = useRef(new Map<string, { left: number; top: number }>())
  const disc = useRef<{ left: number; top: number; width: number; height: number } | null>(null)
  const place = useRef<(glide: boolean) => void>(() => {})

  useLayoutEffect(() => {
    place.current = (glide: boolean) => {
      const pill = pillRef.current
      const ind = pill?.querySelector<HTMLElement>('[data-pill-disc]')
      if (!pill || !ind) return
      const tabs = [...pill.querySelectorAll<HTMLElement>('[data-tab]')]
      const open = tabs.find((b) => b.dataset.tab === active)
      if (!open) return
      const to = { left: open.offsetLeft, top: open.offsetTop, width: open.offsetWidth, height: open.offsetHeight }
      const box = (b: typeof to) => ({ transform: `translate(${b.left}px, ${b.top}px)`, width: `${b.width}px`, height: `${b.height}px` })
      Object.assign(ind.style, box(to))
      const from = disc.current
      const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (glide && from && !calm && typeof ind.animate === 'function') {
        const timing = { duration: GLIDE_MS, easing: GLIDE_EASE }
        ind.animate([box(from), box(to)], timing)
        for (const tab of tabs) {
          const before = spots.current.get(tab.dataset.tab ?? '')
          const dx = before ? before.left - tab.offsetLeft : 0
          const dy = before ? before.top - tab.offsetTop : 0
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) tab.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], timing)
        }
      }
      disc.current = to
      for (const tab of tabs) spots.current.set(tab.dataset.tab ?? '', { left: tab.offsetLeft, top: tab.offsetTop })
    }
    place.current(true)
  }, [active, pillRef])

  return place
}
