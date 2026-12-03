// The daily reminder as a calendar event (see lib/agendaReminder.ts, the same as OUCH's own): Duo's own event, with no key in it.

import { buildReminderIcs, googleCalendarUrl, isAndroid } from '../lib/agendaReminder'
import { loadReminder, saveReminder, type DuoReminder } from './store'
import { strings as t } from './strings'

/** Duo's own event, apart from OUCH's reminder if both are on the same phone. */
const DUO_REMINDER_UID = 'ouch-duo-daily-reminder@maxauvy.github.io'
export const PRESETS = ['08:00', '12:30', '19:00']
/** Android only downloads a .ics: there, Google Calendar's own « new event » page, filled in. */
export const ANDROID = isAndroid(navigator.userAgent)

/** 'HH:MM' as Duo says it: « 19 h 00 », « 19:00 ». */
export function clockOf(time: string): string {
  const [h, m] = time.split(':').map(Number)
  return t.clock(h ?? 0, m ?? 0)
}

/**
 * The calendar file, opened by the phone's calendar. The event's address is Duo's own, without what follows `#`: the key that opens
 * the image must not sit in a calendar synced to iCloud or Google. Duo, opened from there, already knows whose weather to show.
 */
export function makeReminder(time: string, title: string): DuoReminder {
  const sequence = (loadReminder()?.sequence ?? -1) + 1
  const reminder = { time, sequence }
  const event = { time, appUrl: location.origin + location.pathname, title, description: t.reminderEventText, now: new Date() }
  saveReminder(reminder)
  if (ANDROID) {
    window.open(googleCalendarUrl(event), '_blank', 'noopener')
    return reminder
  }
  const ics = buildReminderIcs({ ...event, sequence, uid: DUO_REMINDER_UID })
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'ouch-duo-rappel.ics'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Not at once: some phones read the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return reminder
}

