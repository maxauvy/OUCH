import { useEffect, useRef, useState } from 'react'

/** How far the page must be pulled, in px, before letting go looks again. */
export const PULL_THRESHOLD = 64
/** Where the page rests while Duo looks, in px. */
const PULL_HOLD = 56
/** The finger moves twice as far as the page: it feels held back, as on a phone's own lists. */
const PULL_RESISTANCE = 0.5
const PULL_MAX = 110

/**
 * Pulling the page down from its top to look again. An app added to an iPhone's home screen has no pull-to-refresh of its own,
 * so Duo draws one; in a browser, the page's own pull is turned off in the stylesheet (overscroll-behavior), so that only one runs.
 * Touch only: with a keyboard or a screen reader, « Actualiser » is in the menu.
 *
 * Returns how far the page is pulled, for the caller to move its content down by as much (not the whole page: the tab bar, fixed,
 * must stay put), and whether it is held there while Duo looks.
 */
export function usePull(onPull: () => Promise<void>, enabled: boolean) {
  const [distance, setDistance] = useState(0)
  const [holding, setHolding] = useState(false)
  const onPullRef = useRef(onPull)
  useEffect(() => {
    onPullRef.current = onPull
  })

  useEffect(() => {
    if (!enabled) return
    let startY: number | null = null
    let pulled = 0
    let busy = false
    const set = (d: number, following = false) => {
      pulled = d
      document.documentElement.classList.toggle('is-pulling', following)
      setDistance(d)
    }
    const onStart = (e: TouchEvent) => {
      if (busy || e.touches.length !== 1 || window.scrollY > 0) return
      // Not from a sheet or the menu over the page.
      if ((e.target as Element | null)?.closest?.('.sheet, .confirm-layer, .menu-panel, .menu-backdrop, .tour')) return
      startY = e.touches[0].clientY
    }
    const onMove = (e: TouchEvent) => {
      if (startY === null) return
      const dy = e.touches[0].clientY - startY
      if (dy <= 0 || window.scrollY > 0) {
        if (pulled) set(0)
        return
      }
      e.preventDefault()
      set(Math.min(PULL_MAX, dy * PULL_RESISTANCE), true)
    }
    const onEnd = () => {
      if (startY === null) return
      startY = null
      if (pulled < PULL_THRESHOLD) {
        set(0)
        return
      }
      busy = true
      setHolding(true)
      set(PULL_HOLD)
      void onPullRef.current().finally(() => {
        busy = false
        setHolding(false)
        set(0)
      })
    }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onEnd)
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
      set(0)
      setHolding(false)
    }
  }, [enabled])

  return { distance, holding }
}
