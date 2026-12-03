import Dexie from 'dexie'
import { db } from '../db'
import { todayISO } from './dates'
import { DEMO_DAY_KEY, DEMO_DB_NAME, DEMO_KEY, DEMO_TOUR_KEY, IS_DEMO, type DemoLanguage } from './demoMode'

/** Starts the demo in `language`, with the guided tour, by reloading into its sandbox. */
export function startDemo(language: DemoLanguage): void {
  try {
    localStorage.setItem(DEMO_KEY, language)
    localStorage.setItem(DEMO_TOUR_KEY, 'pending')
  } catch {
    return
  }
  location.reload()
}

/** Leaves the demo: the sandbox and its flags go, and the app reloads on the
 * person's own journal, which was never touched. No confirmation: nothing in
 * the sandbox is worth keeping. */
export async function exitDemo(): Promise<void> {
  db.close()
  try {
    await Dexie.delete(DEMO_DB_NAME)
  } finally {
    try {
      localStorage.removeItem(DEMO_KEY)
      localStorage.removeItem(DEMO_TOUR_KEY)
      localStorage.removeItem(DEMO_DAY_KEY)
    } catch {
      // The sandbox is gone; a stale flag would only recreate it.
    }
    location.reload()
  }
}

export function tourPending(): boolean {
  try {
    return localStorage.getItem(DEMO_TOUR_KEY) === 'pending'
  } catch {
    return false
  }
}

export function finishTour(): void {
  try {
    localStorage.setItem(DEMO_TOUR_KEY, 'done')
  } catch {
    // The tour would show again at the next start: a courtesy lost, nothing more.
  }
}

/** Whether the sandbox was filled before `today`: its days would end yesterday, or earlier. */
export function demoIsStale(today = todayISO()): boolean {
  try {
    return localStorage.getItem(DEMO_DAY_KEY) !== today
  } catch {
    return false
  }
}

/** A demo left open past midnight, or reopened another day, starts again from a new day: the sandbox is emptied and filled
 * afresh (the tour is not shown again). What was typed in the demo goes with it; it was fictional. To run before the app
 * reads anything. */
export async function refreshDemoIfStale(): Promise<void> {
  if (!IS_DEMO || !demoIsStale()) return
  // Our own connection is the only one open: deleting does not wait, and the next read opens and fills a new sandbox.
  await db.delete({ disableAutoOpen: false })
}

/** The demo was left open and the day has changed: reload, which refills it (see refreshDemoIfStale). */
export function watchDemoDay(): void {
  if (!IS_DEMO) return
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && demoIsStale()) location.reload()
  })
}
