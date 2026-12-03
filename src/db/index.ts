import Dexie, { type EntityTable } from 'dexie'
import type { BodyZone, DailyEntry, LegacyDailyEntry, LegacySettings, Medication, Settings } from './types'
import { DEFAULT_SETTINGS } from './types'
import { createLegacyConverter } from '../lib/medications'
import { todayISO } from '../lib/dates'
import { buildDemoHistory } from '../lib/demoData'
import { isEarlyAccess } from '../lib/earlyAccess'
import { DEMO_DAY_KEY, DEMO_DB_NAME, DEMO_LANGUAGE, type DemoLanguage } from '../lib/demoMode'
import { upgradeLegacySettings } from './settingsUpgrade'
import { currentActionKey, currentGestures, currentLabel, currentLabels } from '../lib/renamedSuggestions'
import { cleanDecisions } from '../lib/decisions'

export { upgradeLegacySettings }

// v1 stored body zones as their French display label directly (e.g. 'Tête').
// v2 introduced stable slugs (e.g. 'head') so labels can be translated —
// this remaps any entries saved under v1.
const V1_BODY_ZONE_TO_SLUG: Record<string, BodyZone> = {
  Tête: 'head',
  Cou: 'neck',
  Épaules: 'shoulders',
  Bras: 'arms',
  Mains: 'hands',
  'Dos haut': 'upperBack',
  'Dos bas': 'lowerBack',
  Poitrine: 'chest',
  Ventre: 'stomach',
  Hanches: 'hips',
  Jambes: 'legs',
  Pieds: 'feet',
  Généralisée: 'generalized',
}

class OuchDB extends Dexie {
  entries!: EntityTable<DailyEntry, 'id'>
  settings!: EntityTable<Settings, 'id'>
  medications!: EntityTable<Medication, 'id'>
  constructor(name = 'ouch', demoLanguage: DemoLanguage | null = null) {
    super(name)
    // The demo sandbox is filled when it is first created: ninety fictional
    // days counted back from today, in the demo's language.
    if (demoLanguage) {
      this.on('populate', (tx) => {
        const day = todayISO()
        const history = buildDemoHistory({ endDate: day, language: demoLanguage, autoWeather: false, physio: isEarlyAccess() })
        try {
          localStorage.setItem(DEMO_DAY_KEY, day)
        } catch {
          // Without the stamp the sandbox is refilled at the next launch: fresh dates, nothing worse.
        }
        tx.table('entries').bulkAdd(history.entries)
        tx.table('medications').bulkAdd(history.medications)
        tx.table('settings').add({ ...DEFAULT_SETTINGS, ...history.settings, id: 1 })
      })
    }
    this.version(1).stores({
      entries: '++id, &date, painLevel, createdAt',
      settings: 'id',
    })
    this.version(2)
      .stores({
        entries: '++id, &date, painLevel, createdAt',
        settings: 'id',
      })
      .upgrade(async (tx) => {
        await tx
          .table<DailyEntry>('entries')
          .toCollection()
          .modify((entry) => {
            if (Array.isArray(entry.painLocations)) {
              entry.painLocations = entry.painLocations.map(
                (z) => V1_BODY_ZONE_TO_SLUG[z as string] ?? z
              )
            }
          })
      })
    // v3 replaced free-text medication names with a medication registry and
    // per-day intakes. Each distinct name becomes an 'unspecified'
    // medication the person can describe later; nothing is guessed.
    this.version(3)
      .stores({
        entries: '++id, &date, painLevel, createdAt',
        settings: 'id',
        medications: 'id, name',
      })
      .upgrade(async (tx) => {
        const entries = tx.table<LegacyDailyEntry>('entries')
        const all = await entries.orderBy('date').toArray()
        const { intakesFor, created } = createLegacyConverter([])
        const intakesById = new Map(all.map((e) => [e.id, intakesFor(e.medications, e.date)]))
        await tx.table<Medication>('medications').bulkAdd(created)
        await entries.toCollection().modify((entry) => {
          const intakes = intakesById.get(entry.id)
          if (intakes?.length) entry.intakes = intakes
          delete entry.medications
        })
      })
    // v4 to v8 only changed the settings, all by the same idempotent upgrade
    // (see `upgradeLegacySettings`): v4 turned the single illness into a
    // list, v5 dropped the 'cycle' factor, v6 removed the classic design, v7
    // made the Kids tab optional (kept for whoever already had it), v8 folded
    // the four suggestion switches into one. Declared once: a journal from
    // any of them runs it on the way to v8.
    this.version(8)
      .stores({
        entries: '++id, &date, painLevel, createdAt',
        settings: 'id',
        medications: 'id, name',
      })
      .upgrade(async (tx) => {
        await tx.table<LegacySettings>('settings').toCollection().modify(upgradeLegacySettings)
      })
    // v9 put "Bain chaud" under its new wording "Bain / douche chaude" (see
    // `renamedSuggestions`), in the days' actions and in the kept gestures.
    this.version(9)
      .stores({
        entries: '++id, &date, painLevel, createdAt',
        settings: 'id',
        medications: 'id, name',
      })
      .upgrade(async (tx) => {
        await tx
          .table<DailyEntry>('entries')
          .toCollection()
          .modify((entry) => {
            if (Array.isArray(entry.positiveActions)) entry.positiveActions = currentLabels(entry.positiveActions)
          })
        await tx
          .table<Settings>('settings')
          .toCollection()
          .modify((s) => {
            if (Array.isArray(s.reliefGestures)) s.reliefGestures = currentGestures(s.reliefGestures)
          })
      })
    // v10 put « Kiné / soins » under its new wording « Séance de kiné » (« Suivi kiné » gives the exercises their own action): in the days'
    // actions and the kept gestures as in v9, and also in the decisions, the answers to the leads and the trials, which name an action.
    this.version(10)
      .stores({
        entries: '++id, &date, painLevel, createdAt',
        settings: 'id',
        medications: 'id, name',
      })
      .upgrade(async (tx) => {
        await tx
          .table<DailyEntry>('entries')
          .toCollection()
          .modify((entry) => {
            if (Array.isArray(entry.positiveActions)) entry.positiveActions = currentLabels(entry.positiveActions)
          })
        await tx
          .table<Settings>('settings')
          .toCollection()
          .modify((s) => {
            if (Array.isArray(s.reliefGestures)) s.reliefGestures = currentGestures(s.reliefGestures)
            if (Array.isArray(s.pastConsultations)) s.pastConsultations = s.pastConsultations.map((p) => {
              const decisions = cleanDecisions(p.decisions)
              const { decisions: _old, ...rest } = p
              return decisions ? { ...rest, decisions } : rest
            })
            if (s.leadChoices) s.leadChoices = Object.fromEntries(Object.entries(s.leadChoices).map(([k, v]) => [currentActionKey(k), v]))
            const trial = <T extends { key: string; action: string }>(t: T): T => ({ ...t, key: currentActionKey(t.key), action: currentLabel(t.action) })
            if (s.leadTrial) s.leadTrial = trial(s.leadTrial)
            if (Array.isArray(s.leadTrialHistory)) s.leadTrialHistory = s.leadTrialHistory.map(trial)
          })
      })
  }
}

/** The person's journal, or the demo sandbox when this page load is the demo. */
export const db = new OuchDB(DEMO_LANGUAGE ? DEMO_DB_NAME : 'ouch', DEMO_LANGUAGE)

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get(1)
  if (s) return s
  await db.settings.put(DEFAULT_SETTINGS)
  return DEFAULT_SETTINGS
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings()
  const next = { ...current, ...patch, id: 1 as const }
  await db.settings.put(next)
  return next
}
