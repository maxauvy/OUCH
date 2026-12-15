// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GENTLE_MEASURES, INDICATORS, isOffered, MAX_RECOMMENDED_MEASURES, offeredFactors, planForIllnesses, withoutDetails, withoutUnoffered, detailsOf, isIllnessOffered, planSettingsPatch, wizardSections, countFollowed } from '../src/lib/indicatorCatalog.ts'
import type { IndicatorKey } from '../src/lib/indicatorCatalog.ts'
import { ALL_FACTORS, ILLNESSES } from '../src/db/types.ts'

const everything = { earlyAccess: true, implemented: INDICATORS.map((d) => d.key) }
const measureKeys = new Set(INDICATORS.filter((d) => d.kind === 'measure').map((d) => d.key))
const measures = (keys: IndicatorKey[]) => keys.filter((k) => measureKeys.has(k))

test('with no illness, or only "autre", the base profile', () => {
  const base = planForIllnesses([], everything)
  assert.deepEqual(measures(base.recommended), ['fatigue', 'sleep', 'mood'])
  assert.deepEqual(planForIllnesses(['autre'], everything), base)
  assert.equal(base.cycle, 'off')
})

test('"autre" next to another illness adds nothing of its own', () => {
  assert.deepEqual(planForIllnesses(['migraine', 'autre'], everything), planForIllnesses(['migraine'], everything))
})

test('the plan has no duplicates and every indicator is in exactly one list', () => {
  for (const illnesses of [[], ...ILLNESSES.map((i) => [i]), ['fibromyalgie', 'spondylarthrite'], ['arthrite', 'sep', 'endometriose']] as const) {
    const plan = planForIllnesses(illnesses, everything)
    const all = [...plan.recommended, ...plan.suggested, ...plan.others]
    assert.equal(new Set(all).size, all.length, illnesses.join('+'))
    assert.equal(all.length, INDICATORS.length, `${illnesses.join('+')}: none is out of reach`)
  }
})

test('the union of two illnesses is deduplicated, and recommended wins over suggested', () => {
  const plan = planForIllnesses(['fibromyalgie', 'spondylarthrite'], everything)
  assert.equal(plan.recommended.filter((k) => k === 'morningStiffness').length, 1)
  // dailyInterference is only suggested for both.
  assert.ok(plan.suggested.includes('dailyInterference'))
  // stress is suggested for fibromyalgia, not for spondyloarthritis: still suggested.
  const arthritis = planForIllnesses(['fibromyalgie', 'arthrite'], everything)
  // dailyInterference: suggested for fibromyalgia, recommended for arthritis.
  assert.ok(arthritis.recommended.includes('dailyInterference'))
  assert.ok(!arthritis.suggested.includes('dailyInterference'))
})

test('fibromyalgia: pain plus five measures, under the cap', () => {
  const plan = planForIllnesses(['fibromyalgie'], everything)
  assert.deepEqual(measures(plan.recommended), ['fatigue', 'sleep', 'morningStiffness', 'brainFog', 'mood'])
  assert.deepEqual(plan.recommended.filter((k) => k === 'nightWaking' || k === 'unrefreshedWaking'), ['nightWaking', 'unrefreshedWaking'])
})

test('the cap: never more than six measures beside pain, the surplus becomes a suggestion', () => {
  const all = planForIllnesses(['fibromyalgie', 'arthrite', 'spondylarthrite', 'endometriose', 'migraine', 'lombalgie', 'sep', 'myofasciale'], everything)
  const recommended = measures(all.recommended)
  assert.equal(recommended.length, MAX_RECOMMENDED_MEASURES)
  // What defines an illness stays before the shared measures, so a second illness never takes it away.
  assert.ok(['periodFlow', 'bowelBladder', 'headacheEpisode', 'legPain', 'spasms'].every((k) => recommended.includes(k as never)))
  assert.ok(measures(all.suggested).includes('sleep') || measures(all.suggested).includes('morningStiffness'))
})

test('a detail needs its parent: without it, it is not offered', () => {
  const sleepless = INDICATORS.filter((d) => d.key !== 'sleep')
  const plan = planForIllnesses(['fibromyalgie'], { ...everything, catalog: sleepless, implemented: sleepless.map((d) => d.key) })
  assert.ok(!plan.recommended.includes('nightWaking'))
})

