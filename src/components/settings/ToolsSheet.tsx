import type { Icon } from '@tabler/icons-react'
import { IconBodyScan, IconBulb, IconCalendarHeart, IconCalendarMonth, IconCheck, IconFileText, IconFolder, IconMoodKid, IconPill, IconStretching, IconWind } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import { useSettings } from '../../hooks/useSettings'
import { format, useLanguage, useTranslation } from '../../i18n'
import { toolsByGroup, type Tool } from '../../lib/toolsPace'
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
}

/** « Ce qu'OUCH peut faire d'autre »: every tool, with one sentence on what it does for the person. A tool with a switch is turned on
 * here (« Essayer ») and turned off in its own setting; one that is always there says where it lives. */
export function ToolsSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslation().tools
  const language = useLanguage()
  const settings = useSettings()
  const muted = { color: 'var(--color-ink-muted)' }
  return (
    <ModalSheet title={t.title} closeLabel={t.close} onClose={onClose}>
      <p className="text-body" style={muted}>
        {t.intro}
      </p>
      {toolsByGroup().map(({ group, tools }) => (
        <section key={group} className="flex flex-col gap-1">
          <h3 className="text-caption font-semibold mt-2" style={muted}>
            {t.groups[group]}
          </h3>
          <ul className="flex flex-col">
            {tools.map((tool) => {
              const item = t.items[tool.id]
              const on = tool.kind === 'switch' && tool.isOn(settings)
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
                        onClick={() => void updateSettings(tool.turnOn(settings))}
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
