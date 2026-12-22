// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addQuestion, agendaLines, simpleAppointmentDays, simpleDoctorDot, SIMPLE_DOT_DAYS, cleanKept, keepLine, MAX_KEPT, unkeepLine, consultationCard, finishConsultation, kindOf, lastOf, MAX_PAST_BY_KIND, capPast, withPastDecisions, withoutPast, MAX_QUESTIONS, newConsultation, pastConsultations, previousOf, removeQuestion, reportStart, sinceFacts, sinceLast, withGoal, withPast, toggleAsked, hasNotes,
} from '../src/lib/consultation.ts'
import { sanitizeSettings } from '../src/lib/backupSanitize.ts'
import { DEFAULT_SETTINGS } from '../src/db/types.ts'
import type { Settings } from '../src/db/types.ts'

const withC = (date: string, extra: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, consultation: newConsultation(date), ...extra })

test('no appointment: no card', () => {
  assert.equal(consultationCard(DEFAULT_SETTINGS, '2026-11-03'), null)
})

test('the card comes 14 days before, and not earlier', () => {
  assert.equal(consultationCard(withC('2026-11-17'), '2026-11-02'), null)
  assert.equal(consultationCard(withC('2026-11-17'), '2026-11-03'), 'soon')
  assert.equal(consultationCard(withC('2026-11-17'), '2026-11-16'), 'soon')
})

test('the day itself has its own card; from the next day it asks for a note, for 14 days, then stops', () => {
  assert.equal(consultationCard(withC('2026-11-17'), '2026-11-17'), 'today')
  assert.equal(consultationCard(withC('2026-11-17'), '2026-11-18'), 'after')
  assert.equal(consultationCard(withC('2026-11-17'), '2026-12-01'), 'after')
  assert.equal(consultationCard(withC('2026-11-17'), '2026-12-02'), null)
})

test('closing a card hides that stage only, for that appointment only', () => {
  const closed = withC('2026-11-17', { consultationCardClosed: { date: '2026-11-17', kind: 'soon' } })
  assert.equal(consultationCard(closed, '2026-11-10'), null)
  assert.equal(consultationCard(closed, '2026-11-17'), 'today')
  const closedToday = withC('2026-11-17', { consultationCardClosed: { date: '2026-11-17', kind: 'today' } })
  assert.equal(consultationCard(closedToday, '2026-11-17'), null)
  assert.equal(consultationCard(closedToday, '2026-11-18'), 'after')
  const other = withC('2026-12-20', { consultationCardClosed: { date: '2026-11-17', kind: 'soon' } })
  assert.equal(consultationCard(other, '2026-12-10'), 'soon')
})

test('questions are trimmed, deduplicated, capped, and can be removed', () => {
  let c = newConsultation('2026-11-17')
  c = addQuestion(c, '  La dose   peut monter ? ')
  c = addQuestion(c, 'La dose peut monter ?')
  c = addQuestion(c, '   ')
  assert.deepEqual(c.questions, ['La dose peut monter ?'])
  for (let i = 0; i < MAX_QUESTIONS + 5; i++) c = addQuestion(c, `Question ${i}`)
  assert.equal(c.questions.length, MAX_QUESTIONS)
  assert.deepEqual(removeQuestion({ date: 'x', questions: ['a', 'b', 'c'] }, 1).questions, ['a', 'c'])
})

test('a question is ticked and unticked; removed, its tick goes with it; a backup keeps the ticks of its questions only', () => {
  const c = { date: '2026-11-17', questions: ['A ?', 'B ?'] }
  const ticked = toggleAsked(toggleAsked(c, 'B ?'), 'A ?')
  assert.deepEqual(ticked.asked, ['A ?', 'B ?'])
  assert.deepEqual(toggleAsked(ticked, 'A ?').asked, ['B ?'])
  assert.equal('asked' in toggleAsked(toggleAsked(c, 'A ?'), 'A ?'), false)
  assert.deepEqual(removeQuestion(ticked, 0).asked, ['B ?'])
  assert.equal('asked' in toggleAsked(c, 'Autre ?'), false)
  const s = sanitizeSettings({ consultation: { ...c, asked: ['B ?', 'Autre ?', 3] }, consultationCardClosed: { date: '2026-11-17', kind: 'today' } })
  assert.deepEqual(s?.consultation?.asked, ['B ?'])
  assert.equal(s?.consultationCardClosed?.kind, 'today')
})

