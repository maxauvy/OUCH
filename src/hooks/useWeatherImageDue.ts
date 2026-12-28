import { useSyncExternalStore } from 'react'
import { onWeatherImageDue, weatherImageDue } from '../lib/weatherShareRuntime'

/** Whether the day's image for a relative has yet to go: waiting for a quiet moment, being made or being sent. */
export function useWeatherImageDue(): boolean {
  return useSyncExternalStore(onWeatherImageDue, weatherImageDue)
}
