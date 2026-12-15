import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_SETTINGS, type Settings } from '../src/db/types.ts'
import { sanitizeSettings } from '../src/lib/backupSanitize.ts'
import { GRADUAL_KINDS, markDone, pacedMessages, postpone, type TodayMessage, type TodayMessages } from '../src/lib/todayMessages.ts'
import { LEADS_FROM_DAYS, PACE_GAP_DAYS, PACED_TOOLS, PLACE_TOOLS, SHARE_FROM_DAYS, SWITCH_TOOLS, TOOL_GROUPS, dueTool, reachedTools, setupPace, toolSteps, toolsByGroup, toolsPace } from '../src/lib/toolsPace.ts'
import en from '../src/i18n/locales/en.ts'
import fr from '../src/i18n/locales/fr.ts'

const base: Settings = { ...DEFAULT_SETTINGS, toolsPace: 'gradual', enabledFactors: ['fatigue'], suggestionsEnabled: false, cycleTrackingEnabled: false, kidsTabEnabled: false, physioTracking: false }

test('a journal without a pace shows everything, as it did before the choice existed', () => {
  assert.equal(toolsPace({}), 'all')
  assert.equal(toolsPace({ toolsPace: 'gradual' }), 'gradual')
})

test('the end of the setup offers « Doucement » the first time, and keeps what is chosen', () => {
  assert.equal(setupPace({}, true), 'gradual')
  assert.equal(setupPace({}, false), 'all')
  assert.equal(setupPace({ toolsPace: 'all' }, true), 'all')
  assert.equal(setupPace({ toolsPace: 'gradual' }, false), 'gradual')
})

test('each tool with a switch is turned on by its own setting, without touching the others', () => {
  for (const tool of SWITCH_TOOLS) {
    assert.equal(tool.isOn(base), false, tool.id)
    const after = { ...base, ...tool.turnOn(base) }
    assert.equal(tool.isOn(after), true, tool.id)
    // Turning it on twice changes nothing more.
    assert.deepEqual({ ...after, ...tool.turnOn(after) }, after, tool.id)
  }
  const meds = SWITCH_TOOLS.find((t) => t.id === 'medications')!
  assert.deepEqual(meds.turnOn(base).enabledFactors, ['fatigue', 'medications'])
})

test('the list keeps the groups in order, the tools always there first, and every tool once', () => {
  const groups = toolsByGroup()
  assert.deepEqual(groups.map((g) => g.group), TOOL_GROUPS.filter((g) => groups.some((x) => x.group === g)))
  const ids = groups.flatMap((g) => g.tools.map((t) => t.id))
  assert.equal(new Set(ids).size, SWITCH_TOOLS.length + PLACE_TOOLS.length)
  for (const g of groups) {
    const kinds = g.tools.map((t) => t.kind)
    assert.deepEqual(kinds, [...kinds].sort((a, b) => (a === b ? 0 : a === 'place' ? -1 : 1)), g.group)
  }
})

test('every tool has its words in both languages', () => {
  for (const t of [fr, en]) {
    for (const tool of [...SWITCH_TOOLS, ...PLACE_TOOLS]) assert.ok(t.tools.items[tool.id].title && t.tools.items[tool.id].text, tool.id)
    for (const tool of PLACE_TOOLS) assert.ok(t.tools.where[tool.id], tool.id)
  }
})

test('a backup keeps the pace, and drops anything else', () => {
  assert.equal(sanitizeSettings({ toolsPace: 'gradual' })?.toolsPace, 'gradual')
  assert.equal(sanitizeSettings({ toolsPace: 'all' })?.toolsPace, 'all')
  assert.equal(sanitizeSettings({ toolsPace: 'fast' })?.toolsPace, undefined)
})

const msg = (kind: string, key = kind) => ({ kind, key }) as unknown as TodayMessage

test('« Doucement »: the day brings the soft words and first steps only, one at a time', () => {
  const all: TodayMessages = { items: [msg('lead', 'lead:a'), msg('weekly', 'weekly:x'), msg('yesterday', 'yesterday:d'), msg('rest', 'rest:d'), msg('trial')], count: 4 }
  assert.deepEqual(pacedMessages(all, 'all'), all)
  const calm = pacedMessages(all, 'gradual')
  assert.deepEqual(calm.items.map((m) => m.kind), ['yesterday', 'trial'])
  assert.equal(calm.count, 1)
  // Only readings of the notes: nothing is brought, the trial's week stays.
  const readings: TodayMessages = { items: [msg('lead', 'lead:a'), msg('month', 'month:m'), msg('trial')], count: 2 }
  assert.deepEqual(pacedMessages(readings, 'gradual'), { items: [msg('trial')], count: 0 })
  // The invitation to add questions gets through: it offers what the setup left for later (it waits for the first week itself).
  const invite: TodayMessages = { items: [msg('lead', 'lead:a'), msg('invite')], count: 2 }
  assert.deepEqual(pacedMessages(invite, 'gradual').items.map((m) => m.kind), ['invite'])
  // A hard day stays as it is.
  const quiet: TodayMessages = { items: [], count: 0, quiet: true }
  assert.equal(pacedMessages(quiet, 'gradual'), quiet)
})