test('something is written once there is a question or a priority', () => {
  assert.equal(hasNotes({ questions: [] }), false)
  assert.equal(hasNotes({ questions: [], goal: 'Dormir' }), true)
  assert.equal(hasNotes({ questions: ['A ?'] }), true)
})

test('the goal is one clean line, and a blank one removes it', () => {
  const c = withGoal(newConsultation('2026-11-17'), '  Reprendre   la marche ')
  assert.equal(c.goal, 'Reprendre la marche')
  assert.equal('goal' in withGoal(c, '  '), false)
})

test('after the appointment it joins the past ones, with its kind, name and note, and nothing is planned', () => {
  const s = withC('2026-11-17', { consultationCardClosed: { date: '2026-11-17', kind: 'after' } })
  s.consultation = { ...s.consultation!, kind: 'cetd', doctor: 'Dr Martin' }
  const patch = finishConsultation(s, '  Dose à 60 mg  ')
  assert.deepEqual(patch.pastConsultations, [{ date: '2026-11-17', kind: 'cetd', doctor: 'Dr Martin', notes: 'Dose à 60 mg' }])
  assert.equal(patch.consultation, undefined)
  assert.equal('consultation' in patch, true)
  assert.deepEqual(finishConsultation(withC('2026-11-17'), '  ').pastConsultations, [{ date: '2026-11-17', kind: 'gp' }])
  assert.deepEqual(finishConsultation(DEFAULT_SETTINGS, 'x'), {})
})

test('an appointment with no kind is a family doctor\'s', () => {
  assert.equal(kindOf(undefined), 'gp')
  assert.equal(kindOf({ kind: 'cetd' }), 'cetd')
})

test('the past appointments, newest first, with the single last appointment of the first version read as a family doctor\'s', () => {
  const s = { pastConsultations: [{ date: '2026-10-01', kind: 'cetd' as const }, { date: '2026-06-01', kind: 'gp' as const }], lastConsultation: { date: '2026-09-03', notes: 'n' } }
  assert.deepEqual(pastConsultations(s).map((p) => [p.date, p.kind]), [['2026-10-01', 'cetd'], ['2026-09-03', 'gp'], ['2026-06-01', 'gp']])
  assert.equal(lastOf(s, 'gp')?.date, '2026-09-03')
  assert.equal(lastOf(s, 'cetd')?.date, '2026-10-01')
  assert.equal(lastOf(s)?.date, '2026-10-01')
  assert.equal(previousOf(s, 'gp', '2026-09-03')?.date, '2026-06-01')
  assert.equal(previousOf(s, 'gp', '2026-06-01'), undefined)
  assert.equal(previousOf(s, 'cetd', '2026-10-01'), undefined)
})

test('keeping an appointment: once for a day and kind, the new one winning, the first version\'s folded in, capped', () => {
  const s = { pastConsultations: [{ date: '2026-10-01', kind: 'gp' as const, notes: 'old' }], lastConsultation: { date: '2026-09-03' } }
  const patch = withPast(s, { date: '2026-10-01', kind: 'gp', doctor: '  Dr  Martin ', notes: ' new ' })
  assert.deepEqual(patch.pastConsultations, [{ date: '2026-10-01', kind: 'gp', doctor: 'Dr Martin', notes: 'new' }, { date: '2026-09-03', kind: 'gp' }])
  assert.equal('lastConsultation' in patch && patch.lastConsultation === undefined, true)
  // the same day for another kind is another appointment
  assert.equal(withPast(s, { date: '2026-10-01', kind: 'cetd' }).pastConsultations!.length, 3)
  const many = { pastConsultations: Array.from({ length: MAX_PAST_BY_KIND.gp }, (_, i) => ({ date: `2025-01-${String(i + 1).padStart(2, '0')}`, kind: 'gp' as const })) }
  assert.equal(withPast(many, { date: '2026-10-01', kind: 'gp' }).pastConsultations!.length, MAX_PAST_BY_KIND.gp)
})

