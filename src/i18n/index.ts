import { useContext } from 'react'
import { fr as dateFnsFr, enUS as dateFnsEnUS, type Locale as DateFnsLocale } from 'date-fns/locale'
import type { Translations } from './types'
import type { Language } from './language'
import { dictionaryOrFallback } from './dictionaries'
import { I18nContext } from './context'

export type { Language } from './language'
export { LANGUAGES, DEFAULT_LANGUAGE } from './language'
export { format, labelled, quoted } from './format'
export type { Translations } from './types'
export { I18nProvider } from './I18nProvider'
export { firstLoadedLanguage, loadLanguage, loadedDictionary, useDictionary } from './dictionaries'

const DATE_FNS_LOCALES: Record<Language, DateFnsLocale> = { fr: dateFnsFr, en: dateFnsEnUS }
const INTL_LOCALES: Record<Language, string> = { fr: 'fr-FR', en: 'en-US' }

export function useLanguage(): Language {
  return useContext(I18nContext)
}

export function useTranslation(): Translations {
  return getTranslations(useLanguage())
}

/** For the rare non-component call site (e.g. a browser Notification built
 * outside React) that needs a translation without a hook. The dictionary must
 * be loaded (see dictionaries.ts): a screen in another language than the app's
 * waits for it with `useDictionary` or `loadLanguage`; while it is not, this
 * gives the one that is. */
export function getTranslations(language: Language): Translations {
  return dictionaryOrFallback(language)
}

export function useLocale(): { language: Language; dateFnsLocale: DateFnsLocale; intlLocale: string } {
  const language = useLanguage()
  return { language, dateFnsLocale: DATE_FNS_LOCALES[language], intlLocale: INTL_LOCALES[language] }
}
