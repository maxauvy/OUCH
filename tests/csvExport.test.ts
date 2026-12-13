// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DailyEntry, Medication } from '../src/db/types.ts'
import { csvCell, intakesCsv, journalCsv } from '../src/lib/csvExport.ts'

const entry = (date: string, extra: Partial<DailyEntry> = {}): DailyEntry => ({ date, createdAt: 0, updatedAt: 0, ...extra })
const med = (id: string, name: string, regimen: Medication['regimen'], periods: Medication['periods']): Medication => ({
  id,
  name,
  regimen,
  periods,
  createdAt: 0,
  updatedAt: 0,
})

test('cells are quoted when they hold a comma, a quote or a line break, and quotes are doubled', () => {
  assert.equal(csvCell('simple'), 'simple')
  assert.equal(csvCell('a, b'), '"a, b"')
  assert.equal(csvCell('il a dit "oui"'), '"il a dit ""oui"""')
  assert.equal(csvCell('deux\nlignes'), '"deux\nlignes"')
  assert.equal(csvCell(undefined), '')
})

test('numbers and booleans are written plainly: decimal point, 1 and 0, negatives untouched', () => {
  assert.equal(csvCell(7), '7')
  assert.equal(csvCell(21.5), '21.5')
  assert.equal(csvCell(-3), '-3')
  assert.equal(csvCell(true), '1')
  assert.equal(csvCell(false), '0')
  assert.equal(csvCell(Number.NaN), '')
})

test('text that begins like a formula is shown, not computed', () => {
  for (const text of ['=SUM(A1:A9)', '+33 6 12', '-2 jours', '@maxime', '\tindent']) assert.ok(csvCell(text).startsWith("'") || csvCell(text).startsWith('"\''), text)
  assert.equal(csvCell('=1+1'), "'=1+1")
  assert.equal(csvCell('a=b'), 'a=b')
})

test('the journal has one row per day, oldest first, an empty cell for what was not noted', () => {
  const csv = journalCsv(
    [
      entry('2026-10-02', { painLevel: 6, fatigueLevel: 7, sleepHours: 5.5, periodDay: false, painLocations: ['lowerBack', 'neck'], weather: { source: 'auto', condition: 'pluvieux', tempC: -1.5, pressureHpa: 1012 }, notes: 'Dur, très dur' }),
      entry('2026-10-01', { notes: 'seulement une note' }),
    ],
    { includeNotes: true }
  )
  const rows = csv.split('\r\n')
  assert.equal(rows.at(-1), '')
  assert.equal(rows[0], 'date,pain,fatigue,sleep_quality,sleep_hours,stress,brain_fog,mood,activity,period_day,weather_source,weather_condition,temperature_c,pressure_hpa,pain_locations,positive_actions,physio_exercises,physio_skip_reason,physio_strain,physio_gentle,physio_part_done,morning_stiffness,morning_stiffness_severity,night_wakings,daily_interference,waking_refreshed,joints_felt,joint_areas,period_flow,off_cycle_bleeding,bowel_pain,urinary,headache,headache_duration,headache_aura,headache_nausea,headache_sensitivity,headache_triggers,headache_acute_med,leg_pain,symptom_tags,spasms,fever_infection,new_symptom,sensory_sensitivity,sensory_stimuli,pain_words,simple,notes')
  const columns = rows[0]!.split(',').length
  assert.equal(rows[1], '2026-10-01' + ','.repeat(columns - 1) + 'seulement une note')
  assert.ok(rows[2]!.startsWith('2026-10-02,6,7,,5.5,,,,,0,auto,pluvieux,-1.5,1012,lowerBack|neck,,'))
  assert.ok(rows[2]!.endsWith(',"Dur, très dur"'))
})

test('without the notes, the column is gone and their text is nowhere', () => {
  const csv = journalCsv([entry('2026-10-01', { painLevel: 4, notes: 'privé' })], { includeNotes: false })
  assert.ok(!csv.includes('notes'))
  assert.ok(!csv.includes('privé'))
  const [head, first] = csv.split('\r\n')
  assert.equal(first, '2026-10-01,4' + ','.repeat(head!.split(',').length - 2))
})

test('the intakes have one row per intake with the posology of that day', () => {
  const meds = [
    med('d', 'Duloxétine', 'scheduled', [{ start: '2026-01-01', end: '2026-09-30', dose: { amount: 30, unit: 'mg' } }, { start: '2026-10-01', dose: { amount: 60, unit: 'mg' } }]),
    med('p', 'Paracétamol', 'asNeeded', [{ start: '2025-01-01', dose: { amount: 1, unit: 'g' } }]),
    med('u', 'Magnésium', 'unspecified', [{ start: '2026-01-01' }]),
  ]
  const csv = intakesCsv(
    [
      entry('2026-10-02', { intakes: [{ medicationId: 'd', doses: 0 }, { medicationId: 'p', doses: 2, relief: 3, sideEffects: ['nausées', 'vertiges'] }] }),
      entry('2026-09-15', { intakes: [{ medicationId: 'd' }, { medicationId: 'u' }] }),
    ],
    meds
  )
  assert.deepEqual(csv.split('\r\n'), [
    'date,medication,medication_id,regimen,dose_amount,dose_unit,doses,taken,relief,side_effects',
    '2026-09-15,Duloxétine,d,scheduled,30,mg,,1,,',
    '2026-09-15,Magnésium,u,unspecified,,,,1,,',
    '2026-10-02,Duloxétine,d,scheduled,60,mg,0,0,,',
    '2026-10-02,Paracétamol,p,asNeeded,1,g,2,1,3,nausées|vertiges',
    '',
  ])
})

