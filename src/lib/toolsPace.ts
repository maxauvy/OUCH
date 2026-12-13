// « Ce qu'OUCH peut faire d'autre »: the tools OUCH can add to a journal, and how it shows them. Someone who starts « doucement » sees a
// short day's page and is offered one tool at a time as their journal is ready for it; someone who starts « tout de suite », or who
// kept a journal before the choice existed, sees everything at once. Either way every tool can be turned on at any time from the list:
// the pace only decides what OUCH brings up by itself, never what is allowed.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { FactorKey, Settings } from '../db/types.ts'

export type ToolsPace = NonNullable<Settings['toolsPace']>

/** The pace of a journal: missing is 'all', so nothing a journal showed before the choice existed disappears. */
export function toolsPace(settings: Pick<Settings, 'toolsPace'>): ToolsPace {
  return settings.toolsPace ?? 'all'
}

/** The pace the end of the setup shows: the one chosen, else 'gradual' for a first setup and 'all' when it is run again. */
export function setupPace(settings: Pick<Settings, 'toolsPace'>, firstPass: boolean): ToolsPace {
  return settings.toolsPace ?? (firstPass ? 'gradual' : 'all')
}

export const TOOL_GROUPS = ['understand', 'note', 'care', 'close'] as const
export type ToolGroup = (typeof TOOL_GROUPS)[number]

/** A tool turned on by one of the switches it already has in Réglages (its home: it is turned off there). */
export interface SwitchTool {
  id: 'leads' | 'medications' | 'zones' | 'cycle' | 'physio' | 'kids'
  group: ToolGroup
  isOn: (settings: Settings) => boolean
  turnOn: (settings: Settings) => Partial<Settings>
}

/** A tool that is always there, in a tab: the list only says where. */
export interface PlaceTool {
  id: 'month' | 'report' | 'mdph' | 'breath'
  group: ToolGroup
}

const factorOn = (key: FactorKey) => ({
  isOn: (s: Settings) => s.enabledFactors.includes(key),
  turnOn: (s: Settings): Partial<Settings> => ({ enabledFactors: s.enabledFactors.includes(key) ? s.enabledFactors : [...s.enabledFactors, key] }),
})

export const SWITCH_TOOLS: readonly SwitchTool[] = [
  { id: 'leads', group: 'understand', isOn: (s) => s.suggestionsEnabled, turnOn: () => ({ suggestionsEnabled: true }) },
  { id: 'medications', group: 'note', ...factorOn('medications') },
  { id: 'zones', group: 'note', ...factorOn('painLocations') },
  { id: 'cycle', group: 'note', isOn: (s) => s.cycleTrackingEnabled, turnOn: () => ({ cycleTrackingEnabled: true }) },
  { id: 'physio', group: 'care', isOn: (s) => !!s.physioTracking, turnOn: () => ({ physioTracking: true }) },
  { id: 'kids', group: 'close', isOn: (s) => s.kidsTabEnabled, turnOn: () => ({ kidsTabEnabled: true }) },
]

export const PLACE_TOOLS: readonly PlaceTool[] = [
  { id: 'month', group: 'understand' },
  { id: 'breath', group: 'understand' },
  { id: 'report', group: 'care' },
  { id: 'mdph', group: 'care' },
]

export type Tool = ({ kind: 'switch' } & SwitchTool) | ({ kind: 'place' } & PlaceTool)

/** The list, group by group in TOOL_GROUPS' order: in each, the tools always there first, then those to turn on. */
export function toolsByGroup(): { group: ToolGroup; tools: Tool[] }[] {
  return TOOL_GROUPS.map((group) => ({
    group,
    tools: [
      ...PLACE_TOOLS.filter((t) => t.group === group).map((t) => ({ kind: 'place' as const, ...t })),
      ...SWITCH_TOOLS.filter((t) => t.group === group).map((t) => ({ kind: 'switch' as const, ...t })),
    ],
  })).filter((g) => g.tools.length > 0)
}
