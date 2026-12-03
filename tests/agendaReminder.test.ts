// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReminderIcs, escapeText, foldLine, googleCalendarUrl, isAndroid, REMINDER_UID } from '../src/lib/agendaReminder.ts'

const base = {
  time: '20:00',
  appUrl: 'https://maxauvy.github.io/OUCH/',
  title: 'OUCH · 2 minutes pour toi',
  description: 'Ta météo du jour t’attend, si tu veux.',
  sequence: 0,
  now: new Date(2026, 10, 9, 8, 30, 0),
}
const lines = (ics: string) => ics.split('\r\n')
const unfold = (ics: string) => ics.replace(/\r\n /g, '')

test('the file is one daily event with an alarm at the exact time, free, and neutral', () => {
  const ics = buildReminderIcs(base)
  const l = lines(unfold(ics))
  assert.equal(l[0], 'BEGIN:VCALENDAR')
  assert.ok(l.includes('RRULE:FREQ=DAILY'))
  assert.ok(l.includes('TRANSP:TRANSPARENT'))
  assert.ok(l.includes('TRIGGER:PT0S'))
  assert.ok(l.includes(`UID:${REMINDER_UID}`))
  assert.ok(l.includes('SUMMARY:OUCH · 2 minutes pour toi'))
  assert.ok(!/douleur|pain|maladie/i.test(ics.split('DESCRIPTION')[0]), 'the title says nothing of pain')
  assert.ok(ics.endsWith('\r\n'))
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 1)
})

test('the time is floating (no zone, no Z), five minutes long', () => {
  const l = lines(buildReminderIcs(base))
  assert.ok(l.includes('DTSTART:20261109T200000'))
  assert.ok(l.includes('DTEND:20261109T200500'))
})

test('a time already past today starts tomorrow, and a late time ends after midnight', () => {
  assert.ok(lines(buildReminderIcs({ ...base, time: '07:00' })).includes('DTSTART:20261110T070000'))
  const late = lines(buildReminderIcs({ ...base, time: '23:58' }))
  assert.ok(late.includes('DTSTART:20261109T235800'))
  assert.ok(late.includes('DTEND:20261110T000300'))
})

test('the sequence rises so that a new file replaces the event', () => {
  assert.ok(lines(buildReminderIcs({ ...base, sequence: 3 })).includes('SEQUENCE:3'))
})

test('text is escaped, and the address is in the description and the URL', () => {
  assert.equal(escapeText('a, b; c\\d\ne'), 'a\\, b\\; c\\\\d\\ne')
  const l = lines(unfold(buildReminderIcs(base)))
  assert.ok(l.some((x) => x.startsWith('DESCRIPTION:') && x.includes('https://maxauvy.github.io/OUCH/')))
  assert.ok(l.includes('URL:https://maxauvy.github.io/OUCH/'))
})

test('long lines are folded at 75 octets, never inside a character, and unfold to the original', () => {
  const long = 'DESCRIPTION:' + 'é'.repeat(80)
  const folded = foldLine(long)
  for (const part of folded.split('\r\n')) assert.ok(new TextEncoder().encode(part).length <= 75, part)
  assert.equal(folded.replace(/\r\n /g, ''), long)
  assert.equal(foldLine('SHORT'), 'SHORT')
})

test('a time that is not HH:MM is refused', () => {
  assert.throws(() => buildReminderIcs({ ...base, time: '' }), RangeError)
  assert.throws(() => buildReminderIcs({ ...base, time: '24:00' }), RangeError)
})

test('another app’s event (OUCH Duo) keeps its own id, apart from OUCH’s reminder', async () => {
  const { buildReminderIcs: build } = await import('../src/lib/agendaReminder.ts')
  const ics = build({ time: '19:00', appUrl: 'https://maxauvy.github.io/OUCH/duo/', title: 'La météo de Maman', description: 'Ouvrir OUCH Duo', sequence: 0, now: new Date(2026, 11, 1, 12), uid: 'ouch-duo-daily-reminder@maxauvy.github.io' })
  assert.ok(ics.includes('UID:ouch-duo-daily-reminder@maxauvy.github.io\r\n'))
  assert.ok(!ics.includes('#'))
})

test('on Android, Google Calendar’s new-event link carries the same daily event', () => {
  const url = new URL(googleCalendarUrl(base))
  assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render')
  const q = url.searchParams
  assert.equal(q.get('action'), 'TEMPLATE')
  assert.equal(q.get('text'), base.title)
  assert.equal(q.get('dates'), '20261109T200000/20261109T200500', 'local time, no zone, same first day as the file')
  assert.equal(q.get('recur'), 'RRULE:FREQ=DAILY')
  assert.equal(q.get('details'), `${base.description}\n${base.appUrl}`)
  assert.equal(googleCalendarUrl({ ...base, now: new Date(2026, 10, 9, 21, 0) }).match(/dates=(\d{8})/)?.[1], '20261110', 'tomorrow once the time is past')
})

test('Android is told apart from the iPhone and the desktop', () => {
  assert.ok(isAndroid('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36'))
  assert.ok(!isAndroid('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1'))
  assert.ok(!isAndroid('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15'))
})
