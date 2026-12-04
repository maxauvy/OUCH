// « Avec tes mots »: indicators the person adds, named as they would say it (acouphènes, nausées, fourmillements…). Chosen from the
// mockups of 2026-12-04, all three together: a sheet in Réglages to name it and pick its form (A, B), and a line at the foot of the
// day's measures to add one in place, by its name alone, as a 0–10 scale (C).
//
// Three forms: a 0–10 scale with the person's own words at both ends, present or not (no, a little, yes), or how many times (0, 1, 2,
// 3 or more). The form is fixed once added: changing it would change what the days already noted mean. Up to three at a time.
// Retiring one takes it out of the form; it stays listed (retired) so its days still read in the Journal and the report.
//
// Pure, so plain Node can test it. Imports carry a `.ts` extension for that reason.

import { OWN_FORMS, type DailyEntry, type OwnForm, type OwnIndicator } from '../db/types.ts'
import { isISODate } from './dates.ts'

/** At most this many in the day's form at once. */
export const OWN_MAX = 3
/** Retired ones kept with their days, at most (the oldest go first). */
export const OWN_KEPT_MAX = 20
export const OWN_NAME_MAX = 40
export const OWN_END_MAX = 24

/** The highest value of each form: 10 for a scale, 2 for a presence (yes), 3 for a count (3 or more). */
export const OWN_TOP: Record<OwnForm, number> = { scale: 10, presence: 2, count: 3 }

/** The ones in the day's form, in the order they were added. */
export function activeOwn(list: readonly OwnIndicator[] | undefined): OwnIndicator[] {
  return (list ?? []).filter((o) => !o.retired)
}

export function canAddOwn(list: readonly OwnIndicator[] | undefined): boolean {
  return activeOwn(list).length < OWN_MAX
}

/** A name as typed, tidied: spaces squeezed, trimmed, cut to `OWN_NAME_MAX`. */
export function cleanOwnName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, OWN_NAME_MAX)
}

function cleanEnd(end: string | undefined): string | undefined {
  const s = (end ?? '').replace(/\s+/g, ' ').trim().slice(0, OWN_END_MAX)
  return s || undefined
}

/** Whether a name is already used by one in the form (case and accents aside). */
export function ownNameTaken(list: readonly OwnIndicator[] | undefined, name: string, exceptId?: string): boolean {
  const key = (s: string) => cleanOwnName(s).toLocaleLowerCase('fr').normalize('NFD').replace(/\p{Diacritic}/gu, '')
  return activeOwn(list).some((o) => o.id !== exceptId && key(o.name) === key(name))
}

/** A fresh id, unused in the list (retired ones included). */
export function newOwnId(list: readonly OwnIndicator[] | undefined, seed = Date.now()): string {
  const used = new Set((list ?? []).map((o) => o.id))
  let n = seed
  while (used.has(`own-${n.toString(36)}`)) n++
  return `own-${n.toString(36)}`
}

/** The list with one more, or the same list when it cannot take it (full, no name, a name already there). */
export function addOwn(
  list: readonly OwnIndicator[] | undefined,
  input: { name: string; form: OwnForm; low?: string; high?: string },
  today: string,
  id = newOwnId(list),
): OwnIndicator[] {
  const current = [...(list ?? [])]
  const name = cleanOwnName(input.name)
  if (!name || !canAddOwn(current) || ownNameTaken(current, name)) return current
  const scale = input.form === 'scale'
  const added: OwnIndicator = { id, name, form: input.form, createdOn: today }
  const low = scale ? cleanEnd(input.low) : undefined
  const high = scale ? cleanEnd(input.high) : undefined
  if (low) added.low = low
  if (high) added.high = high
  return keepRetired([...current, added])
}

/** The name and the end words changed; the form stays. */
export function updateOwn(list: readonly OwnIndicator[] | undefined, id: string, patch: { name?: string; low?: string; high?: string }): OwnIndicator[] {
  return (list ?? []).map((o) => {
    if (o.id !== id) return o
    const name = patch.name === undefined ? o.name : cleanOwnName(patch.name)
    const next: OwnIndicator = { ...o, name: name && !ownNameTaken(list, name, id) ? name : o.name }
    if (o.form === 'scale') {
      if (patch.low !== undefined) next.low = cleanEnd(patch.low)
      if (patch.high !== undefined) next.high = cleanEnd(patch.high)
      if (!next.low) delete next.low
      if (!next.high) delete next.high
    }
    return next
  })
}

/** Out of the day's form; kept in the list so its days still read. */
export function retireOwn(list: readonly OwnIndicator[] | undefined, id: string): OwnIndicator[] {
  return keepRetired((list ?? []).map((o) => (o.id === id ? { ...o, retired: true as const } : o)))
}

function keepRetired(list: OwnIndicator[]): OwnIndicator[] {
  const retired = list.filter((o) => o.retired)
  if (retired.length <= OWN_KEPT_MAX) return list
  const drop = new Set(retired.slice(0, retired.length - OWN_KEPT_MAX).map((o) => o.id))
  return list.filter((o) => !drop.has(o.id))
}

/** The day's values with one set (or cleared with `undefined`); undefined when nothing is left. */
export function withOwnValue(own: DailyEntry['own'], id: string, value: number | undefined): DailyEntry['own'] {
  const next = { ...(own ?? {}) }
  if (value === undefined) delete next[id]
  else next[id] = value
  return Object.keys(next).length ? next : undefined
}

/** A value that fits the form: an integer from 0 to its top. */
export function ownValueFits(form: OwnForm, v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= OWN_TOP[form]
}

// --- Backups: what comes back is checked like everything else read from a file.

const ID = /^own-[0-9a-z]{1,16}$/

export function sanitizeOwnIndicators(raw: unknown): OwnIndicator[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: OwnIndicator[] = []
  const seen = new Set<string>()
  for (const r of raw.slice(0, OWN_KEPT_MAX + OWN_MAX)) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    if (typeof o.id !== 'string' || !ID.test(o.id) || seen.has(o.id)) continue
    if (typeof o.name !== 'string' || !cleanOwnName(o.name)) continue
    if (!(OWN_FORMS as readonly unknown[]).includes(o.form) || !isISODate(o.createdOn)) continue
    const form = o.form as OwnForm
    const item: OwnIndicator = { id: o.id, name: cleanOwnName(o.name), form, createdOn: o.createdOn }
    if (form === 'scale') {
      const low = typeof o.low === 'string' ? cleanEnd(o.low) : undefined
      const high = typeof o.high === 'string' ? cleanEnd(o.high) : undefined
      if (low) item.low = low
      if (high) item.high = high
    }
    if (o.retired === true) item.retired = true
    seen.add(o.id)
    out.push(item)
  }
  // More than three in the form (a file edited by hand): the later ones are retired, never lost.
  let active = 0
  for (const o of out) if (!o.retired && ++active > OWN_MAX) o.retired = true
  return out.length ? out : undefined
}

/** A day's values from a backup: the ids that look right and an integer from 0 to 10 (each form's own bound is applied where it is read). */
export function sanitizeOwnValues(raw: unknown): DailyEntry['own'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, OWN_KEPT_MAX + OWN_MAX)) {
    if (ID.test(k) && ownValueFits('scale', v)) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}
