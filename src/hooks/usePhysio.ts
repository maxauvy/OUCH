import type { Settings } from '../db/types'
import { physioActive } from '../lib/physio'

/** « Suivi kiné » is on: switched on in the settings. */
export function usePhysio(settings: Pick<Settings, 'physioTracking'> | undefined): boolean {
  return physioActive(settings)
}