test('the report agenda holds the goal, then the questions', () => {
  const c = withGoal({ date: '2026-11-17', questions: ['A ?', 'B ?'] }, 'Marcher')
  assert.deepEqual(agendaLines(c, 'Objectif :'), ['Objectif : Marcher', 'A ?', 'B ?'])
  assert.deepEqual(agendaLines(undefined, 'Objectif :'), [])
})

test('the report of a kind starts at the last appointment of that kind, else at the fallback', () => {
  const s = { pastConsultations: [{ date: '2026-10-01', kind: 'cetd' as const }], lastConsultation: { date: '2026-09-03' } }
  assert.equal(reportStart(s, '2026-11-03', '2026-08-05', 'gp'), '2026-09-03')
  assert.equal(reportStart(s, '2026-11-03', '2026-08-05', 'cetd'), '2026-10-01')
  assert.equal(reportStart({}, '2026-11-03', '2026-08-05', 'gp'), '2026-08-05')
  assert.equal(reportStart({ pastConsultations: [{ date: '2027-01-01', kind: 'gp' }] }, '2026-11-03', '2026-08-05', 'gp'), '2026-08-05')
})

test('a backup brings the appointment back clean, and ignores what is not valid', () => {
  const s = sanitizeSettings({
    consultation: { date: '2026-11-17', questions: ['  A  ?', 3, '', 'B'], goal: ' x ', evil: 1 },
    lastConsultation: { date: '2026-09-03', notes: ' n ' },
  })
  assert.deepEqual(s?.consultation, { date: '2026-11-17', questions: ['A ?', 'B'], goal: 'x' })
  assert.deepEqual(s?.lastConsultation, { date: '2026-09-03', notes: 'n' })
  const bad = sanitizeSettings({ consultation: { date: '2026-13-40', questions: ['A'] }, lastConsultation: 'nope' })
  assert.equal(bad?.consultation, undefined)
  assert.equal(bad?.lastConsultation, undefined)
})

test('a backup brings back the kind and the name, the past appointments newest first, and the date of birth, and ignores what is not valid', () => {
  const s = sanitizeSettings({
    consultation: { date: '2026-11-17', kind: 'cetd', doctor: '  Dr   Martin ', questions: [] },
    pastConsultations: [{ date: '2026-06-01', kind: 'nope', notes: ' a ' }, { date: '2026-10-01', kind: 'cetd', doctor: 'D' }, { date: 'bad', kind: 'gp' }],
    birthDate: '1980-02-03',
  })
  assert.deepEqual(s?.consultation, { date: '2026-11-17', kind: 'cetd', doctor: 'Dr Martin', questions: [] })
  assert.deepEqual(s?.pastConsultations, [{ date: '2026-10-01', kind: 'cetd', doctor: 'D' }, { date: '2026-06-01', kind: 'gp', notes: 'a' }])
  assert.equal(s?.birthDate, '1980-02-03')
  const bad = sanitizeSettings({ consultation: { date: '2026-11-17', kind: 'x', questions: [] }, pastConsultations: 'x', birthDate: '1700-01-01' })
  assert.equal(bad?.consultation?.kind, undefined)
  assert.equal(bad?.pastConsultations, undefined)
  assert.equal(bad?.birthDate, undefined)
})

test('since the last appointment: two means, the stretch before as long as the one since', () => {
  const day = (n: number, pain: number) => ({ date: `2026-10-${String(n).padStart(2, '0')}`, painLevel: pain })
  const entries = [day(1, 6), day(2, 6), day(3, 6), day(11, 4), day(12, 4), day(13, 4), day(14, 4)]
  // last appointment on the 10th, today the 20th: 10 days since, the 10 days before it
  const r = sinceLast(entries, '2026-10-10', '2026-10-20')
  assert.deepEqual(r, { now: 4, before: 6 })
})

