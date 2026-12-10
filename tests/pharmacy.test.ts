// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyEntry, LoggedEntry, Medication } from '../src/db/types.ts'
import { shiftISO } from '../src/lib/dates.ts'
import { sanitizeBackup } from '../src/lib/backupSanitize.ts'
import { cleanPharmacyQuestions, MAX_PHARMACY_QUESTIONS, PHARMACY_DAYS, pharmacyView } from '../src/lib/pharmacy.ts'

const TODAY = '2026-12-10'
const day = (n: number) => shiftISO(TODAY, -n)
const entry = (n: number, pain: number, extra: Partial<DailyEntry> = {}): LoggedEntry => ({ date: day(n), painLevel: pain, createdAt: 0, updatedAt: 0, ...extra })
const med = (id: string, regimen: Medication['regimen'], periods: Medication['periods'] = [{ start: '2026-01-01' }]): Medication => ({ id, name: id, regimen, periods, createdAt: 0, updatedAt: 0 })

test('a scheduled treatment: taken, marked missed, or not noted (a day without an entry is never read as missed)', () => {
  const entries = [entry(0, 4, { intakes: [{ medicationId: 'dulox', doses: 1 }] }), entry(1, 5, { intakes: [{ medicationId: 'dulox', doses: 0 }] }), entry(3, 5, { intakes: [{ medicationId: 'dulox' }] })]
  const v = pharmacyView({ entries, medications: [med('dulox', 'scheduled')], today: TODAY })
  assert.equal(v.from, day(PHARMACY_DAYS - 1))
  const [t] = v.treatments
  assert.equal(t.boxes.length, PHARMACY_DAYS)
  assert.equal(t.boxes.at(-1)?.state, 'taken')
  assert.equal(t.boxes.at(-2)?.state, 'missed')
  assert.equal(t.boxes.at(-3)?.state, 'blank')
  assert.equal(t.takenDays, 2)
  assert.deepEqual(t.missed, [day(1)])
  assert.equal(t.notedDays, 3)
})

test('as needed: doses counted per day, relief, effects grouped as written, pain with and without (from 3 days each)', () => {
  const pc = (doses: number, extra = {}) => ({ intakes: [{ medicationId: 'para', doses, ...extra }] })
  const entries = [
    entry(0, 7, pc(2, { relief: 2, sideEffects: ['Nausées'] })),
    entry(1, 7, pc(1, { relief: 1, sideEffects: ['nausées '] })),
    entry(2, 6, pc(3)),
    entry(3, 3),
    entry(4, 4),
    entry(5, 3, { intakes: [] }),
  ]
  const [t] = pharmacyView({ entries, medications: [med('para', 'asNeeded')], today: TODAY }).treatments
  assert.equal(t.takenDays, 3)
  assert.equal(t.doses, 6)
  assert.deepEqual(t.relief, [0, 1, 1, 0])
  assert.deepEqual(t.effects, [{ name: 'nausées', days: 2 }]) // as written the first time (the oldest day)
  assert.equal(t.boxes.at(-1)?.effect, true)
  assert.equal(t.boxes.at(-4)?.state, 'none')
  assert.ok(Math.abs((t.painWith ?? 0) - 20 / 3) < 1e-9)
  assert.ok(Math.abs((t.painWithout ?? 0) - 10 / 3) < 1e-9)
})

test('scheduled first, then as needed; a treatment stopped this year is listed apart, an older one is not', () => {
  const meds = [
    med('para', 'asNeeded'),
    med('dulox', 'scheduled'),
    med('prega', 'scheduled', [{ start: '2026-10-04', end: '2026-10-12', stopReason: 'sideEffects' }]),
    med('old', 'scheduled', [{ start: '2024-01-01', end: '2025-06-01' }]),
  ]
  const v = pharmacyView({ entries: [], medications: meds, today: TODAY })
  assert.deepEqual(v.treatments.map((t) => t.med.id), ['dulox', 'para'])
  assert.deepEqual(v.stopped.map((s) => [s.med.id, s.end, s.reason]), [['prega', '2026-10-12', 'sideEffects']])
})

test('the questions: one line each, no blank, no repeat, within the limit; restored from a backup', () => {
  assert.equal(cleanPharmacyQuestions('x'), undefined)
  assert.equal(cleanPharmacyQuestions(['  ', 3]), undefined)
  assert.deepEqual(cleanPharmacyQuestions([' Le soir ? ', 'Le soir ?', 'Avec  l’ibuprofène ?']), ['Le soir ?', 'Avec l’ibuprofène ?'])
  assert.equal(cleanPharmacyQuestions(Array.from({ length: 30 }, (_, i) => `Q${i}`))?.length, MAX_PHARMACY_QUESTIONS)
  const r = sanitizeBackup({ version: 1, entries: [], settings: { pharmacyQuestions: ['Le soir ?', ''] } })
  assert.deepEqual(r?.settings?.pharmacyQuestions, ['Le soir ?'])
})
