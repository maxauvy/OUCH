import type { ReactNode } from 'react'
import { IconBolt, IconHeartbeat, IconMoodSmile, IconMoon, IconPill, IconSparkles, type Icon } from '@tabler/icons-react'
import type { FlareEpisode } from '../../lib/flares'
import type { LoggedEntry, Medication, Settings } from '../../db/types'
import { format, useLocale, useTranslation } from '../../i18n'
import { dashboardView, findings, type DashboardMeasure, type Finding, type Usual } from '../../lib/dashboard'
import type { Lead } from '../../lib/leads'
import { leadSentence } from './leadTexts'
import { DRAWN_DAYS, trialStatus } from '../../lib/leadTrial'
import { todayISO } from '../../lib/dates'
import type { Detail } from '../../pages/JournalReading'

const muted = { color: 'var(--color-ink-muted)' }
const ICONS: Record<'pain' | DashboardMeasure, Icon> = { pain: IconHeartbeat, sleep: IconMoon, mood: IconMoodSmile, stress: IconBolt }

/**
 * « Ce qui ressort », at the top of the journal's reading: at most three findings for the period picked, each with what can be done
 * next (lib/dashboard.ts `findings`): a measure out of the person's own habit, a lead of the journal with « Essayer 10 jours » when it
 * is an action, a treatment taken as needed on many days, doses marked missed. Says so when nothing leaves the habit; nothing at all
 * while there is no habit to compare with. Only what the journal holds; nothing says what causes what.
 */
export function StandsOutCard({
  entries,
  days,
  episodes,
  medications,
  settings,
  leads,
  onStartTrial,
  onOpen,
}: {
  entries: LoggedEntry[]
  /** The period picked, null for « Tout » */
  days: number | null
  episodes: FlareEpisode[]
  medications: Medication[] | undefined
  settings: Settings
  /** The leads of the journal for this period, as « Mes habitudes » shows them (none when suggestions are off) */
  leads: Lead[]
  onStartTrial: (lead: Lead) => void
  onOpen: (d: Detail) => void
}) {
  const i18n = useTranslation()
  const t = i18n.standsOut
  const { intlLocale, language } = useLocale()
  const today = todayISO()
  const v = dashboardView({ entries, today, days, episodes, medications, medsTracked: settings.enabledFactors.includes('medications') })
  const found = findings<Lead>(v, leads)
  const anyUsual = !!(v.pain?.usual || Object.values(v.measures).some((m) => m?.usual))
  if (found.length === 0 && !anyUsual) return null

  const nf1 = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
  const plain = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 })
  // « 6 h 45 », « 8 h » on the hour (a quarter of an hour at most: the habit's quartiles fall anywhere).
  const hours = (h: number) => {
    const q = Math.round(h * 4) / 4
    const m = Math.round((q % 1) * 60)
    return m ? format(t.hours, { h: Math.floor(q), m: String(m).padStart(2, '0') }, language) : format(t.hoursWhole, { h: Math.floor(q) }, language)
  }
  const usualText = (k: 'pain' | DashboardMeasure, u: Usual) =>
    format(t.usual, { range: format(t.range, k === 'sleep' ? { low: hours(u.low), high: hours(u.high) } : { low: plain.format(u.low), high: plain.format(u.high) }, language) }, language)
  const trialOn = settings.leadTrial ? !trialStatus(settings.leadTrial, entries, today).over : false
  const link = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="self-start min-h-11 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
      {label}
    </button>
  )

  const row = (f: Finding<Lead>, i: number) => {
    let icon: Icon = IconSparkles
    let tone = 'gentle'
    let text = ''
    let action: ReactNode = null
    if (f.kind === 'outside') {
      icon = ICONS[f.measure]
      tone = f.measure
      text = format(t.found[f.measure][f.way], { v: f.measure === 'sleep' ? hours(f.mean) : nf1.format(f.mean), usual: usualText(f.measure, f.usual) }, language)
      // The pain's curve is just below; the other measures are drawn in « Mes mesures ».
      if (f.measure !== 'pain') action = link(t.seeChart, () => onOpen('measures'))
    } else if (f.kind === 'lead') {
      text = leadSentence(f.lead, i18n.trends, nf1, language)
      const tryable = f.lead.kind === 'action' && f.lead.gap < 0
      action =
        settings.leadTrial?.key === f.lead.key && trialOn ? (
          <span className="text-caption font-semibold" style={muted}>{t.trialOn}</span>
        ) : tryable && !trialOn ? (
          link(format(t.tryIt, { n: DRAWN_DAYS }, language), () => onStartTrial(f.lead))
        ) : (
          link(t.seeLead, () => onOpen('habits'))
        )
    } else {
      icon = IconPill
      tone = 'meds'
      text = f.kind === 'asNeeded' ? format(t.asNeeded, { name: f.name, n: f.days, of: f.noted }, language) : format(t.missed, { name: f.name, n: f.n }, language)
      action = link(t.seeTreatments, () => onOpen('treatments'))
    }
    const I = icon
    return (
      <li key={i} className="flex gap-3 items-start">
        <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: `var(--cat-${tone}-soft)`, color: `var(--cat-${tone})` }} aria-hidden>
          <I size={17} stroke={1.9} />
        </span>
        <span className="flex flex-col gap-0.5 min-w-0">
          <span className="text-control">{text}</span>
          {action}
        </span>
      </li>
    )
  }

  return (
    <section aria-labelledby="stands-out" className="rounded-[var(--radius-card)] p-4 flex flex-col gap-2.5" style={{ background: 'var(--color-surface)', border: 'var(--card-border, 1px solid var(--color-hairline))', boxShadow: 'var(--card-shadow)' }}>
      <h2 id="stands-out" className="text-body font-bold">{t.title}</h2>
      {found.length > 0 ? <ul className="flex flex-col gap-3">{found.map(row)}</ul> : <p className="text-control">{t.calm}</p>}
      {found.some((f) => f.kind === 'lead') && <p className="text-caption" style={muted}>{t.caveat}</p>}
    </section>
  )
}