test('since the last appointment: too few days, nothing is quoted', () => {
  const entries = [{ date: '2026-10-11', painLevel: 4 }, { date: '2026-10-12', painLevel: 4 }]
  assert.equal(sinceLast(entries, '2026-10-10', '2026-10-20'), null)
  const three = [...entries, { date: '2026-10-13', painLevel: 4 }]
  assert.deepEqual(sinceLast(three, '2026-10-10', '2026-10-20'), { now: 4, before: null })
  assert.equal(sinceLast(three, '2026-10-20', '2026-10-20'), null)
})

test('since the last appointment: the flares and marked periods that touch it, the treatment events inside it', () => {
  const flare = (start: string, end: string) => ({ start, end }) as never
  const marked = (start: string, last: string) => ({ start, last }) as never
  const event = (date: string) => ({ date }) as never
  const r = sinceFacts({
    from: '2026-10-01',
    to: '2026-11-03',
    flares: [flare('2026-09-25', '2026-09-30'), flare('2026-09-29', '2026-10-02'), flare('2026-10-16', '2026-10-20')],
    marked: [marked('2026-10-30', '2026-11-02'), marked('2026-08-01', '2026-08-03')],
    events: [event('2026-09-30'), event('2026-10-03'), event('2026-11-03'), event('2026-11-04')],
  })
  assert.deepEqual([r.detected, r.marked, r.treatments.length], [2, 1, 2])
})

test('the history keeps the last 6 appointments with the family doctor, the last 2 at the pain clinic and the last 10 with the physio, the last 6 with the psychologist, each kind apart', () => {
  assert.deepEqual(MAX_PAST_BY_KIND, { gp: 6, cetd: 2, kine: 10, psy: 6 })
  const gps = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ date: `2025-${String(n).padStart(2, '0')}-01`, kind: 'gp' as const }))
  const cetd = [1, 2, 3].map((n) => ({ date: `2025-${String(n).padStart(2, '0')}-15`, kind: 'cetd' as const }))
  const out = capPast([...gps, ...cetd])
  assert.equal(out.filter((p) => p.kind === 'gp').length, 6)
  assert.deepEqual(out.filter((p) => p.kind === 'cetd').map((p) => p.date), ['2025-03-15', '2025-02-15'])
  // the oldest of each kind is the one that goes
  assert.equal(out.some((p) => p.date === '2025-01-01' || p.date === '2025-02-01'), false)
})

test('an appointment keeps its questions and its priority with its note', () => {
  const s = withC('2026-11-17')
  s.consultation = { ...s.consultation!, questions: ['Changer la dose ?', 'Kiné ?'], goal: 'Reprendre la marche' }
  const patch = finishConsultation(s, 'Dose à 60 mg')
  assert.deepEqual(patch.pastConsultations, [{ date: '2026-11-17', kind: 'gp', notes: 'Dose à 60 mg', questions: ['Changer la dose ?', 'Kiné ?'], goal: 'Reprendre la marche' }])
})

test('a past appointment\'s note can be changed or cleared, and the appointment forgotten', () => {
  const s = { pastConsultations: [{ date: '2026-10-01', kind: 'gp' as const, doctor: 'Dr M', notes: 'old', questions: ['Q'] }] }
  assert.deepEqual(withPastDecisions(s, '2026-10-01', 'gp', ' new ', []).pastConsultations, [{ date: '2026-10-01', kind: 'gp', doctor: 'Dr M', notes: 'new', questions: ['Q'] }])
  assert.deepEqual(withPastDecisions(s, '2026-10-01', 'gp', '  ', []).pastConsultations, [{ date: '2026-10-01', kind: 'gp', doctor: 'Dr M', questions: ['Q'] }])
  assert.deepEqual(withPastDecisions(s, '2020-01-01', 'gp', 'x', []), {})
  assert.deepEqual(withoutPast(s, '2026-10-01', 'gp').pastConsultations, [])
  assert.equal(withoutPast(s, '2026-10-01', 'cetd').pastConsultations!.length, 1)
})

