// Run with `npm test` (plain Node, no test framework: Node strips the types).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { DEVICE_ONLY_SETTINGS, sanitizeBackup, sanitizeDeviceChoices, sanitizeSettings } from '../src/lib/backupSanitize.ts'

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('every setting comes back from a backup, or is listed as kept on the device on purpose', () => {
  // A new setting that is neither read back by sanitizeSettings nor listed in DEVICE_ONLY_SETTINGS would be lost after a reinstall.
  const types = source('../src/db/types.ts')
  const block = types.slice(types.indexOf('export interface Settings {'))
  const keys = [...block.slice(0, block.indexOf('\n}\n')).matchAll(/^ {2}([a-zA-Z]+)\??:/gm)].map((m) => m[1]!)
  const sanitizer = source('../src/lib/backupSanitize.ts')
  const body = sanitizer.slice(sanitizer.indexOf('export function sanitizeSettings'))
  const restored = new Set([...body.slice(0, body.indexOf('\n}\n')).matchAll(/^ {4}([a-zA-Z]+):/gm)].map((m) => m[1]!))
  const lost = keys.filter((k) => !restored.has(k) && !(DEVICE_ONLY_SETTINGS as readonly string[]).includes(k))
  assert.ok(keys.length > 60, 'the settings were found')
  assert.deepEqual(lost, [])
})

test('what was seen, the breathing screen and the calendar event come back', () => {
  const raw = {
    agendaReminder: { time: '20:00', sequence: 2 },
    hardDaysSeen: { start: '2026-11-21', date: '2026-11-24', dismissed: true },
    leadsSeen: { trends: ['sleep'], declined: [], later: { 'weekly:sleep': { count: 1, until: '2026-12-01' } } },
    newsSeen: ['0.19.0'],
    zonesNoticeSeen: true,
    consultationCardClosed: { date: '2026-11-03', kind: 'after' },
    goodDayNoteAsked: '2026-11-21',
    prescriptionCardState: { start: '2026-10-01', closed: true },
    yearReviewSeen: 2026,
    reliefSeconds: 300,
    reliefVibrate: false,
    reliefMusic: true,
    reliefAuto: true,
    lastBackupAt: 1_790_000_000_000,
  }
  assert.deepEqual(sanitizeSettings(raw), raw)
})

test('bad values are left out, not guessed', () => {
  const s = sanitizeSettings({ agendaReminder: { time: '25:00', sequence: 1 }, hardDaysSeen: { start: 'x' }, yearReviewSeen: 1.5, reliefSeconds: -3, leadsSeen: { later: { __proto__: { count: 1 } } } })
  assert.equal(s?.agendaReminder, undefined)
  assert.equal(s?.hardDaysSeen, undefined)
  assert.equal(s?.yearReviewSeen, undefined)
  assert.equal(s?.reliefSeconds, undefined)
  assert.equal(s?.leadsSeen, undefined)
})

test('the image for relatives comes back with its key and link only', () => {
  const key = 'a'.repeat(43)
  const link = 'https://www.dropbox.com/scl/fi/abc/ouch-meteo.bin?rlkey=xyz&dl=0'
  assert.deepEqual(sanitizeSettings({ weatherShare: { key, link, sentKey: 'k', sentAt: 1, lastFailure: 'auth' } })?.weatherShare, { key, link })
  // A link elsewhere than Dropbox is dropped (the next image makes one); no valid key, no share at all.
  assert.deepEqual(sanitizeSettings({ weatherShare: { key, link: 'https://evil.example/x' } })?.weatherShare, { key })
  assert.equal(sanitizeSettings({ weatherShare: { key: 'short', link } })?.weatherShare, undefined)
})

test('the look and the early access come back', () => {
  assert.deepEqual(sanitizeDeviceChoices({ look: 'leger', earlyAccess: true }), { look: 'leger', earlyAccess: true })
  assert.equal(sanitizeDeviceChoices({ look: 'neon' }), undefined)
  assert.deepEqual(sanitizeBackup({ entries: [], device: { look: 'meteo' } })?.device, { look: 'meteo' })
  // A backup from before 0.20 has none: nothing changes on the device.
  assert.equal(sanitizeBackup({ entries: [] })?.device, undefined)
})

test('the date the file was made is read, a date far in the future is not', () => {
  const now = Date.parse('2026-11-30T12:00:00Z')
  assert.equal(sanitizeBackup({ entries: [], exportedAt: '2026-11-29T21:30:00.000Z' }, now)?.exportedAt, Date.parse('2026-11-29T21:30:00.000Z'))
  assert.equal(sanitizeBackup({ entries: [], exportedAt: '2031-01-01T00:00:00Z' }, now)?.exportedAt, undefined)
  assert.equal(sanitizeBackup({ entries: [], exportedAt: 'hier' }, now)?.exportedAt, undefined)
})

test('the pharmacist and psychologist switches come back from a backup, and only as true or false', () => {
  const s = sanitizeSettings({ pharmacyScreen: true, psyScreen: 'yes' })
  assert.equal(s?.pharmacyScreen, true)
  assert.notEqual(s?.psyScreen, true)
})
