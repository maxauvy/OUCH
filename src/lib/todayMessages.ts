// What waits for the person on the day's page, as one list: the quiet line under
// the title says how many things wait, and the sheet it opens lists them. Pure
// (no React, no Dexie), so the rules can be tested with plain Node.
//
// The rules:
// - A hard day (a flare under way) has no list at all: the soft word of the
//   hard days stands alone, and nothing else is asked. A drawn trial under way
//   is not in the list at all: it has its own line under the title and its card
//   in the form, there on a hard day too (the person needs to know whether today
//   is a day with or without, and its card is where a hard day becomes a rescue day).
// - Opening the sheet consumes nothing. A message leaves the list when the
//   person acts on it, or says "later": it is then away for 7 days, and the
//   second "later" is the last, it does not come back on the day's page (a lead
//   stays in Trends, an invitation in Settings).
// - A week of trial started before the draw came in is a state, not a message:
//   it is in the sheet, it is not counted, and a list with only that week has its
//   own line ("a trial is under way"), so the card is never out of reach.
// - The reminder to back up is not part of it: it keeps its own card.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { FlareEpisode } from './flares.ts'
import type { ActivityIllness } from './activityEvidence.ts'
import type { ForecastReading } from './forecast.ts'
import type { Regularity } from './regularity.ts'
import type { Lead, LeadChoices } from './leads.ts'
import type { LeadTrial } from './leadTrial.ts'
import type { MonthSummary } from './monthSummary.ts'
import type { WeeklyFinding } from './weeklySentence.ts'
import type { BeforeGoodDaysRow } from './beforeGoodDays.ts'
import { daysBetween, shiftISO } from './dates.ts'
import { firstStepKey, type FirstStep } from './firstSteps.ts'
import { FIRST_WEEK_KEY, type FirstWeek } from './firstWeek.ts'
import { TOOL_UNLOCKS, toolKey, type PacedTool } from './toolsPace.ts'

/** A flare is still worth a word of recognition this many days after its last day. */
export const CALM_DAYS = 7

/** How long a message set aside stays away. */
export const LATER_DAYS = 7
/** The second "later" is the last. */
export const LATER_MAX = 2
const MAX_KEYS = 60

/** What was answered to a message: set aside for a while, or done. By message key. */
export interface MessageLater {
  /** Away until this day (ISO); the day itself it is back. */
  until?: string
  /** How many times "later" was said. */
  count: number
  /** Acted on: it does not come back. */
  done?: boolean
  /** The day it was acted on, when it matters (a paced tool: the next one waits a week). */
  on?: string
}
export type MessageLaterMap = Record<string, MessageLater>

export type TodayMessage =
  | { kind: 'yesterday'; key: string; date: string }
  /** `firstStep`: offered to a new journal, as the first of its « Premiers pas ». */
  | { kind: 'reminder'; key: 'reminder'; firstStep?: true }
  | { kind: 'firstStep'; key: string; step: Exclude<FirstStep, 'reminder'> }
  | { kind: 'firstWeek'; key: typeof FIRST_WEEK_KEY; week: FirstWeek }
  | { kind: 'weekly'; key: string; finding: WeeklyFinding }
  | { kind: 'lead'; key: string; lead: Lead }
  | { kind: 'invite'; key: 'invite' }
  | { kind: 'rest'; key: string }
  | { kind: 'weather'; key: string; reading: ForecastReading }
  | { kind: 'activity'; key: 'activity'; illnesses: ActivityIllness[] }
  | { kind: 'regularity'; key: string; reading: Regularity }
  | { kind: 'calm'; key: string; episode: FlareEpisode }
  | { kind: 'month'; key: string; summary: MonthSummary }
  | { kind: 'trial'; key: 'trial'; trial: LeadTrial }
  | { kind: 'goodDay'; key: string; line: BeforeGoodDaysRow }
  /** « Doucement »: a tool OUCH brings now that the journal is ready for it (lib/toolsPace.ts), one a week at most. */
  | { kind: 'tool'; key: string; tool: PacedTool }

export interface TodayMessages {
  /** In the order the sheet lists them. */
  items: TodayMessage[]
  /** What the line counts: the things that wait for an answer. A trial under way is not one. */
  count: number
  /** A flare is under way: the day's page stays still (no animation for the trial either). */
  quiet?: true
}