test('a backup restores the history within the caps, with the questions kept clean', () => {
  const raw = {
    pastConsultations: [
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ date: `2025-0${n}-01`, kind: 'gp' })),
      ...[1, 2, 3].map((n) => ({ date: `2025-0${n}-15`, kind: 'cetd', questions: ['  Une   question ', '', 4], goal: ' Marcher ' })),
    ],
  }
  const out = sanitizeSettings(raw)?.pastConsultations ?? []
  assert.equal(out.filter((p) => p.kind === 'gp').length, 6)
  const cetd = out.filter((p) => p.kind === 'cetd')
  assert.equal(cetd.length, 2)
  assert.deepEqual(cetd[0], { date: '2025-03-15', kind: 'cetd', questions: ['Une question'], goal: 'Marcher' })
})

test('lines kept from the board: once each, the oldest let go past the cap, cleaned from a backup, gone once the visit to the doctor is done', () => {
  let kept = keepLine(undefined, '  Douleur, du 12 nov. au 11 déc. : 4,9 sur 10 en moyenne.  ')
  assert.deepEqual(kept, ['Douleur, du 12 nov. au 11 déc. : 4,9 sur 10 en moyenne.'])
  // Kept again: moved to the end, still once.
  kept = keepLine(keepLine(kept, 'Sommeil'), 'Douleur, du 12 nov. au 11 déc. : 4,9 sur 10 en moyenne.')
  assert.deepEqual(kept, ['Sommeil', 'Douleur, du 12 nov. au 11 déc. : 4,9 sur 10 en moyenne.'])
  assert.deepEqual(unkeepLine(kept, 'Sommeil'), ['Douleur, du 12 nov. au 11 déc. : 4,9 sur 10 en moyenne.'])
  assert.equal(unkeepLine(['Sommeil'], 'Sommeil'), undefined)
  let many: string[] | undefined
  for (let i = 0; i < MAX_KEPT + 2; i++) many = keepLine(many, `ligne ${i}`)
  assert.equal(many!.length, MAX_KEPT)
  assert.equal(many![0], 'ligne 2')
  // From a backup: text only, once each, the last MAX_KEPT.
  assert.deepEqual(cleanKept(['a', 3, ' a ', 'b', null]), ['a', 'b'])
  assert.equal(cleanKept('a'), undefined)
  assert.equal(cleanKept([]), undefined)
  assert.deepEqual(sanitizeSettings({ dashboardKept: ['x', 'x', 7] })?.dashboardKept, ['x'])
  // Done with the family doctor or the pain clinic: the kept lines go with it; not after the physio or the psychologist.
  const base = { ...DEFAULT_SETTINGS, dashboardKept: ['x'] } as Settings
  assert.ok('dashboardKept' in finishConsultation({ ...base, consultation: { date: '2026-12-11', questions: [] } }, ''))
  assert.equal(finishConsultation({ ...base, consultation: { date: '2026-12-11', questions: [] } }, '').dashboardKept, undefined)
  assert.ok(!('dashboardKept' in finishConsultation({ ...base, consultation: { date: '2026-12-11', questions: [], kind: 'psy' } }, '')))
})

test('« Version simple »: the appointment line from two weeks before to the day itself, the dot on « Mon médecin » only at the end', () => {
  const at = (date: string) => ({ consultation: newConsultation(date) })
  assert.equal(simpleAppointmentDays({}, '2026-12-14'), null)
  assert.equal(simpleAppointmentDays(at('2026-12-29'), '2026-12-14'), null)
  assert.equal(simpleAppointmentDays(at('2026-12-28'), '2026-12-14'), 14)
  assert.equal(simpleAppointmentDays(at('2026-12-14'), '2026-12-14'), 0)
  assert.equal(simpleAppointmentDays(at('2026-12-13'), '2026-12-14'), null)
  assert.equal(simpleDoctorDot(at('2026-12-19'), '2026-12-14'), false)
  assert.equal(simpleDoctorDot(at(`2026-12-${14 + SIMPLE_DOT_DAYS}`), '2026-12-14'), true)
  assert.equal(simpleDoctorDot(at('2026-12-14'), '2026-12-14'), true)
})
