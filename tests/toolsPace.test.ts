import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_SETTINGS, type Settings } from '../src/db/types.ts'
import { sanitizeSettings } from '../src/lib/backupSanitize.ts'
import { PLACE_TOOLS, SWITCH_TOOLS, TOOL_GROUPS, setupPace, toolsByGroup, toolsPace } from '../src/lib/toolsPace.ts'
import en from '../src/i18n/locales/en.ts'
import fr from '../src/i18n/locales/fr.ts'

const base: Settings = { ...DEFAULT_SETTINGS, enabledFactors: ['fatigue'], suggestionsEnabled: false, cycleTrackingEnabled: false, kidsTabEnabled: false, physioTracking: false }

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
