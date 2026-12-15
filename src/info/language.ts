// The language of the presentation page (/info/): the one the address asks for
// (`?lang=en`, printed in a flyer's QR code), else the first one of the browser
// that OUCH speaks, else French, as the app does at first opening.
//
// Imports carry a `.ts` extension so this file can be tested with plain Node.

export type InfoLanguage = 'fr' | 'en'

export function infoLanguage(search: string, browserLanguages: readonly string[]): InfoLanguage {
  const asked = new URLSearchParams(search).get('lang')
  if (asked === 'fr' || asked === 'en') return asked
  for (const tag of browserLanguages) {
    const base = tag.toLowerCase().split('-')[0]
    if (base === 'fr' || base === 'en') return base
  }
  return 'fr'
}
