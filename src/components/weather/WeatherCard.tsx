import { forwardRef, type CSSProperties } from 'react'
import type { LoggedEntry, PainWeather, PainWeatherLevel } from '../../db/types'
import { colorForPainValue, computePainWeather, painWeatherByLevel } from '../../lib/painWeather'
import { useRichLook } from '../../lib/look'
import { daysBetween, shiftISO } from '../../lib/dates'
import { useImageFlare, type ImageFlare } from '../../hooks/useImageFlare'
import type { SharedFlare } from '../../lib/sharedFlare'
import { AppLogo } from '../ui/AppLogo'
import { WeatherIcon } from '../ui/WeatherIcon'
import { IconArrowDownRight, IconArrowRight, IconArrowUpRight } from '@tabler/icons-react'
import { theme } from '../../lib/theme'
import { painTrend, painTrendText, painWordIndex, weekVsWeekBefore, type PainTrend } from '../../lib/painTrend'
import { useLoggedEntries } from '../../hooks/useEntries'
import { format, useLocale, useTranslation, type Translations } from '../../i18n'

function capitalizeFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** 0–2 low, 3–5 moderate, 6–8 high, 9–10 very high. */
function intensityIndex(value: number): 0 | 1 | 2 | 3 {
  if (value <= 2) return 0
  if (value <= 5) return 1
  if (value <= 8) return 2
  return 3
}

/** Muted text on the card's tinted surfaces: the app's muted grey drops to
 * 4.3:1 on the storm tint, this one stays above 5.5:1 on every tint. */
const CARD_MUTED = '#4d5a64'
/** The pain tile reuses the pain category colors. */
/** The weather's name, in the face of the app's titles. ShareSheet waits for it to be loaded before the capture. */
const CARD_TITLE_FONT = '"Bricolage Grotesque Variable", "Public Sans Variable", system-ui, sans-serif'
const LEVELS: PainWeatherLevel[] = [1, 2, 3, 4, 5]
const GAUGE = { on: '#4d5a64', off: '#d5dde2' }
/** A flare on the image: the storm's violet, soft, as for the flare bands in Trends. Text at 8:1 or more on its tint. */
const FLARE = { ink: '#574a7a', text: '#45395f', tint: 'rgba(87, 74, 122, 0.12)', line: 'rgba(87, 74, 122, 0.5)' }
/** The weather look's card: its ink, and the first colour of each weather's sky (index.css, --sky-1 to --sky-5, light). */
const CARD_INK = '#1d2433'
const SKY_TOP_LIGHT = ['#fbe2b4', '#f6e5c1', '#e2dee9', '#d4e0ec', '#ddd4ec']

/** A day of the last 14, as in the Journal: its weekday, its sky, its date, the image's day framed in ink. */
function DayTile({ date, entry, today, intlLocale }: { date: string; entry: LoggedEntry | undefined; today: boolean; intlLocale: string }) {
  const w = entry ? computePainWeather(entry) : null
  const d = new Date(date + 'T00:00:00')
  return (
    <div
      style={{
        borderRadius: 12,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        padding: '3.5px 0',
        fontSize: 12,
        fontWeight: 700,
        background: w ? w.soft : '#eef1f5',
        color: w ? w.ink : CARD_MUTED,
        // A border, not an inset shadow: the image is drawn by the browser through SVG, and Safari on iPhone leaves shadows out there.
        border: `2.5px solid ${today ? CARD_INK : 'transparent'}`,
        boxSizing: 'border-box',
      }}
    >
      <span style={{ fontWeight: 600 }}>{capitalizeFirst(d.toLocaleDateString(intlLocale, { weekday: 'narrow' }))}</span>
      {w ? <WeatherIcon name={w.icon as never} size={26} /> : <span style={{ height: 26 }} />}
      <span>{d.getDate()}</span>
    </div>
  )
}

/**
 * The last 14 days as two rows of skies, the week before above this week, each named with its dates: one way of reading the
 * history, the skies Duo explains, where a curve and a week of tiles said the same thing twice. A flare's days are grouped under
 * each row by a soft bracket, named on its last piece: « depuis dimanche » for the one under way, « Jours plus durs » otherwise.
 */
