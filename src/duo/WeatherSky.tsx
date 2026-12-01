import { useEffect, useState, type CSSProperties } from 'react'

/** The same drops every time, from a small seeded random. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const r = seeded(11)
const pct = (n: number) => `${n.toFixed(1)}%`
/** Fine rain behind the glass. */
const STREAKS = Array.from({ length: 26 }, () => {
  const t = 1.3 + r() * 0.5
  return { '--x': pct(r() * 100), '--h': `${(8 + r() * 6).toFixed(0)}px`, '--t': `${t.toFixed(2)}s`, '--dl': `${(-r() * t).toFixed(2)}s`, '--o': (0.2 + r() * 0.2).toFixed(2) }
})
/** Drops on the glass; one in three slides down now and then. */
const BEADS = Array.from({ length: 22 }, (_, i) => {
  const t = 6 + r() * 8
  return {
    slides: i % 3 === 0,
    style: { '--x': pct(r() * 96), '--y0': `${(8 + r() * 190).toFixed(0)}px`, '--s': `${(3 + r() * 6).toFixed(1)}px`, '--t': `${t.toFixed(1)}s`, '--dl': `${(-r() * t).toFixed(1)}s`, '--fall': `${(40 + r() * 80).toFixed(0)}px` },
  }
})
const CLOUDS = [
  { top: 40, d: 95, delay: -30, c: '' },
  { top: 96, d: 120, delay: -80, c: ' c2' },
  { top: 14, d: 140, delay: -20, c: ' far more' },
  { top: 128, d: 105, delay: -60, c: ' more' },
  { top: 60, d: 130, delay: -110, c: ' c2 more' },
]

const Bolt = ({ left, height, branch, late }: { left: string; height: number; branch?: boolean; late?: boolean }) => (
  <svg className={late ? 'sky-bolt is-late' : 'sky-bolt'} viewBox="0 0 40 120" style={{ left, width: height / 3, height }}>
    <path d="M24 0 L15 42 L25 44 L11 84 L20 85 L8 120" strokeWidth="3.4" />
    {branch && <path d="M20 64 L31 78 L29 96" strokeWidth="1.5" />}
  </svg>
)

/** A strike at uneven times, every 10 to 20 seconds: far from the 3 flashes a second that can bring on a seizure. None when the phone
 * asks for less motion, nor while Duo is not on screen. */
function useStrikes(on: boolean): number {
  const [strike, setStrike] = useState(0)
  useEffect(() => {
    if (!on || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let timer = 0
    const next = () => {
      timer = window.setTimeout(
        () => {
          if (document.visibilityState === 'visible') setStrike((n) => n + 1)
          next()
        },
        10_000 + Math.random() * 10_000,
      )
    }
    // The first one soon, so that a storm is seen as one.
    timer = window.setTimeout(() => {
      setStrike((n) => n + 1)
      next()
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [on])
  return strike
}

/**
 * The day's sky behind the title, as in a weather app: the sun, clouds drifting across, rain on the glass, a storm with its lightning.
 * Drawn in CSS, it fades into the paper before the image, and stands still when the phone asks for less motion. Decorative: the image's
 * description says the weather.
 */
export function WeatherSky({ level }: { level: 1 | 2 | 3 | 4 | 5 }) {
  const strike = useStrikes(level === 5)
  return (
    <div className={`weather-sky l${level}`} aria-hidden="true">
      <i className="sky-sun" />
      {CLOUDS.map((c, i) => (
        <i key={i} className={'sky-cloud' + c.c} style={{ top: c.top, '--d': `${c.d}s`, '--delay': `${c.delay}s` } as CSSProperties} />
      ))}
      {level === 5 && strike > 0 && (
        // A new element for each strike: its animation runs once.
        <span key={strike} className="sky-strike">
          <i className="sky-flash" />
          <Bolt left="40%" height={150} branch />
          <Bolt left="74%" height={110} late />
        </span>
      )}
      {level >= 4 && (
        <>
          <span className="sky-rain">
            {STREAKS.map((s, i) => (
              <i key={i} style={s as CSSProperties} />
            ))}
          </span>
          {BEADS.map((b, i) => (
            <i key={i} className={b.slides ? 'sky-bead slides' : 'sky-bead'} style={b.style as CSSProperties} />
          ))}
        </>
      )}
    </div>
  )
}
