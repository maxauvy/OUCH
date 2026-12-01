// What Duo says of an image from what it says itself (weatherImageMeta.ts):
// when it was sent, under the title, and the whole image in words, for a
// screen reader. In Duo's language, which may not be the person's: the words
// are Duo's own, the same as on the image (src/i18n/locales, weatherCard).
// No DOM here, so it is tested with plain Node (tests/duoWeatherWords.test.ts).

import { gaugeWordIndex, type WeatherImageGauge, type WeatherImageMeta } from '../lib/weatherImageMeta.ts'
import type { PainTrend } from '../lib/painTrend.ts'

type Lang = 'fr' | 'en'

/** « de Camille », « d’Anaïs », « d’Hélène »: French elides « de » before a vowel or a mute h. */
export function frDe(name: string): string {
  return /^[aeiouyhàâäéèêëîïôöùûüœæ]/i.test(name) ? `d’${name}` : `de ${name}`
}
type Part = 'night' | 'morning' | 'afternoon' | 'evening'

const WORDS = {
  fr: {
    sent: 'Envoyée',
    today: { night: 'cette nuit', morning: 'ce matin', afternoon: 'cet après-midi', evening: 'ce soir' },
    yesterday: { night: 'hier', morning: 'hier matin', afternoon: 'hier après-midi', evening: 'hier soir' },
    at: (when: string, time: string) => `${when} à ${time}`,
    onDate: (date: string) => `le ${date}`,
    time: (h: number, m: number) => `${h} h ${String(m).padStart(2, '0')}`,
    levels: ['Ciel dégagé', 'Quelques nuages', 'Nuageux', 'Pluie', 'Orage'],
    levelOf: (n: number) => `niveau ${n} sur 5`,
    title: (name?: string) => (name ? `Météo santé ${frDe(name)}` : 'Météo santé'),
    sentLower: 'envoyée',
    pain: (n: number) => `Douleur ${n} sur 10`,
    painWords: ['aucune', 'légère', 'modérée', 'forte', 'très forte'],
    trend: { lower: 'moins que ces derniers jours', same: 'comme ces derniers jours', higher: 'plus que ces derniers jours' },
    gauges: {
      fatigue: ['fatigue', ['faible', 'modérée', 'élevée', 'très élevée']],
      mood: ['humeur', ['difficile', 'mitigée', 'bonne', 'très bonne']],
      brainFog: ['brouillard mental', ['faible', 'modéré', 'élevé', 'très élevé']],
      stress: ['stress', ['faible', 'modéré', 'élevé', 'très élevé']],
    },
    week: { lower: 'Sur 7 jours, plus douce que la semaine d’avant', same: 'Sur 7 jours, proche de la semaine d’avant', higher: 'Sur 7 jours, plus difficile que la semaine d’avant' },
    harder: (since: string, n: number) => `Des jours plus durs depuis le ${since}, ${n === 1 ? '1er' : `${n}e`} jour`,
    easing: (since: string) => `Ça s’apaise depuis le ${since}`,
    past: (from: string, to: string) => `Des jours plus durs du ${from} au ${to}`,
  },
  en: {
    sent: 'Sent',
    today: { night: 'last night', morning: 'this morning', afternoon: 'this afternoon', evening: 'this evening' },
    yesterday: { night: 'yesterday', morning: 'yesterday morning', afternoon: 'yesterday afternoon', evening: 'yesterday evening' },
    at: (when: string, time: string) => `${when} at ${time}`,
    onDate: (date: string) => `on ${date}`,
    time: (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`,
    levels: ['Clear sky', 'A few clouds', 'Cloudy', 'Rain', 'Storm'],
    levelOf: (n: number) => `level ${n} of 5`,
    title: (name?: string) => (name ? `${name}’s health weather` : 'Health weather'),
    sentLower: 'sent',
    pain: (n: number) => `Pain ${n} out of 10`,
    painWords: ['none', 'mild', 'moderate', 'severe', 'very severe'],
    trend: { lower: 'less than recent days', same: 'same as recent days', higher: 'more than recent days' },
    gauges: {
      fatigue: ['fatigue', ['low', 'moderate', 'high', 'very high']],
      mood: ['mood', ['hard', 'mixed', 'good', 'very good']],
      brainFog: ['brain fog', ['low', 'moderate', 'high', 'very high']],
      stress: ['stress', ['low', 'moderate', 'high', 'very high']],
    },
    week: { lower: 'Over 7 days, easier than the week before', same: 'Over 7 days, close to the week before', higher: 'Over 7 days, harder than the week before' },
    harder: (since: string, n: number) => `Harder days since ${since}, day ${n}`,
    easing: (since: string) => `Easing off since ${since}`,
    past: (from: string, to: string) => `Harder days, ${from} to ${to}`,
  },
} satisfies Record<Lang, unknown>

const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB' }

function part(hour: number): Part {
  if (hour < 5) return 'night'
  if (hour < 12) return 'morning'
  if (hour < 18) return 'afternoon'
  return 'evening'
}

const midnight = (at: number) => {
  const d = new Date(at)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}
/** Calendar days from `then` to `now`, on the phone's clock. */
const daysAgo = (then: number, now: number) => Math.round((midnight(now) - midnight(then)) / 86_400_000)

/** « Envoyée » and « ce matin à 9 h 12 », apart, for the time to stand out. A week on, the date alone. */
export function sentWhen(lang: Lang, madeAt: number, now: number): { lead: string; when: string } {
  const w = WORDS[lang]
  const d = new Date(madeAt)
  const time = w.time(d.getHours(), d.getMinutes())
  const ago = Math.max(0, daysAgo(madeAt, now))
  let when: string
  if (ago === 0) when = w.at(w.today[part(d.getHours())], time)
  else if (ago === 1) when = w.at(w.yesterday[part(d.getHours())], time)
  else if (ago < 7) when = w.at((lang === 'en' ? 'on ' : '') + d.toLocaleDateString(LOCALE[lang], { weekday: 'long' }), time)
  else when = w.onDate(d.toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'long' }))
  return { lead: w.sent, when }
}

const dayOf = (lang: Lang, iso: string, weekday = false) =>
  new Date(iso + 'T12:00:00').toLocaleDateString(LOCALE[lang], weekday ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long' })

function painWordIndex(value: number): 0 | 1 | 2 | 3 | 4 {
  if (value === 0) return 0
  if (value <= 3) return 1
  if (value <= 6) return 2
  if (value <= 8) return 3
  return 4
}

const sentence = (parts: (string | false | undefined)[]) => {
  const text = parts.filter(Boolean).join(', ')
  return text ? text + '.' : ''
}

/** The day's sky in a word: « Orage », "Storm". */
export function levelWord(lang: Lang, level: 1 | 2 | 3 | 4 | 5): string {
  return WORDS[lang].levels[level - 1]!
}

/** The whole image in words, as VoiceOver or TalkBack read it in place of the image. */
export function describeImage(lang: Lang, meta: WeatherImageMeta, now: number, name?: string): string {
  const w = WORDS[lang]
  const { when } = sentWhen(lang, meta.madeAt, now)
  const trend = (t?: PainTrend) => (t ? w.trend[t] : undefined)
  const gauge = (g: WeatherImageGauge, i: number) => {
    const [label, words] = w.gauges[g.kind]
    const named = i === 0 ? label[0]!.toUpperCase() + label.slice(1) : label
    return `${named} ${words[gaugeWordIndex(g.value)]}`
  }
  const flare = meta.flare
  return [
    sentence([w.title(name), dayOf(lang, meta.date, true), `${w.sentLower} ${when}`]),
    sentence([w.levels[meta.level - 1], w.levelOf(meta.level)]),
    meta.pain !== undefined && sentence([w.pain(meta.pain), w.painWords[painWordIndex(meta.pain)], trend(meta.trend)]),
    meta.gauges?.length && sentence(meta.gauges.map(gauge)),
    meta.week && sentence([w.week[meta.week]]),
    flare?.kind === 'harder' && sentence([w.harder(dayOf(lang, flare.start), flare.day)]),
    flare?.kind === 'easing' && sentence([w.easing(dayOf(lang, flare.since))]),
    flare?.kind === 'past' && sentence([w.past(dayOf(lang, flare.start), dayOf(lang, flare.end))]),
  ]
    .filter(Boolean)
    .join(' ')
}
