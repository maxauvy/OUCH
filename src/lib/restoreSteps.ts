// What is left to do on this phone after a journal is restored from the welcome screen. A backup brings back the journal and the
// settings; what only this device can do comes after: setting the code again (it is never in a backup), allowing the notifications
// for the reminder, linking the place copies go again, and allowing the image for relatives. Pure, so it can be tested with plain Node.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { DeviceChoices } from './backupSanitize.ts'

export type RestoreStep =
  | { kind: 'lock' }
  | { kind: 'notifications'; time?: string }
  /** Copies went to this place: link it again (Dropbox here, WebDAV from the settings). */
  | { kind: 'backup'; provider: 'dropbox' | 'webdav' }
  /** The image for relatives came back with its link: Dropbox has to allow it again, then the same image is updated. */
  | { kind: 'image' }

export interface RestoreSituation {
  device?: DeviceChoices
  /** Settings after the restore. */
  settings: { reminderEnabled?: boolean; reminderTime?: string; autoBackup?: { provider: string }; weatherShare?: object }
  /** Notification.permission, or 'unsupported'. A refused one is not asked again here: the phone's settings decide. */
  notifications: 'default' | 'granted' | 'denied' | 'unsupported'
  /** A code is set on this device already. */
  lockSet: boolean
}

/** The steps, those done here first and the ones that leave the app (to Dropbox) last. */
export function restoreSteps(s: RestoreSituation): RestoreStep[] {
  const steps: RestoreStep[] = []
  if (s.device?.lock && !s.lockSet) steps.push({ kind: 'lock' })
  if (s.settings.reminderEnabled && s.notifications === 'default') steps.push({ kind: 'notifications', time: s.settings.reminderTime })
  const backup = s.device?.autoBackup && !s.settings.autoBackup ? s.device.autoBackup : undefined
  if (backup === 'webdav') steps.push({ kind: 'backup', provider: 'webdav' })
  // Linking Dropbox for the copies also asks for the image's permission: one trip, not two.
  if (backup === 'dropbox') steps.push({ kind: 'backup', provider: 'dropbox' })
  else if (s.settings.weatherShare) steps.push({ kind: 'image' })
  return steps
}
