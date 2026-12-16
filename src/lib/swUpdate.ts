// "Reload" in the footer must bring the new version, not the old one again. The new version comes with a new service worker, which
// first downloads the files that changed (the main script and the texts change with almost every release), then takes over. A
// reload before it has taken over is answered by the old worker, with the old app. So the tap waits until the new worker is active,
// and does not reload at all when there is nothing new to take over: it says the new version is not ready yet instead.

/** How long the tap waits for the new version to install on a slow network before saying it is not ready yet. */
export const ACTIVATION_WAIT_MS = 30_000

type Worker = Pick<ServiceWorker, 'state' | 'addEventListener' | 'removeEventListener'>

/** True once `worker` is active (it then answers the reload), false if its install failed or it is still not active after `ms`. */
export function waitForActivation(worker: Worker, ms = ACTIVATION_WAIT_MS): Promise<boolean> {
  if (worker.state === 'activated') return Promise.resolve(true)
  if (worker.state === 'redundant') return Promise.resolve(false)
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer)
      worker.removeEventListener('statechange', onChange)
      resolve(ok)
    }
    const onChange = () => {
      if (worker.state === 'activated') done(true)
      else if (worker.state === 'redundant') done(false)
    }
    const timer = setTimeout(() => done(false), ms)
    worker.addEventListener('statechange', onChange)
  })
}

type Caches = Pick<CacheStorage, 'keys' | 'open'>

/** Whether the worker that answers now still holds this page's own main script: then it is this page's version, and a reload would
 * bring the same app back. A newer worker that has taken over has thrown the old script away (Workbox clears what its list no longer
 * names; the main script changes with every build, since it carries the build's commit). When it cannot tell (no cache, no script found), it says false, and the reload goes ahead as before. */
export async function activeHoldsThisVersion(scriptUrl: string | null, cacheStorage: Caches | undefined): Promise<boolean> {
  if (!scriptUrl || !cacheStorage) return false
  try {
    const names = (await cacheStorage.keys()).filter((n) => n.includes('precache'))
    for (const name of names) {
      if (await (await cacheStorage.open(name)).match(scriptUrl, { ignoreSearch: true })) return true
    }
  } catch {
    // Cache unreadable: say nothing, reload as before.
  }
  return false
}

/** This page's own main script, the one a new version replaces. */
export function ownScriptUrl(doc: Pick<Document, 'querySelector'> | undefined = typeof document === 'undefined' ? undefined : document): string | null {
  const script = doc?.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')
  return script?.src ?? null
}

export type UpdateOutcome = 'reload' | 'notReady'

/** What the tap does: reload once the new worker is active (or when there is no worker at all), else say it is not ready yet. */
export async function prepareUpdate(
  reg: Pick<ServiceWorkerRegistration, 'update' | 'installing' | 'waiting'> | undefined,
  holdsThisVersion: () => Promise<boolean>,
  ms = ACTIVATION_WAIT_MS,
): Promise<UpdateOutcome> {
  if (!reg) return 'reload'
  await reg.update().catch(() => {})
  const incoming = reg.installing ?? reg.waiting
  if (incoming) return (await waitForActivation(incoming, ms)) ? 'reload' : 'notReady'
  // Nothing installing: either the new version already took over in the background (reload shows it), or the server does not give
  // the new worker yet (GitHub Pages can hand out the old one for a few minutes), and a reload would bring the same page back.
  return (await holdsThisVersion()) ? 'notReady' : 'reload'
}
