import { lazy, Suspense, useState } from 'react'
import { IconConfetti } from '@tabler/icons-react'
import { useYear } from '../../hooks/useYear'
import { format, useLanguage, useTranslation } from '../../i18n'
import { Confetti } from './YearDecor'
import { CORAL } from './yearStyle'

// The story is loaded when it opens: the reminder stays on the day's page for weeks, the story is read once or twice.
export const YearStory = lazy(() => import('./YearStory').then((m) => ({ default: m.YearStory })))

/** At the top of the journal, in December and January: the way back to the story of the year. */
export function YearTrendsTile() {
  const t = useTranslation().year
  const language = useLanguage()
  const review = useYear()
  const [open, setOpen] = useState(false)
  if (!review) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-year-tile
        className="relative overflow-hidden text-left rounded-[20px] p-3.5 flex items-center gap-3"
        style={{ background: 'linear-gradient(135deg,#ffe3d1,#efe2fb)', color: '#1f1d44' }}
      >
        <Confetti n={8} seed={4} x={[78, 97]} y={[8, 70]} />
        <span className="relative w-9 h-9 shrink-0 rounded-xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,.75)', color: CORAL }} aria-hidden>
          <IconConfetti size={20} stroke={1.8} />
        </span>
        <span className="relative min-w-0">
          <span className="block text-body font-bold">{format(t.tileTitle, { year: review.year }, language)}</span>
          <span className="block text-caption" style={{ color: '#5e5a80' }}>
            {t.tileHint}
          </span>
        </span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <YearStory review={review} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
