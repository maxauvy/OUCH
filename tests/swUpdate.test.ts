// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activeHoldsThisVersion, prepareUpdate, waitForActivation } from '../src/lib/swUpdate.ts'

/** A service worker that goes through the given states, one every `step` ms. */
function worker(states: ServiceWorkerState[], step = 5) {
  const target = new EventTarget() as EventTarget & { state: ServiceWorkerState }
  target.state = 'installing'
  states.forEach((s, i) =>
    setTimeout(() => {
      target.state = s
      target.dispatchEvent(new Event('statechange'))
    }, step * (i + 1)),
  )
  return target as unknown as ServiceWorker
}

function registration(incoming: ServiceWorker | null) {
  return { update: async () => undefined as never, installing: incoming, waiting: null }
}

test('waits for the new version to be active, however long it takes under the cap', async () => {
  assert.equal(await waitForActivation(worker(['installed', 'activating', 'activated'], 20), 1000), true)
})

test('a slow install past the cap is not ready: no reload onto the old version', async () => {
  assert.equal(await waitForActivation(worker(['installed', 'activating', 'activated'], 50), 60), false)
})

test('a failed install is not ready', async () => {
  assert.equal(await waitForActivation(worker(['redundant']), 1000), false)
})

test('the tap reloads once the new worker is active', async () => {
  const outcome = await prepareUpdate(registration(worker(['installed', 'activated'])), async () => true, 1000)
  assert.equal(outcome, 'reload')
})

test('the tap says « not ready » when the new worker does not take over in time', async () => {
  const outcome = await prepareUpdate(registration(worker(['installed'])), async () => false, 30)
  assert.equal(outcome, 'notReady')
})

test('nothing installing and the worker still holds this version: not ready, no pointless reload', async () => {
  assert.equal(await prepareUpdate(registration(null), async () => true), 'notReady')
})

test('nothing installing but a newer version already took over: reload', async () => {
  assert.equal(await prepareUpdate(registration(null), async () => false), 'reload')
})

test('no service worker at all: reload as before', async () => {
  assert.equal(await prepareUpdate(undefined, async () => true), 'reload')
})

test('this version is still held when the precache has its main script', async () => {
  const script = 'https://example.test/OUCH/assets/index-abc.js'
  const caches = (urls: string[]) => ({
    keys: async () => ['workbox-precache-v2-https://example.test/OUCH/', 'other'],
    open: async () => ({ match: async (url: string) => (urls.includes(url) ? new Response('') : undefined) }) as unknown as Cache,
  })
  assert.equal(await activeHoldsThisVersion(script, caches([script])), true)
  assert.equal(await activeHoldsThisVersion(script, caches(['https://example.test/OUCH/assets/index-new.js'])), false)
  assert.equal(await activeHoldsThisVersion(null, caches([script])), false)
  assert.equal(await activeHoldsThisVersion(script, undefined), false)
})