test('endometriosis switches the cycle on, and only it', () => {
  assert.equal(planForIllnesses(['endometriose'], everything).cycle, 'on')
  assert.equal(planForIllnesses(['fibromyalgie', 'endometriose'], everything).cycle, 'on')
  for (const i of ILLNESSES.filter((i) => i !== 'endometriose')) assert.equal(planForIllnesses([i], everything).cycle, 'off', i)
})

test('deterministic: the same illnesses, in any order, give the same plan', () => {
  assert.deepEqual(planForIllnesses(['sep', 'migraine', 'fibromyalgie'], everything), planForIllnesses(['fibromyalgie', 'sep', 'migraine'], everything))
})

test('indicators not built yet are ignored, whatever the early access', () => {
  for (const earlyAccess of [false, true]) {
    const plan = planForIllnesses(['fibromyalgie'], { earlyAccess })
    const all = [...plan.recommended, ...plan.suggested, ...plan.others]
    assert.ok(all.every((k) => (ALL_FACTORS as readonly string[]).includes(k)), `earlyAccess ${earlyAccess}`)
  }
})

test('every indicator but the words of the pain has been read, so all others are offered without early access', () => {
  assert.deepEqual(INDICATORS.filter((d) => !d.reviewed).map((d) => d.key), ['painWords'])
  const plan = planForIllnesses(['arthrite'], { implemented: INDICATORS.map((d) => d.key) })
  assert.equal([...plan.recommended, ...plan.suggested, ...plan.others].length, INDICATORS.length - 1)
})

test('the gate still works for an indicator not yet read: left out without early access, there with it', () => {
  const unread = INDICATORS.map((d) => (d.key === 'morningStiffness' ? { ...d, reviewed: false } : d))
  const options = { implemented: INDICATORS.map((d) => d.key), catalog: unread }
  const without = planForIllnesses(['arthrite'], options)
  assert.ok(![...without.recommended, ...without.suggested, ...without.others].includes('morningStiffness'))
  assert.ok(planForIllnesses(['arthrite'], { ...options, earlyAccess: true }).recommended.includes('morningStiffness'))
})

const ORIGINAL = ['fatigue', 'sleep', 'stress', 'brainFog', 'mood', 'activity', 'weather', 'medications', 'positiveActions', 'painLocations', 'notes']

test('the original indicators come first, and every indicator is offered with or without early access', () => {
  for (const key of ORIGINAL) assert.ok(isOffered(key, false), key)
  assert.deepEqual([...offeredFactors(false)].slice(0, ORIGINAL.length), ORIGINAL)
  // The words of the pain wait for a health professional's reading: early access only.
  assert.deepEqual(offeredFactors(false), ALL_FACTORS.filter((k) => k !== 'painWords'))
  assert.deepEqual(offeredFactors(true), [...ALL_FACTORS])
})

test('an indicator of the later list is offered to everyone; an unknown key never is', () => {
  assert.equal(isOffered('morningStiffness', false), true)
  assert.equal(isOffered('morningStiffness', true), true)
  assert.equal(isOffered('cycle', true), false)
  assert.equal(isOffered('whatever', true), false)
})

test('the catalogue is consistent: every factor is in it, every detail has a parent', () => {
  for (const factor of ALL_FACTORS) assert.ok(INDICATORS.some((d) => d.key === factor), `${factor} is in the catalogue`)
  for (const d of INDICATORS.filter((d) => d.kind === 'detail')) assert.ok(d.parent && INDICATORS.some((p) => p.key === d.parent), `${d.key} has a parent`)
})

test('an entry is shown whole with early access; without it, only what an unread indicator wrote is left out', () => {
  const entry = { date: '2026-10-01', createdAt: 1, updatedAt: 1, painLevel: 5, fatigueLevel: 3, morningStiffness: 'lt30', morningStiffnessSeverity: 4, nightWakings: 2, dailyInterference: 6 } as const
  assert.deepEqual(withoutUnoffered(entry, false), entry)
  assert.equal(withoutUnoffered(entry, true), entry)
  const withWords = { ...entry, painWords: ['burning'] }
  assert.deepEqual(withoutUnoffered(withWords, false), entry)
  assert.equal(withoutUnoffered(withWords, true), withWords)
})

test('the options inside sleep are listed under it, and leave the list of rows', () => {
  assert.deepEqual(detailsOf('sleep', true), ['nightWaking', 'unrefreshedWaking'])
  assert.deepEqual(detailsOf('sleep', false), ['nightWaking', 'unrefreshedWaking'])
  assert.deepEqual(detailsOf('fatigue', true), [])
  assert.deepEqual(withoutDetails(['fatigue', 'sleep', 'nightWaking', 'mood']), ['fatigue', 'sleep', 'mood'])
})

