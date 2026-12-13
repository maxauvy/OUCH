import type { Icon } from '@tabler/icons-react'
import { IconBodyScan, IconBulb, IconCloud, IconCalendarHeart, IconCalendarMonth, IconCheck, IconFileText, IconFolder, IconMoodKid, IconPill, IconStretching, IconWind } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import { useSettings } from '../../hooks/useSettings'
import { format, useLanguage, useTranslation } from '../../i18n'
import { dueTool, reachedTools, toolKey, toolSteps, toolsByGroup, toolsPace, type Tool } from '../../lib/toolsPace'
import { markDone } from '../../lib/todayMessages'
import { updateLeadsSeen } from '../../lib/leadsSeenStore'
import { todayISO } from '../../lib/dates'
import { useLoggedEntries } from '../../hooks/useEntries'
import type { Settings } from '../../db/types'
import { ModalSheet } from '../ui/ModalSheet'
import { RoundIcon } from '../ui/RoundIcon'

const ICONS: Record<Tool['id'], Icon> = {
  month: IconCalendarMonth,
  breath: IconWind,
  leads: IconBulb,
  medications: IconPill,
  zones: IconBodyScan,
  cycle: IconCalendarHeart,
  report: IconFileText,
  mdph: IconFolder,
  physio: IconStretching,
  kids: IconMoodKid,
  share: IconCloud,
}

/** « Ce qu'OUCH peut faire d'autre »: every tool, with one sentence on what it does for the person. A tool with a switch is turned on
 * here (« Essayer ») and turned off in its own setting; one that is always there says where it lives. */
export function ToolsSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslation().tools
  const language = useLanguage()
  const settings = useSettings()
  const muted = { color: 'var(--color-ink-muted)' }
  const logged = useLoggedEntries()
  const gradual = toolsPace(settings) === 'gradual'
  return (
    <ModalSheet title={t.title} closeLabel={t.close} onClose={onClose}>
      <p className="text-body" style={muted}>
        {t.intro}
      </p>
      {gradual && logged && <NextSteps settings={settings} loggedDays={logged.length} />}
      {toolsByGroup().map(({ group, tools }) => (
        <section key={group} className="flex flex-col gap-1">
          <h3 className="text-caption font-semibold mt-2" style={muted}>
            {t.groups[group]}
          </h3>
          <ul className="flex flex-col">
            {tools.map((tool) => {
              const item = t.items[tool.id]
              // « Doucement »: what helps is « en place » once it was brought and taken (as the timeline says), and « Essayer » brings it now.
              const pacedLeads = gradual && tool.id === 'leads'
              const on = tool.kind === 'switch' && tool.isOn(settings) && (!pacedLeads || reachedTools(settings.leadsSeen?.later).includes('leads'))
              return (
                <li key={tool.id} className="flex items-center gap-3 py-2.5">
                  <RoundIcon icon={ICONS[tool.id]} className="self-start mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-body font-semibold">{item.title}</p>
                    <p className="text-caption mt-0.5" style={muted}>
                      {item.text}
                    </p>
                    {tool.kind === 'place' && (
                      <p className="text-caption mt-1 font-semibold" style={{ color: 'var(--color-ink)' }}>
                        {t.where[tool.id]}
                      </p>
                    )}
                  </div>
                  {tool.kind === 'switch' &&
                    (on ? (
                      <span className="shrink-0 flex items-center gap-1 text-caption font-semibold" style={muted}>
                        <IconCheck size={16} stroke={2.2} aria-hidden />
                        {t.on}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          void updateSettings(tool.turnOn(settings))
                          if (pacedLeads) void updateLeadsSeen((seen) => ({ ...seen, later: markDone(seen.later, toolKey('leads'), todayISO()) }))
                        }}
                        aria-label={format(t.tryLabel, { tool: item.title }, language)}
                        className="shrink-0 min-h-11 px-4 rounded-full text-caption font-semibold"
                        style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }}
                      >
                        {t.try}
                      </button>
                    ))}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </ModalSheet>
  )
}

/** « Ce qui vient ensuite » (« Doucement » only): what OUCH will bring and when, so nothing feels hidden. Not buttons: each is turned on
 * from the list below, or comes in the day's list « Pour toi » on its day. */
function NextSteps({ settings, loggedDays }: { settings: Settings; loggedDays: number }) {
  const t = useTranslation().tools
  const language = useLanguage()
  const today = todayISO()
  const later = settings.leadsSeen?.later
  const appointment = settings.consultation?.date
  const due = dueTool({ pace: 'gradual', loggedDays, today, later, appointment })
  const steps = toolSteps({ loggedDays, today, later, appointment, due })
  const muted = { color: 'var(--color-ink-muted)' }
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-caption font-semibold mt-2" style={muted}>
        {t.paced.nextTitle}
      </h3>
      <p className="text-caption" style={muted}>
        {t.paced.nextIntro}
      </p>
      <ol className="flex flex-col mt-1">
        {steps.map((s) => (
          <li key={s.tool} className="flex items-center gap-3 py-2">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
              style={{
                background: s.state === 'taken' ? 'var(--color-brand)' : 'transparent',
                boxShadow: s.state === 'taken' ? undefined : s.state === 'now' ? 'inset 0 0 0 2.5px var(--color-brand)' : 'inset 0 0 0 1.5px var(--color-control-off)',
                color: 'var(--color-on-brand)',
              }}
              aria-hidden
            >
              {s.state === 'taken' && <IconCheck size={14} stroke={3} />}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-body font-semibold">{t.paced.items[s.tool].name}</span>
              <span className="block text-caption" style={muted}>
                {s.state === 'taken'
                  ? t.paced.taken
                  : s.state === 'now'
                    ? t.paced.now
                    : s.daysLeft !== undefined
                      ? format(t.paced.daysLeft, { n: s.daysLeft }, language)
                      : s.tool === 'report'
                        ? t.paced.appointment
                        : t.paced.soon}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
