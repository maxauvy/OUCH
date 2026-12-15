// « Montrer à… »: the carers who have a page of their own, made for them, in Consultations. One rule for both places that list them
// (Consultations and the journal's board), so a carer shown in one is shown in the other.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

import type { Settings } from '../db/types.ts'
import { physioActive } from './physio.ts'

export type Carer = 'doctor' | 'physio' | 'psy' | 'pharmacy'

/** The doctor always (the report); the physio once « Suivi kiné » is on; the psychologist and the pharmacist with their screen on
 * (early access), the pharmacist only when the medications are noted. */
export function carerPages(settings: Pick<Settings, 'physioTracking' | 'psyScreen' | 'pharmacyScreen' | 'enabledFactors'>, earlyAccess: boolean): Carer[] {
  return [
    'doctor',
    ...(physioActive(settings) ? (['physio'] as const) : []),
    ...(earlyAccess && settings.psyScreen ? (['psy'] as const) : []),
    ...(earlyAccess && settings.pharmacyScreen && settings.enabledFactors.includes('medications') ? (['pharmacy'] as const) : []),
  ]
}
