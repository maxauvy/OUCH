// Run with `npm test` (plain Node, no test framework: Node strips the types).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { restoreSteps } from '../src/lib/restoreSteps.ts'
import { sanitizeDeviceChoices } from '../src/lib/backupSanitize.ts'

const base = { settings: {}, notifications: 'granted' as const, lockSet: false }

test('nothing was set up on the old phone: nothing left to do', () => {
  assert.deepEqual(restoreSteps(base), [])
  assert.deepEqual(restoreSteps({ ...base, device: { look: 'leger' } }), [])
})

test('the code, the notifications, then what leaves the app last', () => {
  const steps = restoreSteps({
    device: { lock: true, autoBackup: 'dropbox' },
    settings: { reminderEnabled: true, reminderTime: '21:30', weatherShare: { key: 'k' } },
    notifications: 'default',
    lockSet: false,
  })
  // Linking Dropbox again for the copies also allows the image: one step, not two.
  assert.deepEqual(steps, [{ kind: 'lock' }, { kind: 'notifications', time: '21:30' }, { kind: 'backup', provider: 'dropbox' }])
})

test('what is already done here is not asked again', () => {
  const s = restoreSteps({
    device: { lock: true, autoBackup: 'dropbox' },
    settings: { reminderEnabled: true, autoBackup: { provider: 'dropbox' }, weatherShare: { key: 'k' } },
    notifications: 'granted',
    lockSet: true,
  })
  // Taken back from Dropbox: the copies go on already; only the image's permission is left.
  assert.deepEqual(s, [{ kind: 'image' }])
})

test('refused or missing notifications are not asked here', () => {
  for (const notifications of ['denied', 'unsupported'] as const) assert.deepEqual(restoreSteps({ ...base, settings: { reminderEnabled: true }, notifications }), [])
})

test('a server (WebDAV) is linked again from the settings', () => {
  assert.deepEqual(restoreSteps({ ...base, device: { autoBackup: 'webdav' }, settings: { weatherShare: { key: 'k' } } }), [{ kind: 'backup', provider: 'webdav' }, { kind: 'image' }])
})

test('the backup says only whether there were copies and a code, nothing more', () => {
  assert.deepEqual(sanitizeDeviceChoices({ autoBackup: 'dropbox', lock: true, code: '1234' }), { autoBackup: 'dropbox', lock: true })
  assert.deepEqual(sanitizeDeviceChoices({ autoBackup: 'drive', lock: 'yes' }), undefined)
})
