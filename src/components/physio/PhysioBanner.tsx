// « Suivi kiné » on the day's page: a line under the title, like the drawn trial's. A small figure, the day's sentence, and a ring of the
// series' sessions, one notch each (the one due today in the dawn colour until it is noted). On a session day it opens « Pour ton kiné »,
// the screen to show on arrival; other days it brings the exercises card into view and makes it glow once.
// On a hard day: no gradient, no glow, gentle words. When a trial runs too, its line comes first and this one shrinks to a plain row.
import { IconStretching } from '@tabler/icons-react'
import type { DailyEntry, Settings } from '../../db/types'
import { format, useLanguage, useTranslation } from '../../i18n'
import { physioBanner } from '../../lib/physio'
import { PHYSIO_CARD_ID } from './PhysioExercisesCard'
import { PHYSIO_RESULT_ID } from './PhysioResultCard'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The series as a ring of notches: `done` in the physio colour, the next one in the dawn colour when a session is due today. */
function SeriesRing({ done, total, pending, size = 52 }: { done: number; total: number; pending: boolean; size?: number }) {
  const r = size / 2 - 5
  const c = 2 * Math.PI * r
  const step = c / total
  const gap = total > 12 ? 2 : 3
  return (
    <span className="relative inline-grid place-items-center shrink-0" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        {Array.from({ length: total }, (_, i) => (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={i < done ? 'var(--physio-accent)' : i === done && pending ? 'var(--physio-due)' : 'var(--color-hairline)'}
            strokeWidth={5}
            strokeDasharray={`${Math.max(step - gap, 1)} ${c}`}
            strokeDashoffset={-step * i}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ))}
      </svg>
      <span className="relative section-title text-caption font-extrabold tabular-nums">
        {done + (pending ? 1 : 0)}/{total}
      </span>
    </span>
  )
}

export function PhysioBanner({ settings, entry, allEntries, today, quiet, compact, onOpenScreen }: { settings: Settings; entry: DailyEntry | undefined; allEntries: readonly DailyEntry[]; today: string; quiet: boolean; /** A trial's line is shown above: this one is a plain row. */ compact: boolean; onOpenScreen: () => void }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const b = physioBanner({ today, entry, allEntries, past: settings.pastConsultations, consultation: settings.consultation, series: settings.physioSeries, quiet })
  if (!b) return null
  const s = b.series
  const shown = s ? { done: s.done + (s.pending ? 1 : 0), total: s.total } : null
  const key = b.line === 'sessionNoted' && s ? 'sessionNotedSeries' : b.line
  const [start, word] = t.bannerLines[key].map((x) => (shown ? format(x, shown, language) : x))
  const eyebrow = b.therapist ? format(t.bannerEyebrowWith, { name: b.therapist }, language) : t.bannerEyebrow
  // The series is said once: in the line when it says it, otherwise after it.
  const seriesApart = shown && key !== 'series' && key !== 'sessionNotedSeries' ? format(t.bannerSeries, shown, language) : ''
  const label = [eyebrow, `${start} ${word}`, seriesApart, b.sessionToday ? t.bannerOpen : b.line === 'done' ? t.bannerResult : ''].filter(Boolean).join(', ')

  const go = () => {
    // The series' result when it is ready, otherwise the exercises; the screen for the physio on a session day or when the card is not shown.
    const card = document.getElementById(b.line === 'done' ? PHYSIO_RESULT_ID : PHYSIO_CARD_ID)
    if (b.sessionToday || !card) return onOpenScreen()
    card.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' })
    if (quiet) return
    card.classList.remove('physio-glow')
    void card.offsetWidth
    card.classList.add('physio-glow')
  }

  if (compact)
    return (
      <button type="button" onClick={go} aria-label={label} className="w-full flex items-center gap-2.5 text-left min-h-11 px-1.5">
        <IconStretching size={20} aria-hidden style={{ color: 'var(--physio-accent)', flex: 'none' }} />
        <span className="flex-1 text-control" style={{ color: 'var(--color-ink-muted)' }}>
          <b style={{ color: 'var(--color-ink)' }}>{t.bannerEyebrow}</b> · {start} {word}
          {seriesApart ? ` · ${seriesApart}` : ''}
        </span>
        {b.sessionToday && (
          <span className="text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }} aria-hidden>
            {t.screenButton}
          </span>
        )}
      </button>
    )

  return (
    <button
      type="button"
      onClick={go}
      aria-label={label}
      className={`w-full flex items-center gap-3 text-left rounded-[var(--radius-card)] px-3 py-2.5 min-h-16 ${quiet ? '' : 'physio-bg'}`}
      style={quiet ? { background: 'var(--color-surface)', boxShadow: 'var(--card-shadow, none)', color: 'var(--color-ink)' } : undefined}
    >
      <span className="w-10 h-10 rounded-full grid place-items-center shrink-0" style={{ background: 'var(--physio-soft)' }} aria-hidden>
        <IconStretching size={22} style={{ color: 'var(--physio-accent)' }} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
          {eyebrow}
        </span>
        <span className="block section-title text-heading font-bold leading-snug">
          {start} {quiet ? word : <span className="physio-word">{word}</span>}
        </span>
        {(b.sessionToday || b.line === 'done') && (
          <span className="block text-caption font-bold mt-0.5" style={{ color: 'var(--color-brand)' }}>
            {b.line === 'done' ? t.bannerResult : t.bannerOpen} ›
          </span>
        )}
      </span>
      {s && <SeriesRing done={s.done} total={s.total} pending={s.pending} />}
    </button>
  )
}
