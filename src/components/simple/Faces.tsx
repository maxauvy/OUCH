import type { PainFace, SleepFace } from '../../lib/simpleVersion'

// The faces of the « Version simple »: drawn here, not taken from a pain scale, so they are ours to show. Each pain face wears the tint
// of its weather (the calendar's tile colours, which follow the dark mode); the sleep faces wear the sleep colour. A face is never the
// only cue: its word is always written next to it.

/** The mouth of each pain face, from a smile to a frown. */
const PAIN_MOUTHS = ['M14 26 Q22 33 30 26', 'M14.5 28 Q22 31 29.5 28', 'M14.5 29 L29.5 29', 'M14.5 31 Q22 26.5 29.5 31', 'M14 32 Q22 24 30 32']

export function PainFaceIcon({ face, size = 48 }: { face: PainFace; size?: number }) {
  const n = face + 1
  const ink = `var(--color-weather-${n}-glyph)`
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden className="shrink-0">
      <circle cx="22" cy="22" r="19" fill={`var(--color-weather-${n}-tile)`} stroke={ink} strokeWidth="2.4" />
      <circle cx="15.5" cy="18" r="2.3" fill={ink} />
      <circle cx="28.5" cy="18" r="2.3" fill={ink} />
      <path d={PAIN_MOUTHS[face]} fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

export function SleepFaceIcon({ face, size = 48 }: { face: SleepFace; size?: number }) {
  const ink = 'var(--cat-sleep)'
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden className="shrink-0">
      <circle cx="22" cy="22" r="19" fill="var(--cat-sleep-soft)" stroke={ink} strokeWidth="2.4" />
      {face === 0 && (
        <>
          {/* Rested: eyes closed in a smile. */}
          <path d="M12.5 18 Q15.5 21 18.5 18" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M25.5 18 Q28.5 21 31.5 18" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M14 26 Q22 33 30 26" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {face === 1 && (
        <>
          <circle cx="15.5" cy="18" r="2.3" fill={ink} />
          <circle cx="28.5" cy="18" r="2.3" fill={ink} />
          <path d="M14.5 29 L29.5 29" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {face === 2 && (
        <>
          {/* Tired: wide rings round the eyes. */}
          <circle cx="15.5" cy="18.5" r="3" fill="none" stroke={ink} strokeWidth="2.2" />
          <circle cx="28.5" cy="18.5" r="3" fill="none" stroke={ink} strokeWidth="2.2" />
          <path d="M14.5 31 Q22 26.5 29.5 31" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}
