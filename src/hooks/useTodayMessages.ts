import { useEffect, useMemo } from 'react'
import { updateSettings } from '../db'
import { todayISO } from '../lib/dates'
import { IS_DEMO } from '../lib/demoMode'
import { useEarlyAccess } from '../lib/earlyAccess'
import { flareDaySet, flaresApply } from '../lib/flares'
import { goodDayHint } from '../lib/beforeGoodDays'
import { forecastReading, isFresh } from '../lib/forecast'
import { activityIllnesses } from '../lib/activityEvidence'
import { regularityReading } from '../lib/regularity'
import { fetchPressureForecast } from '../lib/weather'
import { flareUnderWay } from '../lib/hardDays'
import { shouldShowInvite } from '../lib/indicatorInvite'
import { triedKeys } from '../lib/leadTrial'
import { monthSummary } from '../lib/monthSummary'
import { ongoingMarked } from '../lib/markedFlares'
import { bigDayBefore } from '../lib/pacing'
import { missedYesterday } from '../lib/yesterdayEntry'
import { pacedMessages, recentReturn, todayMessages, type TodayMessages } from '../lib/todayMessages'
import { dueTool, reachedTools, toolsPace } from '../lib/toolsPace'
import { weeklyFinding } from '../lib/weeklySentence'
import { useFlares } from './useFlares'
import { useLeadList } from './useLeadList'
import { useAllEntries, useLoggedEntries } from './useEntries'
import { isRestDay } from '../lib/restDay'
import { reminderOfferDue } from '../lib/reminderOffer'
import { dueFirstSteps, newJournal } from '../lib/firstSteps'
import { firstWeek } from '../lib/firstWeek'
import { useMedications } from './useMedications'
import { useSettings } from './useSettings'

/** What waits on the day's page (the line under the title and the sheet it opens), or null until the diary is read. */
export function useTodayMessages(): TodayMessages | null {
  const logged = useLoggedEntries()
  const allEntries = useAllEntries()
  const leadList = useLeadList()
  const settings = useSettings()
  const earlyAccess = useEarlyAccess()
  const flares = useFlares()
  const medications = useMedications()
  const today = todayISO()

  // The forecast for the day, asked once and kept on the device. Only when the person said yes and a position is set.
  const lat = settings.autoWeatherLat
  const lon = settings.autoWeatherLon
  const hasPlace = lat !== undefined && lon !== undefined
  const forecastOn = !!settings.forecastEnabled && settings.enabledFactors.includes('weather') && (hasPlace || IS_DEMO)
  const fresh = isFresh(settings.forecastCache, today)
  useEffect(() => {
    if (!forecastOn || IS_DEMO || fresh || lat === undefined || lon === undefined) return
    let live = true
    fetchPressureForecast(lat, lon)
      .then(async (days) => {
        if (live && days.length) await updateSettings({ forecastCache: { fetchedOn: today, days } })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [forecastOn, fresh, lat, lon, today])

  return useMemo(() => {
    if (!logged || !leadList) return null
    // A stretch the person marked counts like a detected one: nothing is brought.
    // A quiet day the person chose is quiet like a flare: nothing is brought.
    const flare = (flaresApply(settings.illnesses) && flareUnderWay(logged, today)) || !!ongoingMarked(settings.markedFlares, today) || (!!allEntries && isRestDay(allEntries, today))
    // The first day noted: the entries come newest first, but the order is not relied on.
    const firstDay = logged.reduce<string | undefined>((first, e) => (!first || e.date < first ? e.date : first), undefined)
    const trialsOn = settings.suggestionsEnabled && settings.enabledFactors.includes('positiveActions')
    // A journal begun « Doucement »: the soft words and the first steps only, one at a time.
    const messages = todayMessages({
      today,
      quiet: flare,
      later: settings.leadsSeen?.later,
      allow: { leads: settings.suggestionsEnabled, weekly: settings.suggestionsEnabled, trials: trialsOn, calm: settings.suggestionsEnabled, month: settings.suggestionsEnabled, rest: settings.suggestionsEnabled && settings.enabledFactors.includes('activity'), weather: settings.suggestionsEnabled && forecastOn, regularity: settings.suggestionsEnabled, activity: settings.suggestionsEnabled, goodDay: settings.suggestionsEnabled },
      leads: leadList.shown,
      leadChoices: settings.leadChoices,
      tried: triedKeys(settings.leadTrial, settings.leadTrialHistory),
      weekly: weeklyFinding(logged, today, flare),
      invite: !IS_DEMO && shouldShowInvite(settings, { earlyAccess, today, quiet: flare, gentle: toolsPace(settings) === 'gradual' ? { loggedDays: logged.length } : undefined }),
      calm: recentReturn(flares?.episodes ?? [], today),
      month: monthSummary({ today, entries: logged, history: settings.leadTrialHistory ?? [], episodes: flares?.episodes ?? [] }),
      rest: bigDayBefore(logged, today),
      weather: forecastOn ? forecastReading(logged, settings.forecastCache, today) : null,
      activity: activityIllnesses(settings.illnesses),
      regularity: medications ? regularityReading(logged, medications, today) : null,
      yesterday: settings.suggestionsEnabled ? missedYesterday(logged, today) : null,
      reminder: !IS_DEMO && reminderOfferDue({ loggedDays: logged.length, reminderEnabled: settings.reminderEnabled, agendaReminder: !!settings.agendaReminder }),
      newJournal: !IS_DEMO && newJournal(firstDay, today),
      firstSteps: IS_DEMO ? [] : dueFirstSteps({ loggedDays: logged.length, firstDay, today }),
      firstWeek: IS_DEMO ? null : firstWeek(logged, today),
      goodDay: goodDayHint(logged, flareDaySet(flares?.detectable ? flares.episodes : []), today),
      trial: settings.leadTrial,
      tool: IS_DEMO ? null : dueTool({ pace: toolsPace(settings), loggedDays: logged.length, today, later: settings.leadsSeen?.later }),
    })
    return pacedMessages(messages, toolsPace(settings), reachedTools(settings.leadsSeen?.later))
  }, [logged, allEntries, leadList, settings, earlyAccess, today, flares, forecastOn, medications])
}