test('an intake of a medication no longer in the list keeps its id and loses only the name', () => {
  const csv = intakesCsv([entry('2026-10-02', { intakes: [{ medicationId: 'gone', doses: 1 }] })], [])
  assert.equal(csv.split('\r\n')[1], '2026-10-02,,gone,,,,1,1,,')
})

/** The cells of the first row, by column name (for rows with no quoted comma). */
function cells(csv: string): Record<string, string> {
  const [header, row] = csv.split('\r\n')
  const values = row!.split(',')
  return Object.fromEntries(header!.split(',').map((name, i) => [name, values[i]!]))
}

test('the morning stiffness goes out as its band and its 0-10 intensity', () => {
  const c = cells(journalCsv([entry('2026-10-01', { morningStiffness: '1to2h', morningStiffnessSeverity: 6 })], { includeNotes: true }))
  assert.equal(c.morning_stiffness, '1to2h')
  assert.equal(c.morning_stiffness_severity, '6')
})

test('the night wakings and the interference go out as numbers', () => {
  const c = cells(journalCsv([entry('2026-10-01', { nightWakings: 0, dailyInterference: 7 })], { includeNotes: true }))
  assert.equal(c.night_wakings, '0')
  assert.equal(c.daily_interference, '7')
})

test('the P1 indicators go out in their own columns, with the choices as words and the yes/no as 1/0', () => {
  const csv = journalCsv(
    [
      entry('2026-10-01', {
        wakingRefreshed: 'little',
        jointsFelt: { yes: true, joints: ['leftWrist', 'rightKnee'] },
        periodFlow: 'heavy',
        offCycleBleeding: false,
        bowelPain: true,
        urinary: false,
        headache: { today: true, duration: '4to24h', aura: false, nausea: true, sensitivity: true, triggers: ['stress', 'wine'], acuteMed: true },
      }),
    ],
    { includeNotes: true }
  )
  const c = cells(csv)
  assert.deepEqual(
    [c.waking_refreshed, c.joints_felt, c.joint_areas, c.period_flow, c.off_cycle_bleeding, c.bowel_pain, c.urinary],
    ['little', '1', 'leftWrist|rightKnee', 'heavy', '0', '1', '0']
  )
  assert.deepEqual(
    [c.headache, c.headache_duration, c.headache_aura, c.headache_nausea, c.headache_sensitivity, c.headache_triggers, c.headache_acute_med],
    ['1', '4to24h', '0', '1', '1', 'stress|wine', '1']
  )
})

test('the stimuli that bothered go out in one column, the earlier 0-10 value in its own', () => {
  const c = cells(journalCsv([entry('2026-10-01', { sensoryStimuli: ['noise', 'light'] }), entry('2026-10-02', { sensorySensitivity: 5 })], { includeNotes: true }))
  assert.equal(c.sensory_stimuli, 'noise|light')
})

test('the P2 indicators go out in their own columns', () => {
  const c = cells(journalCsv([entry('2026-10-01', { legPain: 'belowKnee', symptomTags: ['tingling', 'shocks'], spasms: 4, feverInfection: false, newSymptom: true, sensorySensitivity: 7 })], { includeNotes: true }))
  assert.deepEqual([c.leg_pain, c.symptom_tags, c.spasms, c.fever_infection, c.new_symptom, c.sensory_sensitivity], ['belowKnee', 'tingling|shocks', '4', '0', '1', '7'])
})

test('own indicators get a column each, before the notes, only when a day carries them', () => {
  const list = [
    { id: 'own-a', name: 'Acouphènes', form: 'scale' as const, createdOn: '2026-10-01' },
    { id: 'own-b', name: 'Nausées', form: 'presence' as const, createdOn: '2026-10-01', retired: true as const },
    { id: 'own-c', name: 'Nausées', form: 'count' as const, createdOn: '2026-10-02' },
    { id: 'own-d', name: 'Vertiges', form: 'scale' as const, createdOn: '2026-10-01', retired: true as const },
  ]
  const csv = journalCsv([entry('2026-10-02', { own: { 'own-a': 6, 'own-c': 2 }, notes: 'n' }), entry('2026-10-01', { own: { 'own-b': 1, 'own-c': 9 } })], { includeNotes: true, ownIndicators: list })
  const [header, first, second] = csv.trim().split('\r\n').map((l) => l.split(','))
  assert.deepEqual(header.slice(-4), ['own:Acouphènes', 'own:Nausées', 'own:Nausées (2)', 'notes'])
  assert.deepEqual(first.slice(-4), ['', '1', '', ''])
  assert.deepEqual(second.slice(-4), ['6', '', '2', 'n'])
})