export interface TodayMessagesInput {
  today: string
  /** A flare is under way: nothing is brought. */
  quiet: boolean
  later: MessageLaterMap | undefined
  /** Which suggestions the person lets through. */
  allow: { leads: boolean; weekly: boolean; trials: boolean; calm: boolean; month: boolean; rest?: boolean; weather?: boolean; regularity?: boolean; activity?: boolean; goodDay?: boolean }
  /** The leads Trends shows by default (`LeadList.shown`). */
  leads: Lead[]
  leadChoices: LeadChoices | undefined
  /** Leads under trial, now or before: the trial says more than a sentence on the notes. */
  tried: string[]
  /** The Sunday sentence, if there is one this Sunday. */
  weekly: WeeklyFinding | null
  /** The invitation to follow new indicators shows today (`shouldShowInvite`). */
  invite: boolean
  /** A flare that just ended and whose way back to the usual level is known (`recentReturn`). */
  calm: FlareEpisode | null
  /** The summary of the month that just ended (`monthSummary`). */
  month: MonthSummary | null
  /** The daily reminder, offered once to someone new who has none (`reminderOfferDue`): it is no longer asked at the first opening. */
  reminder?: boolean
  /** The journal is new (`newJournal`): the reminder offer is the first of the « Premiers pas ». */
  newJournal?: boolean
  /** The later « Premiers pas » due by the days noted (`dueFirstSteps`), in their order. */
  firstSteps?: Exclude<FirstStep, 'reminder'>[]
  /** A new journal's first seven days, until its patterns arrive (`firstWeek`): told once, in the weather. */
  firstWeek?: FirstWeek | null
  /** Yesterday has no pain level, though the day before has (`missedYesterday`): a gentle offer to write it, today only. */
  yesterday?: string | null
  /** Yesterday was a big day for this person (`bigDayBefore`): a soft word for today only. */
  rest?: boolean
  /** Tomorrow's pressure falls and the diary shows such days were harder than chance gives (`forecastReading`): a soft word for today only. */
  weather?: ForecastReading | null
  /** Doses of a scheduled treatment noted as missed lately (`regularityReading`): a soft word, back only if a new one is missed. */
  regularity?: Regularity | null
  /** The tracked illnesses that have a source on exercise (`activityIllnesses`): said once, in one card. */
  activity?: ActivityIllness[]
  /** Today is the first good day of a row and something stands out before such days (`goodDayHint`): a soft word, at most once a week. */
  goodDay?: BeforeGoodDaysRow | null
  /** « Doucement »: the tool due today (`dueTool`), if any. */
  tool?: PacedTool | null
  /** The trial under way, or just over and waiting to be closed. */
  trial: LeadTrial | undefined
}

/** Whether a message is away today: acted on, set aside for now, or set aside for the last time. */
export function isAway(later: MessageLater | undefined, today: string): boolean {
  if (!later) return false
  if (later.done || later.count >= LATER_MAX) return true
  return later.until !== undefined && today < later.until
}

/** Whether a message whose key is `prefix` and a day was answered (done or set aside) on or after `since`. */
function answeredSince(later: MessageLaterMap | undefined, prefix: string, since: string): boolean {
  return Object.entries(later ?? {}).some(([key, v]) => key.startsWith(prefix) && key.slice(prefix.length) >= since && (v.done || v.count > 0))
}

/** The last flare that is over, when it ended within `CALM_DAYS` and the pain came back to the usual level at least a day later. */
export function recentReturn(episodes: readonly FlareEpisode[], today: string): FlareEpisode | null {
  const over = episodes.filter((e) => !e.ongoing && !e.endUnknown && (e.recoveryDays ?? 0) >= 1 && daysBetween(e.end, today) <= CALM_DAYS)
  return over.at(-1) ?? null
}

