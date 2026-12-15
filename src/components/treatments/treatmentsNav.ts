import { createContext, useContext } from 'react'
import type { Carer } from '../../lib/carers'

/**
 * The two homes of the treatments, each a tap from the other: the list and the prescription (Consultations › Mes traitements),
 * and what they did (Journal › « Ce que tes traitements ont donné »). Absent where the page cannot go there.
 */
export interface TreatmentsNav {
  openList: () => void
  openEffects: () => void
  /** The doctor's report (Consultations › report), asked from « Mon tableau de bord » once lines are kept for it. */
  openReport: () => void
  /** A carer's own page in Consultations, from « Montrer à… » on the journal's board. */
  openCarer: (carer: Exclude<Carer, 'doctor'>) => void
}
export const TreatmentsNavContext = createContext<TreatmentsNav | undefined>(undefined)
export const useTreatmentsNav = () => useContext(TreatmentsNavContext)
