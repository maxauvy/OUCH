import { useEffect, useSyncExternalStore } from 'react'
import type { Translations } from './types'
import type { Language } from './language'

// Each dictionary is some 4 000 lines; a person reads one. Only the one in use
// is fetched at start (main.tsx waits for it before the first paint), the
// other when it is asked for: a switch of language, a report or a sheet made
// in the other one, the MDPH texts (always French). The service worker
// precaches both, so a switch works offline too.
const LOADERS: Record<Language, () => Promise<{ default: Translations }>> = {
  fr: () => import('./locales/fr'),
  en: () => import('./locales/en'),
}

const loaded: Partial<Record<Language, Translations>> = {}
const pending = new Map<Language, Promise<Translations>>()
const listeners = new Set<() => void>()
let first: Language | undefined

/** Fetches a language's dictionary once; every caller after the first gets the same promise. */
export function loadLanguage(language: Language): Promise<Translations> {
  const have = loaded[language]
  if (have) return Promise.resolve(have)
  let ask = pending.get(language)
  if (!ask) {
    ask = LOADERS[language]().then(
      (module) => {
        loaded[language] = module.default
        first ??= language
        pending.delete(language)
        for (const listener of [...listeners]) listener()
        return module.default
      },
      (error: unknown) => {
        // Asked again next time: a network blip should not stick.
        pending.delete(language)
        throw error
      },
    )
    pending.set(language, ask)
  }
  return ask
}

/** The language loaded first, the one main.tsx picked for the first paint; undefined before. */
export function firstLoadedLanguage(): Language | undefined {
  return first
}

/** A language's dictionary if it is loaded already. */
export function loadedDictionary(language: Language): Translations | undefined {
  return loaded[language]
}

/** The dictionary of a language, or of the one that is loaded while it is not: never a blank, at worst a moment in the other language. */
export function dictionaryOrFallback(language: Language): Translations {
  const dict = loaded[language] ?? loaded.fr ?? loaded.en
  if (!dict) throw new Error('No dictionary loaded yet: main.tsx loads one before the first render.')
  return dict
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** A language's dictionary, fetched if need be: undefined until it is there, then the component draws again. */
export function useDictionary(language: Language): Translations | undefined {
  const dict = useSyncExternalStore(subscribe, () => loaded[language])
  useEffect(() => {
    if (!dict) loadLanguage(language).catch(() => {})
  }, [dict, language])
  return dict
}
