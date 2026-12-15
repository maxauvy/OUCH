// The suggestions of "what helped", in both languages, in the same order. A
// suggestion is stored as the text that was picked, so the care sheet and the
// MDPH file need both lists to read a journal kept in the other language:
// they sit here, apart from the dictionaries, which load one at a time.
//
// Imports carry a `.ts` extension so this file can be read by plain Node (tests).

import type { Language } from './language.ts'

export const POSITIVE_ACTIONS: Record<Language, string[]> = {
  fr: [
    'Repos / sieste',
    'Chaleur',
    'Froid',
    'Étirements doux',
    'Marche courte',
    'Méditation / respiration',
    'Bain / douche chaude',
    'Séance de kiné',
    'Moment social agréable',
    'Activité plaisir',
  ],
  en: [
    'Rest / nap',
    'Heat',
    'Cold',
    'Gentle stretching',
    'Short walk',
    'Meditation / breathing',
    'Warm bath / shower',
    'Physio session',
    'Pleasant social time',
    'Enjoyable activity',
  ],
}
