import { useLayoutEffect, useRef } from 'react'
import { IconBook2, IconHeartHandshake, IconSunrise, type Icon } from '@tabler/icons-react'
import { strings as t } from './strings'

export type DuoTab = 'weather' | 'understand' | 'there'

const TABS: { id: DuoTab; icon: Icon; label: string }[] = [
  { id: 'weather', icon: IconSunrise, label: t.tabWeather },
  { id: 'understand', icon: IconBook2, label: t.tabUnderstand },
  { id: 'there', icon: IconHeartHandshake, label: t.tabThere },
]

/**
 * OUCH's tab bar, in Duo (see components/layout/TabBar.tsx): a frosted pill floating above the bottom edge, every tab named under
 * its icon, and a soft disc under the open tab that glides to the next one (the stylesheet animates it, and keeps it still with
 * reduced motion).
 */
export function TabBar({ tab, onTab }: { tab: DuoTab; onTab: (tab: DuoTab) => void }) {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const place = () => {
      const open = el.querySelector<HTMLElement>(`[data-tab='${tab}']`)
      const disc = el.querySelector<HTMLElement>('.tabbar-disc')
      if (!open || !disc) return
      disc.style.width = `${open.offsetWidth}px`
      disc.style.transform = `translateX(${open.offsetLeft}px)`
    }
    place()
    // The text size or the language changes the widths: the disc follows, without gliding.
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(place)
    observer.observe(el)
    return () => observer.disconnect()
  }, [tab])
  return (
    <nav className="tabbar" aria-label={t.tabsLabel}>
      <div className="tabbar-pill" ref={bar}>
        <span className="tabbar-disc" aria-hidden="true" />
        {TABS.map(({ id, icon: TabIcon, label }) => (
          <button key={id} type="button" data-tab={id} aria-current={tab === id ? 'page' : undefined} onClick={() => onTab(id)}>
            <TabIcon size={22} stroke={tab === id ? 2 : 1.6} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