export function todayMessages(input: TodayMessagesInput): TodayMessages {
  const { today, quiet, later, allow, leads, leadChoices, tried, weekly, invite, calm, month, rest, yesterday, reminder, newJournal, firstSteps, firstWeek, weather, regularity, activity, goodDay, trial, tool } = input
  // A drawn trial has its own place on the day's page (a line under the title, its card in the form): it is not in this list.
  if (quiet) return { items: [], count: 0, quiet: true }
  const waiting = (key: string) => !isAway(later?.[key], today)

  const items: TodayMessage[] = []
  // Today only: the key carries the day, so tomorrow it is gone whatever was answered.
  if (yesterday && waiting(`yesterday:${yesterday}`)) items.push({ kind: 'yesterday', key: `yesterday:${yesterday}`, date: yesterday })
  // The « Premiers pas » come before the other suggestions, one at a time: the next waits while the reminder is in the list.
  const reminderShown = !!reminder && waiting('reminder')
  if (reminderShown) items.push(newJournal ? { kind: 'reminder', key: 'reminder', firstStep: true } : { kind: 'reminder', key: 'reminder' })
  const step = reminderShown ? undefined : firstSteps?.find((s) => waiting(firstStepKey(s)))
  if (step) items.push({ kind: 'firstStep', key: firstStepKey(step), step })
  // Something given back, not a step: it does not wait for the steps.
  if (firstWeek && waiting(FIRST_WEEK_KEY)) items.push({ kind: 'firstWeek', key: FIRST_WEEK_KEY, week: firstWeek })
  if (tool && waiting(toolKey(tool))) items.push({ kind: 'tool', key: toolKey(tool), tool })
  if (allow.rest && rest && waiting(`rest:${today}`)) items.push({ kind: 'rest', key: `rest:${today}` })
  if (allow.weather && weather && waiting(`weather:${today}`)) items.push({ kind: 'weather', key: `weather:${today}`, reading: weather })
  const regularityKey = regularity ? `regularity:${regularity.medicationId}:${regularity.last}` : ''
  if (allow.regularity && regularity && waiting(regularityKey)) items.push({ kind: 'regularity', key: regularityKey, reading: regularity })
  if (allow.activity && activity?.length && waiting('activity')) items.push({ kind: 'activity', key: 'activity', illnesses: activity })
  // Today only, and not again within a week of one answered: a good day is a good day, not a lesson.
  if (allow.goodDay && goodDay && waiting(`goodDay:${today}`) && !answeredSince(later, 'goodDay:', shiftISO(today, -LATER_DAYS)))
    items.push({ kind: 'goodDay', key: `goodDay:${today}`, line: goodDay })
  if (allow.weekly && weekly && waiting(`weekly:${today}`)) items.push({ kind: 'weekly', key: `weekly:${today}`, finding: weekly })
  if (allow.leads) {
    for (const lead of leads) {
      const key = `lead:${lead.key}`
      if (!leadChoices?.[lead.key] && !tried.includes(lead.key) && waiting(key)) items.push({ kind: 'lead', key, lead })
    }
  }
  // Keyed by the trial it follows: after the next week done, the offer is a new one.
  if (invite) items.push({ kind: 'invite', key: 'invite' })
  const calmKey = calm ? `calm:${calm.start}` : ''
  if (allow.calm && calm && waiting(calmKey)) items.push({ kind: 'calm', key: calmKey, episode: calm })
  const monthKey = month ? `month:${month.month}` : ''
  if (allow.month && month && waiting(monthKey)) items.push({ kind: 'month', key: monthKey, summary: month })

  const count = items.length
  // A week started before the draw came in keeps its card here.
  if (trial && !trial.plan) items.push({ kind: 'trial', key: 'trial', trial })
  return { items, count }
}

/** What a journal begun « Doucement » is brought on its day's page (lib/toolsPace.ts): the steps of a new journal and the soft words,
 * not the readings of the notes (leads, the Sunday sentence, the month, tomorrow's weather, regularity, activity, good days) nor the
 * invitation to follow more: those come later, one at a time, when the journal is ready for them. */
export const GRADUAL_KINDS: readonly TodayMessage['kind'][] = ['yesterday', 'reminder', 'firstStep', 'firstWeek', 'tool', 'invite', 'rest', 'calm']

/** The day's list for the pace of the journal: unchanged for 'all'; for 'gradual', only GRADUAL_KINDS, plus what the tools already
 * brought let through (`TOOL_UNLOCKS`: « Ce qui semble t'aider » lets the readings of the notes in), and one of them at a time (the
 * first, in the list's order), so the line under the title never says more than « 1 petite chose ». A trial's week stays: it is a state. */
export function pacedMessages(messages: TodayMessages, pace: 'gradual' | 'all', reached: readonly PacedTool[] = []): TodayMessages {
  if (pace === 'all' || messages.quiet) return messages
  const allowed = new Set<TodayMessage['kind']>([...GRADUAL_KINDS, ...reached.flatMap((t) => TOOL_UNLOCKS[t])])
  const counted = messages.items.slice(0, messages.count)
  const first = counted.find((m) => allowed.has(m.kind))
  const items = [...(first ? [first] : []), ...messages.items.slice(messages.count)]
  return { items, count: first ? 1 : 0 }
}

/** Keeps the map from growing for ever: the most recent keys stay. */
function capped(map: MessageLaterMap): MessageLaterMap {
  const entries = Object.entries(map)
  return entries.length <= MAX_KEYS ? map : Object.fromEntries(entries.slice(-MAX_KEYS))
}

/** "Later": away for `LATER_DAYS`; the second time, for good. */
export function postpone(later: MessageLaterMap | undefined, key: string, today: string): MessageLaterMap {
  const { [key]: previous, ...others } = later ?? {}
  const count = (previous?.count ?? 0) + 1
  return capped({ ...others, [key]: { count, until: count >= LATER_MAX ? undefined : shiftISO(today, LATER_DAYS) } })
}

/** The person acted on it: it does not come back. */
export function markDone(later: MessageLaterMap | undefined, key: string, on?: string): MessageLaterMap {
  const { [key]: previous, ...others } = later ?? {}
  return capped({ ...others, [key]: { count: previous?.count ?? 0, done: true, ...(on ? { on } : {}) } })
}
