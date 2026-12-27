// Screen check of the built app, in the demo, on a 375 px phone: every tab, in French and in English, with the text at its normal
// size and at 200 % (what someone with poor sight sets on their phone). Two things fail it:
//   - the page is wider than the screen (it then slides sideways under the finger);
//   - a word is cut over two lines (« raconté / e », « 1 / 0 »): a box too narrow for its words, which the text squeezes into.
// Then on a computer (1440 px and 1100 px wide): the four tabs on two columns, under the same two rules, and the menu on the left (from
// 1200 px) beside the page, not over it.
// A screenshot of each screen is kept in test-results/screens/ for a look by eye; the CI keeps them with the run.
//
//   npm run build && npm run test:screen
//
// Not in `npm test`: it needs the build and a browser (`npx playwright install chromium`).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const out = join(root, 'test-results', 'screens')
const PORT = 4317
const BASE = `http://localhost:${PORT}/OUCH/`
const SCALES = [100, 200]
const TABS = {
  fr: { skip: 'Passer la visite', tabs: ['Aujourd’hui', 'Journal', 'Soulager', 'Consultations'] },
  en: { skip: 'Skip the tour', tabs: ['Today', 'Journal', 'Relief', 'Appointments'] },
}

let server
let browser

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`vite preview did not answer on ${BASE}`)
}

before(async () => {
  assert.ok(existsSync(join(root, 'dist', 'index.html')), 'Build the app first: npm run build')
  mkdirSync(out, { recursive: true })
  // --bypass-lock: a preview the developer already has open for this project must not stop the check's own.
  server = spawn('npx', ['vite', 'preview', '--base', '/OUCH/', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: root, stdio: 'ignore' })
  await waitForServer()
  browser = await chromium.launch()
})

after(async () => {
  await browser?.close()
  server?.kill()
})

/** In the page: what is wrong with the layout as it stands. */
function layoutProblems() {
  const problems = []
  if (document.documentElement.scrollWidth > window.innerWidth + 1) {
    problems.push(`page ${document.documentElement.scrollWidth} px wide for a ${window.innerWidth} px screen`)
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement
    if (!el || !el.getClientRects().length || el.closest('[aria-hidden="true"][inert], script, style')) continue
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none') continue
    // Words as the browser may break them: only at plain spaces (a no-break space keeps « 10 : » whole). A hyphen, a slash or a dash
    // is a normal place to break.
    for (const m of node.textContent.matchAll(/[^ \t\n]+/g)) {
      const word = m[0]
      if (word.length < 2 || /[-/–—‐]/.test(word)) continue
      range.setStart(node, m.index)
      range.setEnd(node, m.index + word.length)
      const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
      if (tops.size > 1) {
        const where = el.getAttribute('aria-label') || el.closest('[aria-label]')?.getAttribute('aria-label') || el.tagName.toLowerCase()
        problems.push(`« ${word} » cut over ${tops.size} lines (${where}: « ${node.textContent.trim().slice(0, 60)} »)`)
      }
    }
  }
  return problems
}

for (const lang of ['fr', 'en']) {
  test(`${lang}: every tab fits a 375 px screen without cutting words, at 100 % and 200 % text`, async () => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      deviceScaleFactor: 2,
      locale: lang === 'fr' ? 'fr-FR' : 'en-US',
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    })
    const page = await context.newPage()
    await page.goto(`${BASE}?demo=${lang}`)
    await page.getByRole('button', { name: TABS[lang].skip }).click({ timeout: 8000 }).catch(() => {})
    const found = []
    for (const tab of TABS[lang].tabs) {
      await page.getByRole('navigation').getByRole('button', { name: new RegExp(`^${tab}`) }).first().click() // The name may go on (« Journal, nouvelle piste »).
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(600)
      for (const scale of SCALES) {
        await page.evaluate((s) => {
          document.documentElement.style.fontSize = s === 100 ? '' : `${s}%`
          window.scrollTo(0, 0)
        }, scale)
        await page.waitForTimeout(300)
        const name = `${lang}-${tab.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}-${scale}`
        await page.screenshot({ path: join(out, `${name}.png`), fullPage: true })
        for (const p of await page.evaluate(layoutProblems)) found.push(`${tab} at ${scale} %: ${p}`)
      }
      await page.evaluate(() => (document.documentElement.style.fontSize = ''))
    }
    await context.close()
    assert.deepEqual(found, [], `Layout problems (screenshots in test-results/screens/):\n${found.join('\n')}`)
  })
}

for (const width of [1440, 1100]) {
  test(`fr: every tab runs on two columns on a ${width} px screen`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, locale: 'fr-FR', reducedMotion: 'reduce', serviceWorkers: 'block' })
    const page = await context.newPage()
    await page.goto(`${BASE}?demo=fr`)
    await page.getByRole('button', { name: TABS.fr.skip }).click({ timeout: 8000 }).catch(() => {})
    const found = []
    for (const tab of TABS.fr.tabs) {
      await page.getByRole('navigation').getByRole('button', { name: new RegExp(`^${tab}`) }).first().click()
      await page.waitForLoadState('networkidle')
      await page.locator('.cols > .cols-b').waitFor({ state: 'visible' })
      await page.waitForTimeout(600)
      await page.screenshot({ path: join(out, `fr-${tab.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}-${width}px.png`), fullPage: true })
      for (const p of await page.evaluate(layoutProblems)) found.push(`${tab}: ${p}`)
      const at = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect()
        return { menu: box('nav > div').right, left: box('.cols > .cols-a'), right: box('.cols > .cols-b').left }
      })
      if (at.right < at.left.right) found.push(`${tab}: the two columns are not side by side`)
      if (width >= 1200 && at.menu > at.left.left) found.push(`${tab}: the menu covers the page`)
    }
    await context.close()
    assert.deepEqual(found, [], `Layout problems (screenshots in test-results/screens/):\n${found.join('\n')}`)
  })
}