function CardWeeks({ date, byDate, flare, bands = [], t, intlLocale }: { date: string; byDate: Map<string, LoggedEntry>; flare: SharedFlare | null; bands?: readonly { from: string; to: string }[]; t: Translations; intlLocale: string }) {
  const days = Array.from({ length: 14 }, (_, i) => shiftISO(date, i - 13))
  const range = (from: string, to: string) => new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short' }).formatRange(new Date(from + 'T00:00:00'), new Date(to + 'T00:00:00'))
  const rows = [
    { name: t.weatherCard.weekBefore, days: days.slice(0, 7) },
    { name: t.weatherCard.thisWeek, days: days.slice(7) },
  ]
  return (
    <div>
      {rows.map((row, r) => {
        const first = r * 7
        const pieces = bands.flatMap((band) => {
          const from = Math.max(first, daysBetween(days[0]!, band.from))
          const to = Math.min(first + 6, daysBetween(days[0]!, band.to))
          if (to < first || from > first + 6 || from > to) return []
          const last = daysBetween(days[0]!, band.to) <= first + 6
          const label = !last ? null : flare?.kind === 'harder' && band.to === date ? format(t.weatherCard.flare.bracket, { since: sinceText(flare.start, date, t, intlLocale) }) : t.weatherCard.flare.legend
          return [{ from: from - first, to: to - first, open: !last, label }]
        })
        return (
          <div key={row.name} style={{ marginTop: r ? 10 : 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: CARD_MUTED, marginBottom: 5 }}>
              <span>{row.name}</span>
              <span>{range(row.days[0]!, row.days[6]!)}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5 }}>
              {row.days.map((d) => (
                <DayTile key={d} date={d} entry={byDate.get(d)} today={d === date} intlLocale={intlLocale} />
              ))}
            </div>
            {pieces.map((p) => (
              <WeekBracket key={p.from} from={p.from} to={p.to} open={p.open} label={p.label} />
            ))}
          </div>
        )
      })}
    </div>
  )
}

/** The day a flare started or eased, as said on the image: the weekday within the last week, the date before that. */
function sinceText(since: string, date: string, t: Translations, intlLocale: string): string {
  const d = new Date(since + 'T00:00:00')
  if (daysBetween(since, date) <= 6) return d.toLocaleDateString(intlLocale, { weekday: 'long' })
  return format(t.weatherCard.flare.date, { date: d.toLocaleDateString(intlLocale, { day: 'numeric', month: 'long' }) })
}

/** A past flare's days: « du 21 au 27 novembre » (the month once when it is the same), or Intl's range « November 21 – 27 ». */
function pastText(start: string, end: string, t: Translations, intlLocale: string): string {
  const [a, b] = [new Date(start + 'T00:00:00'), new Date(end + 'T00:00:00')]
  const long = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'long' })
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  return format(t.weatherCard.flare.past, { from: sameMonth ? String(a.getDate()) : long.format(a), to: long.format(b), range: long.formatRange(a, b) })
}

/** The line under the title: « Des jours plus durs depuis dimanche · 5ᵉ jour », « Ça s'apaise depuis mardi », then « Des jours plus durs du 21 au 27 novembre ». */
function FlareLine({ flare, date, t, intlLocale }: { flare: SharedFlare; date: string; t: Translations; intlLocale: string }) {
  const f = t.weatherCard.flare
  const text =
    flare.kind === 'harder'
      ? format(f.harder, { since: sinceText(flare.start, date, t, intlLocale) })
      : flare.kind === 'easing'
        ? format(f.easing, { since: sinceText(flare.since, date, t, intlLocale) })
        : pastText(flare.start, flare.end, t, intlLocale)
  return (
    <span style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 8, background: FLARE.tint, color: FLARE.text, borderRadius: 999, padding: '6px 12px 6px 8px', fontSize: 14, fontWeight: 700, lineHeight: 1.25 }}>
      {/* A ring in the storm's violet, full while it lasts, open once it eases. */}
      <span style={{ width: 18, height: 18, borderRadius: 999, boxSizing: 'border-box', border: `5px solid ${FLARE.ink}`, background: flare.kind === 'harder' ? '#e7e2f0' : 'transparent', flexShrink: 0 }} />
      <span>
        {text}
        {flare.kind === 'harder' && <span style={{ fontWeight: 500, fontSize: 13, whiteSpace: 'nowrap' }}> · {format(f.day, { n: flare.day })}</span>}
      </span>
    </span>
  )
}

