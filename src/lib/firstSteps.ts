// « Premiers pas »: for someone who starts a journal, three small steps brought one at a time in « Pour toi », each saying
// where it stands (« 1 sur 3 ») and what comes next. Chosen over a checklist card (mockup D, 2026-12-04): nothing more on
// the day's page, no box left empty for days, « Plus tard » like every other message.
//
// 1. A reminder in the evening: the existing offer (`reminderOfferDue`, from 2 days noted), shown as the first step.
// 2. Soulager, for the hard moments: from 3 days noted.
// 3. The first curve in the Journal: from 14 days noted, the « about two weeks » the journal's own empty state speaks of.
//
// Only for a journal that is new: its first day noted is recent. A journal kept for months never sees them, even after
// an update. A step answered (acted on, or « Plus tard » twice) does not come back; one set aside comes back a week later,
// like the other messages. One step at a time: the next one waits while an earlier one is in the list.
//
// Pure, so plain Node can test it. Imports carry a `.ts` extension for that reason.

import { daysBetween } from './dates.ts'

export type FirstStep = 'reminder' | 'soulager' | 'curve'
export const FIRST_STEPS: readonly FirstStep[] = ['reminder', 'soulager', 'curve']

/** Soulager is brought from this many days noted… */
export const SOULAGER_FROM_DAYS = 3
/** …and the first curve from this many. */
export const CURVE_FROM_DAYS = 14
/** A journal whose first day noted is older than this is not new: no first steps. */
export const NEW_JOURNAL_DAYS = 60

/** The key of a step in the map of answered messages. The reminder keeps its own key, `reminder`. */
export const firstStepKey = (step: Exclude<FirstStep, 'reminder'>) => `firstStep:${step}`

/** Its place among the three, from 1. */
export const firstStepNumber = (step: FirstStep) => FIRST_STEPS.indexOf(step) + 1

/** Whether the journal is new enough for the first steps: something noted, the first day within `NEW_JOURNAL_DAYS`. */
export function newJournal(firstDay: string | undefined, today: string): boolean {
  return !!firstDay && daysBetween(firstDay, today) <= NEW_JOURNAL_DAYS
}

/** Which of the later steps (Soulager, the curve) is due by the days noted, before checking whether it was answered. */
export function dueFirstSteps(input: { loggedDays: number; firstDay: string | undefined; today: string }): Exclude<FirstStep, 'reminder'>[] {
  const { loggedDays, firstDay, today } = input
  if (!newJournal(firstDay, today)) return []
  const due: Exclude<FirstStep, 'reminder'>[] = []
  if (loggedDays >= SOULAGER_FROM_DAYS) due.push('soulager')
  if (loggedDays >= CURVE_FROM_DAYS) due.push('curve')
  return due
}