test('every kind « Doucement » keeps is a kind the day can bring', () => {
  for (const k of GRADUAL_KINDS) assert.ok(['yesterday', 'reminder', 'firstStep', 'firstWeek', 'tool', 'invite', 'rest', 'calm'].includes(k))
  assert.ok(!GRADUAL_KINDS.includes('lead'))
})

const T = '2026-12-13'
const gradual = (o: Partial<Parameters<typeof dueTool>[0]> = {}) => dueTool({ pace: 'gradual', loggedDays: 0, today: T, later: undefined, ...o })

test('« Doucement » brings sharing after 10 days, what helps after 21; « Tous maintenant » nothing', () => {
  assert.equal(gradual({ loggedDays: SHARE_FROM_DAYS - 1 }), null)
  assert.equal(gradual({ loggedDays: SHARE_FROM_DAYS }), 'share')
  assert.equal(dueTool({ pace: 'all', loggedDays: 30, today: T, later: undefined }), null)
  // Sharing taken more than a week ago: what helps comes once the journal has 21 days.
  const shared = markDone(undefined, 'tool:share', '2026-12-01')
  assert.equal(gradual({ loggedDays: LEADS_FROM_DAYS - 1, later: shared }), null)
  assert.equal(gradual({ loggedDays: LEADS_FROM_DAYS, later: shared }), 'leads')
  // The report is not paced: an appointment has its row « À ne pas oublier » for everyone, so it is never offered twice.
  assert.deepEqual(PACED_TOOLS, ['share', 'leads'])
})

test('never two in the same week, and « Plus tard » twice sets a tool aside for good', () => {
  const justShared = markDone(undefined, 'tool:share', '2026-12-10')
  assert.equal(gradual({ loggedDays: 30, later: justShared }), null)
  assert.equal(gradual({ loggedDays: 30, later: justShared, today: `2026-12-${10 + PACE_GAP_DAYS}` }), 'leads')
  const once = postpone(undefined, 'tool:share', '2026-12-10')
  assert.equal(gradual({ loggedDays: 30, later: once }), null)
  assert.equal(gradual({ loggedDays: 30, later: once, today: '2026-12-17' }), 'share')
  const twice = postpone(once, 'tool:share', '2026-12-17')
  assert.equal(gradual({ loggedDays: 30, later: twice, today: '2026-12-25' }), 'leads')
})

test('what helps, once taken, lets the readings of the notes back into the day, still one at a time', () => {
  const all: TodayMessages = { items: [msg('lead', 'lead:a'), msg('weekly', 'weekly:x')], count: 2 }
  assert.equal(pacedMessages(all, 'gradual').count, 0)
  const taken = reachedTools(markDone(undefined, 'tool:leads', T))
  assert.deepEqual(taken, ['leads'])
  assert.deepEqual(pacedMessages(all, 'gradual', taken), { items: [msg('lead', 'lead:a')], count: 1 })
})

test('« Ce qui vient ensuite » says what is there, what is offered today and the days still to come', () => {
  const later = markDone(undefined, 'tool:share', '2026-12-01')
  assert.deepEqual(toolSteps({ loggedDays: 15, today: T, later, due: null }), [
    { tool: 'share', state: 'taken' },
    { tool: 'leads', state: 'waiting', daysLeft: LEADS_FROM_DAYS - 15 },
  ])
  assert.equal(toolSteps({ loggedDays: 25, today: T, later, due: 'leads' })[1]?.state, 'now')
})

test('a backup keeps the day a message was acted on', () => {
  const seen = sanitizeSettings({ leadsSeen: { trends: [], declined: [], later: { 'tool:share': { count: 0, done: true, on: '2026-12-01' }, x: { count: 1, on: 'nope' } } } })?.leadsSeen?.later
  assert.equal(seen?.['tool:share']?.on, '2026-12-01')
  assert.equal(seen?.x?.on, undefined)
})