test('the setup pre-selects the recommended ones in place of the defaults, and starts the cycle only when asked', () => {
  const fibro = planSettingsPatch(planForIllnesses(['fibromyalgie']))
  assert.deepEqual(fibro.enabledFactors, ['fatigue', 'sleep', 'morningStiffness', 'brainFog', 'mood', 'nightWaking', 'unrefreshedWaking', 'painLocations', 'medications', 'positiveActions', 'notes'])
  assert.equal('cycleTrackingEnabled' in fibro, false)
  assert.equal(planSettingsPatch(planForIllnesses(['endometriose'])).cycleTrackingEnabled, true)
  // With no illness: the base profile, not the eleven defaults.
  assert.deepEqual(planSettingsPatch(planForIllnesses([])).enabledFactors, ['fatigue', 'sleep', 'mood', 'painLocations', 'medications', 'notes'])
})

test('after an illness change, what became recommended is shown as added, not ticked', () => {
  const before = planForIllnesses(['fibromyalgie'], everything)
  const after = planForIllnesses(['fibromyalgie', 'migraine'], everything)
  const sections = wizardSections(after, before.recommended)
  assert.ok(sections.added.includes('headacheEpisode') && !sections.recommended.includes('headacheEpisode'))
  assert.ok(sections.recommended.includes('fatigue'))
  assert.deepEqual(wizardSections(after, null).added, [])
  assert.ok(wizardSections(after, null).recommended.includes('headacheEpisode'))
  // No detail is a row of its own.
  assert.ok(!sections.recommended.includes('nightWaking'))
})

test('the done step counts the followed indicators, not the options inside them', () => {
  assert.equal(countFollowed(['fatigue', 'sleep', 'nightWaking', 'notes'], true), 3)
  assert.equal(countFollowed(['fatigue', 'sleep', 'nightWaking', 'notes'], false), 3)
  assert.equal(countFollowed(['fatigue', 'morningStiffness'], false), 2)
})

test('psoriatic arthritis is the union of rheumatoid arthritis and spondyloarthritis, the stronger tier of the two', () => {
  const psoriatic = planForIllnesses(['rhumatisme-psoriasique'], everything)
  const union = new Set([...planForIllnesses(['arthrite'], everything).recommended, ...planForIllnesses(['spondylarthrite'], everything).recommended])
  // Under the cap of the two together, the recommended ones are those of either profile.
  for (const key of psoriatic.recommended) assert.ok(union.has(key), key)
  assert.ok(psoriatic.recommended.includes('morningStiffness') && psoriatic.recommended.includes('swollenJoints'))
  assert.ok(psoriatic.suggested.includes('mood'))
  assert.equal(psoriatic.cycle, 'off')
})

test('the illness not yet read is offered with early access, or when already chosen', () => {
  assert.equal(isIllnessOffered('rhumatisme-psoriasique', false), false)
  assert.equal(isIllnessOffered('rhumatisme-psoriasique', true), true)
  assert.equal(isIllnessOffered('rhumatisme-psoriasique', false, ['rhumatisme-psoriasique']), true)
  assert.equal(isIllnessOffered('migraine', false), true)
})

test('« Doucement »: the plan keeps GENTLE_MEASURES measures, the others it would tick become suggestions, nothing is lost', () => {
  const measures = (keys: readonly IndicatorKey[]) => keys.filter((k) => INDICATORS.find((d) => d.key === k)?.kind === 'measure')
  for (const ill of [['fibromyalgie'], ['spondylarthrite'], [], ['endometriose', 'migraine']] as const) {
    const full = planForIllnesses(ill, { earlyAccess: true })
    const gentle = planForIllnesses(ill, { earlyAccess: true, maxMeasures: GENTLE_MEASURES, withDetails: false })
    assert.ok(!gentle.recommended.some((k) => INDICATORS.find((d) => d.key === k)?.kind === 'detail'))
    assert.ok(measures(gentle.recommended).length <= GENTLE_MEASURES)
    // The two kept are the first the full plan ranks; the rest move to the suggestions.
    for (const k of measures(gentle.recommended)) assert.ok(full.recommended.includes(k))
    for (const k of measures(full.recommended)) assert.ok(gentle.recommended.includes(k) || gentle.suggested.includes(k), k)
  }
})
