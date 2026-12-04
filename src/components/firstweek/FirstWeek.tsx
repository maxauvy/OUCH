import { format as formatDate, parseISO } from 'date-fns'
import { painWeatherByLevel, painWeatherTile } from '../../lib/painWeather'
import type { FirstWeek } from '../../lib/firstWeek'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { WeatherIcon } from '../ui/WeatherIcon'

/** The day's name in a sentence (« lundi ») and its one-letter mark under the strip (« L »). */
function useDayNames() {
  const { dateFnsLocale } = useLocale()
  return {
    long: (iso: string) => formatDate(parseISO(iso), 'EEEE', { locale: dateFnsLocale }),
    short: (iso: string) => formatDate(parseISO(iso), 'EEEEE', { locale: dateFnsLocale }),
  }
}

/** « Ta semaine en météo »: the seven days in the sky OUCH already uses, no number, and a sentence to say it. For « Pour toi ». */
export function FirstWeekSky({ week }: { week: FirstWeek }) {
  const t = useTranslation()
  const f = t.firstWeek
  const language = useLanguage()
  const days = useDayNames()
  return (
    <>
      <ul className="flex mt-2 rounded-2xl py-2 px-1" style={{ background: 'var(--color-surface)' }}>
        {week.days.map((d) => {
          const tone = painWeatherTile(d.level)
          return (
            <li key={d.date} className="flex-1 flex flex-col items-center gap-0.5">
              <WeatherIcon name={painWeatherByLevel(d.level).icon as never} size={24} style={{ color: tone.glyph }} />
              <span aria-hidden className="text-caption capitalize" style={{ color: 'var(--color-ink-muted)' }}>
                {days.short(d.date)}
              </span>
              <span className="sr-only">{format(f.dayWeather, { day: days.long(d.date), weather: t.painWeatherLevels[d.level] }, language)}</span>
            </li>
          )
        })}
      </ul>
      <p className="text-body mt-2">
        {f.mostly[week.mostly]}
        {week.clearest && <> {format(f.clearest, { day: days.long(week.clearest) }, language)}</>}
      </p>
    </>
  )
}

/** « Ta première semaine », in the Journal where the wait for the patterns was said: the spread, the softest day, the seven days in bars. */
export function FirstWeekBars({ week }: { week: FirstWeek }) {
  const f = useTranslation().firstWeek
  const { language, intlLocale } = useLocale()
  const days = useDayNames()
  const n = (v: number) => new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 }).format(v)
  return (
    <>
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {f.caption}
      </p>
      <h2 className="text-body font-semibold mt-0.5">{f.title}</h2>
      <p className="text-control mt-1" style={{ color: 'var(--color-ink-muted)' }}>
        {week.min === week.max ? format(f.same, { min: n(week.min) }, language) : format(f.spread, { min: n(week.min), max: n(week.max) }, language)}
        {week.softest && <> {format(f.softest, { day: days.long(week.softest) }, language)}</>}
      </p>
      <ul className="flex items-end gap-2 mt-3.5" style={{ height: 84 }}>
        {week.days.map((d) => {
          const tone = painWeatherTile(d.level)
          return (
            <li key={d.date} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
              <i
                aria-hidden
                className="block w-full max-w-[22px] rounded-md box-border"
                style={{ height: 6 + d.pain * 6, background: tone.tile, border: `1.5px solid ${tone.mark}` }}
              />
              <span aria-hidden className="text-caption capitalize" style={{ color: 'var(--color-ink-muted)' }}>
                {days.short(d.date)}
              </span>
              <span className="sr-only">{format(f.dayPain, { day: days.long(d.date), n: n(d.pain) }, language)}</span>
            </li>
          )
        })}
      </ul>
      <p className="text-caption mt-3" style={{ color: 'var(--color-ink-muted)' }}>
        {f.next}
      </p>
    </>
  )
}