/** The person's sentence for relatives, while a flare lasts. */
function FlareNote({ note, t }: { note: string; t: Translations }) {
  return (
    <div style={{ background: '#ffffff', borderRadius: '20px 20px 20px 6px', padding: '12px 16px', border: '1.5px solid rgba(87, 74, 122, 0.22)' }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, color: FLARE.ink, marginBottom: 4 }}>{t.weatherCard.flare.noteTitle}</div>
      <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.45 }}>{note}</p>
    </div>
  )
}

/** Under a row of days, a flare's days grouped by a soft bracket from column `from` to `to` (0–6), its name beneath. Open on the
 * right when the flare goes on in the next row. */
function WeekBracket({ from, to, open, label }: { from: number; to: number; open: boolean; label: string | null }) {
  const left = `calc(${(from / 7) * 100}% + 2px)`
  const right = `calc(${((6 - to) / 7) * 100}% + 2px)`
  return (
    <div style={{ marginTop: 4 }}>
      <div style={{ marginLeft: left, marginRight: open ? 0 : right, height: 7, border: `2px solid ${FLARE.line}`, borderTop: 'none', borderRight: open ? 'none' : undefined, borderRadius: open ? '0 0 0 8px' : '0 0 8px 8px' }} />
      {label && <div style={{ marginLeft: left, marginRight: right, textAlign: 'center', fontSize: 12, fontWeight: 700, color: FLARE.text, marginTop: 2, whiteSpace: 'nowrap' }}>{label}</div>}
    </div>
  )
}

/** Five notches for a 0–10 score, read the same way for every measure: the fuller, the harder (mood is given turned round).
 * Decorative: the word next to it carries the meaning. */
function CardGauge({ value, size = 11 }: { value: number; size?: number }) {
  const filled = Math.ceil(value / 2)
  return (
    <span style={{ display: 'flex', gap: size > 11 ? 4 : 3 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} style={{ width: size, height: size, borderRadius: size > 11 ? 4 : 3, background: i < filled ? GAUGE.on : GAUGE.off }} />
      ))}
    </span>
  )
}

function TrendIcon({ trend }: { trend: PainTrend }) {
  const props = { size: 14, stroke: 2.2, style: { flexShrink: 0, marginTop: 1 } }
  if (trend === 'lower') return <IconArrowDownRight {...props} />
  if (trend === 'higher') return <IconArrowUpRight {...props} />
  return <IconArrowRight {...props} />
}

/** Flat illustrated sky, as on the Kids tab: clear on the easiest day, then
 * the sun hides and clouds gather as the day gets harder. Decorative; the level is spelled out below. */
