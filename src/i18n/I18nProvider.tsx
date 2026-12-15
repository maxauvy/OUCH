import { useState, type PropsWithChildren } from 'react'
import type { Language } from './language'
import { I18nContext } from './context'
import { loadedDictionary, useDictionary } from './dictionaries'

// Kept alone in its file so Vite's fast refresh can hot-reload it (a .tsx
// file mixing components with hooks and helpers falls back to a full reload).
//
// The language asked for is passed down once its dictionary is loaded; until
// then the screens stay in the one they were drawn in, so a switch never shows
// a blank or a mix of both.
export function I18nProvider({ language, children }: PropsWithChildren<{ language: Language }>) {
  const ready = !!useDictionary(language)
  const [shown, setShown] = useState<Language>(() => (loadedDictionary(language) || !loadedDictionary(other(language)) ? language : other(language)))
  if (ready && shown !== language) setShown(language)
  return <I18nContext.Provider value={ready ? language : shown}>{children}</I18nContext.Provider>
}

function other(language: Language): Language {
  return language === 'fr' ? 'en' : 'fr'
}
