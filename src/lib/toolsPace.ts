// « Ce qu'OUCH peut faire d'autre »: the tools OUCH can add to a journal, and how it shows them. Someone who starts « doucement » sees a
// short day's page and is offered one tool at a time as their journal is ready for it; someone who starts « tout de suite », or who
// kept a journal before the choice existed, sees everything at once. Either way every tool can be turned on at any time from the list:
// the pace only decides what OUCH brings up by itself, never what is allowed.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { FactorKey, Settings } from '../db/types.ts'
import { todayISO } from './dates.ts'
import type { MessageLater, TodayMessage } from './todayMessages.ts'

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
  id: 'leads' | 'medications' | 'zones' | 'cycle' | 'physio' | 'kids' | 'share'
  group: ToolGroup
  isOn: (settings: Settings) => boolean
  turnOn: (settings: Settings) => Partial<Settings>
}

/** A tool that is always there, in a tab: the list only says where. */
export interface PlaceTool {
  id: 'month' | 'report' | 'mdph' | 'breath'
  group: ToolGroup
}

/** Whether the day's page shows its weather tile: always with « Tous maintenant »; with « Doucement », once sharing was brought and
 * taken, or when a share is already set up. */
export function shareShown(s: Settings): boolean {
  return toolsPace(s) === 'all' || !!s.weatherShare || !!s.leadsSeen?.later?.[toolKey('share')]?.done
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
  // The weather tile of the day's page: always there with « Tous maintenant »; with « Doucement », once sharing was brought and taken.
  {
    id: 'share',
    group: 'close',
    isOn: (s) => shareShown(s),
    turnOn: (s) => ({
      leadsSeen: { trends: [], declined: [], ...s.leadsSeen, later: { ...s.leadsSeen?.later, [toolKey('share')]: { count: s.leadsSeen?.later?.[toolKey('share')]?.count ?? 0, done: true, on: todayISO() } } },
    }),
  },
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

// ── « Doucement »: the tools OUCH brings by itself, one at a time ──
// The first week (its sky) and the first curve are already brought to every new journal (« Premiers pas », lib/firstSteps.ts). After
// them, a journal begun « Doucement » is offered, in the day's list « Pour toi »: sending its weather to someone close once it has
// 10 days, what seems to help once it has 21 (which also lets the readings of the notes into the list), and the report when an
// appointment is less than two weeks away. Never two in the same week: one answered (done, or « Plus tard ») holds the next for 7 days.

export const PACED_TOOLS = ['report', 'share', 'leads'] as const
export type PacedTool = (typeof PACED_TOOLS)[number]

export const SHARE_FROM_DAYS = 10
export const LEADS_FROM_DAYS = 21
/** The report is offered when the appointment is this many days away or fewer. */
export const REPORT_BEFORE_DAYS = 14
/** One paced tool answered holds the next for this many days. */
export const PACE_GAP_DAYS = 7
const LATER_MAX = 2

/** What each tool, once taken, lets into the day's list of a journal begun « Doucement ». */
export const TOOL_UNLOCKS: Record<PacedTool, readonly TodayMessage['kind'][]> = {
  leads: ['lead', 'weekly', 'goodDay', 'month', 'invite', 'activity', 'regularity', 'weather'],
  share: [],
  report: [],
}

export const toolKey = (tool: PacedTool) => `tool:${tool}`

type Later = Partial<Record<string, MessageLater>>

/** The tools taken (acted on), in PACED_TOOLS' order. */
export function reachedTools(later: Later | undefined): PacedTool[] {
  return PACED_TOOLS.filter((t) => later?.[toolKey(t)]?.done)
}

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)

/** Whether a tool is ready for this journal today, whatever was answered. */
export function toolReady(tool: PacedTool, input: { loggedDays: number; today: string; appointment?: string }): boolean {
  if (tool === 'report') return !!input.appointment && days(input.today, input.appointment) >= 0 && days(input.today, input.appointment) <= REPORT_BEFORE_DAYS
  return input.loggedDays >= (tool === 'share' ? SHARE_FROM_DAYS : LEADS_FROM_DAYS)
}

/** Set aside for good: « Plus tard » said twice. */
const gone = (m: MessageLater | undefined) => !!m && !m.done && m.count >= LATER_MAX && !m.until

/** The tool to bring today to a journal begun « Doucement », or null: the report first (it has a date), then sharing, then what helps.
 * Nothing while one was answered less than PACE_GAP_DAYS ago (taken that recently, or set aside until a day still to come). */
export function dueTool(input: { pace: ToolsPace; loggedDays: number; today: string; later: Later | undefined; appointment?: string }): PacedTool | null {
  if (input.pace !== 'gradual') return null
  const { later, today } = input
  const recent = PACED_TOOLS.some((t) => {
    const m = later?.[toolKey(t)]
    return !!m && ((!!m.done && !!m.on && days(m.on, today) < PACE_GAP_DAYS) || (!!m.until && m.until > today))
  })
  if (recent) return null
  return PACED_TOOLS.find((t) => {
    const m = later?.[toolKey(t)]
    return !m?.done && !gone(m) && toolReady(t, input)
  }) ?? null
}

export type ToolStep = { tool: PacedTool; state: 'taken' | 'now' | 'waiting'; daysLeft?: number }

/** « Ce qui vient ensuite », in the tools sheet: each paced tool, taken, offered now, or waiting (with the days of notes still to come). */
export function toolSteps(input: { loggedDays: number; today: string; later: Later | undefined; appointment?: string; due: PacedTool | null }): ToolStep[] {
  return (['share', 'leads', 'report'] as const).map((tool) => {
    if (input.later?.[toolKey(tool)]?.done) return { tool, state: 'taken' as const }
    if (input.due === tool) return { tool, state: 'now' as const }
    const from = tool === 'share' ? SHARE_FROM_DAYS : tool === 'leads' ? LEADS_FROM_DAYS : undefined
    return { tool, state: 'waiting' as const, ...(from !== undefined && input.loggedDays < from ? { daysLeft: from - input.loggedDays } : {}) }
  })
}