function CardSky({ weather }: { weather: PainWeather }) {
  const puff = (style: CSSProperties) => (
    <span style={{ position: 'absolute', borderRadius: 999, background: '#ffffff', ...style }} />
  )
  return (
    <div style={{ position: 'relative', height: 140, overflow: 'hidden', background: weather.soft }}>
      {weather.level <= 3 && (
        <span
          style={{ position: 'absolute', left: 30, top: 22, width: 52, height: 52, borderRadius: 999, background: '#f0cf93' }}
        />
      )}
      {weather.level >= 2 && puff({ right: 30, top: 56, width: 80, height: 26 })}
      {weather.level >= 2 && puff({ right: 60, top: 40, width: 34, height: 34 })}
      {weather.level >= 3 && puff({ left: 26, top: 92, width: 58, height: 18 })}
      {weather.level >= 4 && puff({ left: 70, top: 30, width: 46, height: 16 })}
      <span
        style={{
          position: 'absolute',
          left: '50%',
          top: 26,
          transform: 'translateX(-50%)',
          width: 88,
          height: 88,
          borderRadius: 999,
          background: '#ffffff',
          color: weather.ink,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <WeatherIcon name={weather.icon as never} size={54} />
      </span>
    </div>
  )
}

/** The five weathers as a rule with today's segment full and thicker, topped
 * by a bubble with its icon, so someone who doesn't know the app can place the
 * day. The ends are worded as pain. */
function CardScale({ level, t }: { level: PainWeatherLevel; t: Translations }) {
  const current = painWeatherByLevel(level)
  return (
    <div>
      <div style={{ display: 'flex', gap: 5, alignItems: 'flex-end' }}>
        {LEVELS.map((l) => {
          const w = painWeatherByLevel(l)
          const active = l === level
          return (
            <div key={l} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              {active ? (
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 999,
                    background: current.color,
                    // Dark icon on the light weathers (1–3), white on the dark ones.
                    color: l <= 3 ? theme.ink : '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <WeatherIcon name={w.icon as never} size={24} />
                </span>
              ) : (
                <span style={{ height: 38 }} />
              )}
              <span
                style={{ width: '100%', height: active ? 14 : 8, borderRadius: 999, background: active ? w.color : `${w.color}4d` }}
              />
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: CARD_MUTED, marginTop: 6 }}>
        <span>{t.weatherCard.scaleLow}</span>
        <span>{t.weatherCard.scaleHigh}</span>
      </div>
    </div>
  )
}

/** The shareable weather card: an illustrated sky, the day placed on the
 * 5-step weather scale, the pain score in its own tile (with a word and the
 * trend against the previous days), other measures as words with a gauge, and
 * the personal note in a speech bubble.
 *
 * Rendered off-screen at a fixed size and captured to an image by lib/cardImage.ts, which copies its elements as they are:
 * every style has to be written on the element (a class would not follow).
 * Every color is a literal hex from theme.ts (not a CSS var) so the exported
 * image looks identical to the on-screen preview regardless of how the
 * capture library resolves custom properties. Text is 12px minimum since
 * messaging apps show the image scaled down. */
export const WeatherCard = forwardRef<
  HTMLDivElement,
  { entry: LoggedEntry; displayName?: string; message?: string }
>(function WeatherCard({ entry, displayName, message }, ref) {
  const t = useTranslation()
  const { intlLocale } = useLocale()
  const weather = computePainWeather(entry)
  const c = theme

  const logged = useLoggedEntries() ?? []
  const trend = painTrend(entry, logged)
  const rich = useRichLook()
  const imageFlare: ImageFlare | null = useImageFlare(entry.date)
  const flare = imageFlare?.flare ?? null

  // Scores are told in words with a gauge rather than as "6/10", which means
  // little to someone who doesn't use the app. Every gauge reads the same way,
  // the fuller the harder: mood, where a high score is a good day, is turned round.
  const others = (
    [
      [t.factors.fatigue.label, entry.fatigueLevel, t.factorIntensity.fatigue, false],
      [t.factors.mood.label, entry.moodLevel, t.weatherCard.moodWords, true],
      [t.factors.brainFog.label, entry.brainFog, t.factorIntensity.brainFog, false],
      [t.factors.stress.label, entry.stressLevel, t.factorIntensity.stress, false],
    ] as const
  )
    .filter((m): m is typeof m & [string, number, readonly string[], boolean] => m[1] != null)
    .map(([label, value, words, good]) => ({ label, gauge: good ? 10 - value : value, word: words[intensityIndex(value)] }))
    .slice(0, 3)

  const shortDate = new Date(entry.date + 'T00:00:00').toLocaleDateString(intlLocale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

  // The weather look: the day's sky over the whole image, the pain with its scale, the gauges, then the last seven days as in the Journal.
  if (rich) {
    const byDate = new Map(logged.map((e) => [e.date, e]))
    const weekTrend = weekVsWeekBefore(entry.date, logged)
    const weekTrendText = weekTrend === 'lower' ? t.weatherCard.weekLower : weekTrend === 'same' ? t.weatherCard.weekSame : t.weatherCard.weekHigher
    const box: CSSProperties = { background: 'rgba(255, 255, 255, 0.82)', borderRadius: 20, padding: '14px 16px' }
    const label: CSSProperties = { fontSize: 12.5, fontWeight: 700, color: CARD_MUTED }
    return (
      <div
        ref={ref}
        style={{
          width: 420,
          boxSizing: 'border-box',
          padding: '24px 24px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          background: `linear-gradient(180deg, ${SKY_TOP_LIGHT[weather.level - 1]} 0%, ${weather.soft} 38%, #f7f8fa 100%)`,
          fontFamily: '"Public Sans Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
          color: CARD_INK,
          // The image is always light: the two-tone icons get their light-mode cloud and drops whatever the phone's theme.
          ['--wx-cloud' as string]: '#ffffff',
          ['--wx-rain' as string]: '#5e9bd6',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, fontSize: 14, fontWeight: 600, color: CARD_MUTED }}>
          <span>{displayName ? format(t.weatherCard.weatherOfName, { name: displayName }) : t.weatherCard.weatherOfDay}</span>
          <span style={{ fontSize: 13 }}>{capitalizeFirst(shortDate)}</span>
        </div>

        {flare && <FlareLine flare={flare} date={entry.date} t={t} intlLocale={intlLocale} />}

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ color: weather.ink, display: 'flex', flexShrink: 0 }}>
            <WeatherIcon name={weather.icon as never} size={96} />
          </span>
          <div>
            <div style={{ fontFamily: CARD_TITLE_FONT, fontWeight: 800, fontSize: 42, lineHeight: 1, letterSpacing: '-0.015em' }}>{t.painWeatherLevels[weather.level]}</div>
            <div style={{ fontSize: 15, color: CARD_MUTED, marginTop: 6 }}>{format(t.weatherCard.levelOf, { n: weather.level })}</div>
          </div>
        </div>

        <div style={{ ...box, display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1, flexShrink: 0 }}>
            <span style={{ fontFamily: CARD_TITLE_FONT, fontWeight: 800, fontSize: 50 }}>{entry.painLevel}</span>
            <span style={{ fontSize: 16, fontWeight: 600, color: CARD_MUTED }}> /10</span>
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={label}>{t.entryForm.pain}</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{t.weatherCard.painWords[painWordIndex(entry.painLevel)]}</div>
            {trend && (
              <div style={{ display: 'flex', gap: 3, fontSize: 13, color: CARD_MUTED, lineHeight: 1.3, marginTop: 2 }}>
                <TrendIcon trend={trend} />
                {painTrendText(t, trend)}
              </div>
            )}
            <div style={{ display: 'flex', gap: 3, marginTop: 8 }}>
              {Array.from({ length: 11 }, (_, i) => (
                <span key={i} style={{ flex: 1, height: 7, borderRadius: 4, background: i <= entry.painLevel ? colorForPainValue(i) : '#e1e5ec' }} />
              ))}
            </div>
          </div>
        </div>

        {others.length > 0 && (
          <div style={{ ...box, padding: '6px 16px' }}>
            {others.map((m, i) => (
              <div key={m.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: i ? '1px solid #e6e9ef' : 'none' }}>
                <span style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: 13, color: CARD_MUTED }}>{m.label}</span>
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{m.word}</span>
                </span>
                <CardGauge value={m.gauge} size={14} />
              </div>
            ))}
            <div style={{ borderTop: '1px solid #e6e9ef', padding: '7px 0 3px', fontSize: 12.5, color: CARD_MUTED }}>{t.weatherCard.gaugeHint}</div>
          </div>
        )}

        <div style={box}>
          <div style={{ ...label, marginBottom: 8 }}>{t.weatherCard.weekLabel}</div>
          <CardWeeks date={entry.date} byDate={byDate} flare={flare} bands={imageFlare?.bands} t={t} intlLocale={intlLocale} />
          {weekTrend && <div style={{ fontSize: 13.5, lineHeight: 1.4, marginTop: 10 }}>{weekTrendText}</div>}
        </div>

        {imageFlare?.note && <FlareNote note={imageFlare.note} t={t} />}

        {message && (
          <p style={{ margin: 0, background: 'rgba(255, 255, 255, 0.82)', borderRadius: '16px 16px 16px 4px', padding: '11px 14px', fontSize: 16, lineHeight: 1.45 }}>
            {message}
          </p>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: CARD_MUTED }}>
          <AppLogo size={22} />
          <span>
            <strong style={{ color: CARD_INK }}>OUCH</strong> · Ouch, Understand, Chart, Heal
          </span>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={ref}
      style={{
        width: 420,
        background: c.surface,
        fontFamily: '"Public Sans Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
        color: c.ink,
        boxSizing: 'border-box',
      }}
    >
      <CardSky weather={weather} />

      <div style={{ padding: '18px 24px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: CARD_MUTED }}>
              {displayName ? format(t.weatherCard.weatherOfName, { name: displayName }) : t.weatherCard.weatherOfDay}
            </span>
            <span style={{ fontSize: 13, color: CARD_MUTED }}>{capitalizeFirst(shortDate)}</span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.15, marginTop: 4, fontFamily: CARD_TITLE_FONT, letterSpacing: '-0.01em' }}>
            {t.painWeatherLevels[weather.level]}
          </div>
          <div style={{ fontSize: 13, color: CARD_MUTED, marginTop: 2 }}>
            {format(t.weatherCard.levelOf, { n: weather.level })}
          </div>
        </div>

        {flare && <FlareLine flare={flare} date={entry.date} t={t} intlLocale={intlLocale} />}

        <CardScale level={weather.level} t={t} />

        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
          <div
            style={{
              flex: others.length ? '0 0 150px' : 1,
              // The pain wears the day's weather, like the pain scale in the app: no red.
              background: c.weather[weather.level].soft,
              borderRadius: 12,
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700, color: c.weather[weather.level].ink }}>{t.entryForm.pain}</span>
            <span style={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1, marginTop: 6 }}>
              <span style={{ fontSize: 44, fontWeight: 800 }}>{entry.painLevel}</span>
              <span style={{ fontSize: 16, fontWeight: 600, color: CARD_MUTED }}> /10</span>
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>
              {t.weatherCard.painWords[painWordIndex(entry.painLevel)]}
            </span>
            {trend && (
              <span style={{ display: 'flex', gap: 3, fontSize: 12, lineHeight: 1.3, marginTop: 4 }}>
                <TrendIcon trend={trend} />
                {painTrendText(t, trend)}
              </span>
            )}
          </div>
          {others.length > 0 && (
            <div
              style={{
                flex: 1,
                background: c.paper,
                borderRadius: 12,
                padding: '4px 14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              {others.map((m, i) => (
                <div
                  key={m.label}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 0',
                    borderTop: i ? `1px solid ${c.hairline}` : 'none',
                  }}
                >
                  <span style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: 12, color: CARD_MUTED }}>{m.label}</span>
                    <span style={{ fontSize: 15, fontWeight: 700 }}>{m.word}</span>
                  </span>
                  <CardGauge value={m.gauge} />
                </div>
              ))}
              <div style={{ borderTop: `1px solid ${c.hairline}`, padding: '6px 0 4px', fontSize: 11.5, color: CARD_MUTED }}>{t.weatherCard.gaugeHint}</div>
            </div>
          )}
        </div>

        {message && (
          <p
            style={{
              margin: 0,
              background: weather.soft,
              borderRadius: '14px 14px 14px 4px',
              padding: '11px 14px',
              fontSize: 16,
              lineHeight: 1.45,
              color: c.ink,
            }}
          >
            {message}
          </p>
        )}

        {imageFlare?.note && <FlareNote note={imageFlare.note} t={t} />}

        <div style={{ fontSize: 12, color: CARD_MUTED, letterSpacing: 0.3 }}>
          <strong>OUCH</strong> · Ouch, Understand, Chart, Heal
        </div>
      </div>
    </div>
  )
})
