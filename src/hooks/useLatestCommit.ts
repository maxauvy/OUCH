import { useEffect, useState } from 'react'
import { grantReloadPass } from '../lib/appLock'
import { markUpdated } from '../lib/justUpdated'
import { buildId } from '../lib/buildId'
import { activeHoldsThisVersion, ownScriptUrl, prepareUpdate, type UpdateOutcome } from '../lib/swUpdate'

/** Build currently deployed (see `buildId`), read from version.json, or
 * null while unknown (dev server, offline, file missing). Checked at launch
 * and each time the page comes back to the foreground, which is when an
 * installed PWA is most likely to be a release behind. */
export function useLatestCommit(): string | null {
  const [latest, setLatest] = useState<string | null>(null)

  useEffect(() => {
    if (!import.meta.env.PROD) return
    let cancelled = false

    async function check() {
      try {
        // no-store: skip the HTTP cache, which GitHub Pages lets keep files for minutes.
        const res = await fetch(`${import.meta.env.BASE_URL}version.json`, { cache: 'no-store' })
        if (!res.ok) return
        const data: unknown = await res.json()
        const { commit, tagged } = data as { commit?: unknown; tagged?: unknown }
        if (!cancelled && typeof commit === 'string') setLatest(buildId(commit, tagged === true))
      } catch {
        // Offline or blocked: say nothing rather than a false alarm.
      }
    }

    function onVisibility() {
      if (document.visibilityState === 'visible') void check()
    }

    void check()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return latest
}

/** Reload onto the newest release, once the service worker that brings it has taken over (lib/swUpdate.ts). Says 'notReady',
 * without reloading, when the new version is not there yet: the reload would only bring the same page back. */
export async function reloadToLatest(): Promise<UpdateOutcome> {
  const reg = await navigator.serviceWorker?.getRegistration()
  const outcome = await prepareUpdate(reg, () => activeHoldsThisVersion(ownScriptUrl(), typeof caches === 'undefined' ? undefined : caches))
  if (outcome === 'notReady') return outcome
  // The code lock would ask again after this reload; the app started it itself, from an unlocked state.
  grantReloadPass()
  // The page that comes back says the update is done.
  markUpdated()
  window.location.reload()
  return outcome
}
