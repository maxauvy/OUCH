import { useMemo } from 'react'
import { useAllEntries } from './useEntries'
import { useSettings } from './useSettings'
import { todayISO } from '../lib/dates'
import { useEarlyAccess } from '../lib/earlyAccess'
import { flaresApply } from '../lib/flares'
import { reviewYear, yearReview, type YearReview } from '../lib/yearReview'

/** The year to tell now, when the journal holds enough of it: in December and January, or any time with early access (to look at it ahead). */
export function useYear(): YearReview | null {
  const entries = useAllEntries()
  const settings = useSettings()
  const earlyAccess = useEarlyAccess()
  const today = todayISO()
  const year = reviewYear(today) ?? (earlyAccess ? Number(today.slice(0, 4)) : null)
  return useMemo(
    () =>
      year === null || !entries
        ? null
        : yearReview({ entries, year, today, flaresApply: flaresApply(settings.illnesses), trials: settings.leadTrialHistory, note: settings.goodDayNote, appointments: settings.pastConsultations }),
    [entries, year, today, settings.illnesses, settings.leadTrialHistory, settings.goodDayNote, settings.pastConsultations]
  )
}
