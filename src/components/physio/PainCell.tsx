import { colorForPainValue } from '../../lib/painWeather'

const EMPTY = 'var(--chip-bg, var(--color-surface-raised))'

/** A day's pain in a square of its weather colour, the figure inside; the session day is ringed. */
export function PainCell({ v, size = 32, ring = false, label }: { v?: number; size?: number; ring?: boolean; /** The figure as written in the person's language (a mean: « 3,6 »). */ label?: string }) {
  return (
    <span
      className="rounded-[9px] flex items-center justify-center text-caption font-bold tabular-nums shrink-0"
      style={{
        width: size,
        height: size,
        background: v === undefined ? EMPTY : colorForPainValue(v),
        // The light weathers take dark figures, the dark ones light figures, in both themes (the squares keep their colours).
        color: v !== undefined && v >= 6 ? '#ffffff' : v === undefined ? 'var(--color-ink-muted)' : '#1f1d44',
        boxShadow: ring ? '0 0 0 2px var(--color-surface), 0 0 0 3.5px var(--color-ink)' : undefined,
      }}
    >
      {v === undefined ? '–' : (label ?? v)}
    </span>
  )
}
