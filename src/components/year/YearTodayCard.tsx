import { Suspense, useState } from 'react'
import { updateSettings } from '../../db'
import { useSettings } from '../../hooks/useSettings'
import { useYear } from '../../hooks/useYear'
import { todayISO } from '../../lib/dates'
import { entryCardYear, type YearReview } from '../../lib/yearReview'
import { format, useLanguage, useTranslation } from '../../i18n'
import { Confetti, YearSky } from './YearDecor'
import { YearStory } from './YearEntry'
import { DAWN, INK, MUTED } from './yearStyle'

// The story's coral, a shade deeper: small letters on the apricot top of the dawn need it to be read (5.3:1 instead of 3.9:1).
const KICKER = '#a63a20'

/**
 * On the day's page, right after the pain, from 15 December to 15 January: the year that is ready, in the story's own dawn colours, with
 * a foretaste of it (days noted, gentle days, the sky of the year as a strip of weeks). Only gentle numbers: never the hard days. It comes
 * after the pain, so it never stands between the person and the day's note. Once opened or put off, it goes for that year.
 */
export function YearTodayCard() {
  const t = useTranslation()
  const y = t.year
  const language = useLanguage()
  const settings = useSettings()
  const review = useYear()
  // The story lives outside the card: opening it puts the card away, the story stays.
  const [story, setStory] = useState<YearReview | null>(null)
  const show = review && review.logged > 0 && entryCardYear(todayISO(), settings.yearCardDone) === review.year
  const title = review ? format(y.tileTitle, { year: review.year }, language) : ''

  return (
    <>
      {show && (
        <section aria-labelledby="year-today-title" data-year-today className="relative overflow-hidden rounded-[var(--radius-card)] p-4" style={{ background: DAWN, color: INK, boxShadow: 'var(--card-shadow)' }}>
          <Confetti n={10} seed={3} x={[74, 97]} y={[4, 34]} />
          <h2 id="year-today-title" className="relative text-caption font-bold uppercase tracking-[0.06em]" style={{ color: KICKER }}>
            {title}
          </h2>
          <p className="relative mt-1 pr-12 text-title font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
            {review.gentle > 0 ? format(y.cardTitle, { n: review.logged, g: review.gentle }, language) : format(y.cardTitleNoGentle, { n: review.logged }, language)}
          </p>
          <div className="relative my-3">
            <YearSky days={review.days} rows={7} />
          </div>
          <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={() => setStory(review)}
              className="min-h-11 px-5 rounded-full text-control font-bold"
              style={{ background: '#fff', color: INK, boxShadow: '0 4px 12px -6px rgba(196,74,44,.45)' }}
            >
              {y.open}
            </button>
            <button
              type="button"
              onClick={() => void updateSettings({ yearCardDone: review.year })}
              aria-label={format(t.reminders.laterOf, { what: title }, language)}
              className="min-h-11 ml-auto px-2 text-control font-semibold underline underline-offset-4"
              style={{ color: MUTED }}
            >
              {y.later}
            </button>
          </div>
        </section>
      )}
      {story && (
        <Suspense fallback={null}>
          <YearStory review={story} onClose={() => setStory(null)} />
        </Suspense>
      )}
    </>
  )
}
