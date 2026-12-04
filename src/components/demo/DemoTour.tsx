import { useEffect, useRef, useState } from 'react'
import type { Tab } from '../layout/TabBar'
import { format, useLanguage, useTranslation } from '../../i18n'

/**
 * What each step points at: a screen, and the elements marked `data-tour` with that name (several are outlined as one).
 * `optional`: a part that may not be on screen (the hard-days card, closed by the person); the step is then passed over.
 * `offset`: room kept above the part, for what stays at the top of the screen (the journal's period buttons).
 */
const STEPS: { tab: Tab; target: string; optional?: boolean; offset?: number }[] = [
  { tab: 'today', target: 'pain' },
  { tab: 'today', target: 'hard-days', optional: true },
  { tab: 'today', target: 'share' },
  { tab: 'journal', target: 'trends-chart', offset: 84 },
  { tab: 'soulager', target: 'soulager' },
  { tab: 'consultation', target: 'report', offset: 170 },
  { tab: 'today', target: 'demo-line', offset: 16 },
]

type Box = { top: number; left: number; width: number; height: number }

function targets(name: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)]
}

/** The box around all the step's parts, as seen on screen now. */
function boxOf(els: HTMLElement[]): Box | null {
  const rects = els.map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
  if (!rects.length) return null
  const top = Math.min(...rects.map((r) => r.top))
  const left = Math.min(...rects.map((r) => r.left))
  const bottom = Math.max(...rects.map((r) => r.bottom))
  const right = Math.max(...rects.map((r) => r.right))
  return { top, left, width: right - left, height: bottom - top }
}

/**
 * A seven-step visit of the demo: the day's entry, the hard-days card, sharing, the journal, Soulager, the report, and back on
 * Aujourd'hui at the line that leads out of the demo. Each step switches to its screen, brings what it speaks of above the visit's
 * card (or puts the card at the top when the part is at the foot of the page), and veils the rest lightly. Skipped or ended, the
 * visit leaves the person on Aujourd'hui.
 */
export function DemoTour({ setTab, onClose }: { setTab: (tab: Tab) => void; onClose: () => void }) {
  const t = useTranslation().demo
  const language = useLanguage()
  const [index, setIndex] = useState(0)
  // Which way the visit goes, to pass over a missing part in that direction.
  const direction = useRef(1)
  const [box, setBox] = useState<Box | null>(null)
  const [atTop, setAtTop] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const step = STEPS[index]!
  const copy = t.tourSteps[index]!
  const last = index === STEPS.length - 1

  const go = (next: number) => {
    direction.current = next >= index ? 1 : -1
    setBox(null)
    setAtTop(false)
    setIndex(next)
  }
  const close = () => {
    setTab('today')
    window.scrollTo(0, 0)
    onClose()
  }

  useEffect(() => {
    setTab(step.tab)
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // The screen needs a moment to be there before its parts can be found, longer for a part fetched on demand (the journal's curve): looked for again, up to 3 s.
    let tries = 0
    let timer = 0
    let els: HTMLElement[] = []
    const follow = () => setBox(boxOf(els))
    const find = () => {
      els = targets(step.target)
      if (!els.length) {
        if (++tries < 15) timer = window.setTimeout(find, 200)
        else if (step.optional) setIndex((i) => Math.min(STEPS.length - 1, Math.max(0, i + direction.current)))
        return
      }
      els.forEach((el) => el.classList.add('tour-glow'))
      place()
      // At the start the page is still filling (the journal is read after the first paint): placed again once it has settled.
      timer = window.setTimeout(place, 700)
    }
    const place = () => {
      const first = boxOf(els)
      const offset = step.offset ?? 72
      if (first && Math.abs(first.top - offset) > 24) {
        // Where the part will be once scrolled (the page may end before it reaches the top): still under the card, at the foot of
        // the page, it is the card that goes to the top, if that leaves the part clear.
        const wanted = first.top + window.scrollY - offset
        const scroll = Math.max(0, Math.min(wanted, document.documentElement.scrollHeight - window.innerHeight))
        const top = first.top + window.scrollY - scroll
        const panel = panelRef.current?.getBoundingClientRect()
        setAtTop(!!panel && top + first.height > panel.top - 8 && top > panel.height + 24)
        window.scrollTo({ top: scroll, behavior: smooth ? 'smooth' : 'auto' })
      }
      follow()
    }
    timer = window.setTimeout(find, 200)
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
      document.querySelectorAll('.tour-glow').forEach((el) => el.classList.remove('tour-glow'))
    }
  }, [index, setTab, step.tab, step.target, step.optional, step.offset])

  return (
    <>
      {box && (
        <div
          aria-hidden
          className="tour-veil fixed z-30 pointer-events-none"
          style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }}
        />
      )}
      <section
        ref={panelRef}
        aria-label={copy.title}
        className="glass-float fixed inset-x-4 z-40 mx-auto max-w-[520px] rounded-3xl p-4"
        style={
          atTop
            ? { top: 'calc(env(safe-area-inset-top) + 12px)' }
            : { bottom: 'calc(max(12px, calc(env(safe-area-inset-bottom) - 12px)) + 70px)' }
        }
      >
        <div aria-live="polite">
          <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
            {format(t.tourStep, { n: index + 1, total: STEPS.length }, language)}
          </p>
          <h2 className="text-body font-semibold mt-0.5">{copy.title}</h2>
          <p className="text-control mt-1" style={{ color: 'var(--color-ink-muted)' }}>
            {copy.text}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 mt-3">
          <button
            type="button"
            onClick={last ? () => go(0) : close}
            className="min-h-11 text-control underline underline-offset-4"
            style={{ color: 'var(--color-ink-muted)' }}
          >
            {last ? t.tourReplay : t.tourSkip}
          </button>
          <span className="flex gap-1.5" aria-hidden>
            {STEPS.map((_, i) => (
              <i
                key={i}
                className="block h-2 w-2 rounded-full"
                style={{ background: i === index ? 'var(--color-brand)' : 'var(--color-hairline)' }}
              />
            ))}
          </span>
          <button
            type="button"
            onClick={last ? close : () => go(index + 1)}
            className="min-h-11 rounded-[var(--radius-control)] px-5 text-control font-semibold"
            style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)' }}
          >
            {last ? t.tourDone : t.tourNext}
          </button>
        </div>
      </section>
    </>
  )
}
