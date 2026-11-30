// The welcome screen's trip to Dropbox to read the copies: how it ended, kept for the moment the app starts again on its return.

export type RestoreReturn = 'linked' | 'denied' | 'failed'
const KEY = 'ouch:restore-return'

export function setRestoreReturn(value: RestoreReturn): void {
  try {
    sessionStorage.setItem(KEY, value)
  } catch {
    // The welcome screen opens as usual; the person can choose Dropbox again.
  }
}

/** Read without removing (a render can happen twice); `clearRestoreReturn` once the welcome screen has used it. */
export function peekRestoreReturn(): RestoreReturn | null {
  try {
    const v = sessionStorage.getItem(KEY)
    return v === 'linked' || v === 'denied' || v === 'failed' ? v : null
  } catch {
    return null
  }
}

export function clearRestoreReturn(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}
