// Takes the screenshots of the guide and the slides for health professionals (docs/presentation-soignants/img) from the app's demo mode
// (fictional data, French by default; --lang en for English, e.g. --out docs/guide-patients/img-en). Needs the app served
// (npm run dev -- --port 5180) and Playwright (npm i --no-save playwright).
//   node scripts/capture-presentation.mjs [--base http://localhost:5180] [--out DIR] [--lang fr|en] [--only today,trends]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const base = opt('base', 'http://localhost:5180')
const out = opt('out', join(root, 'docs', 'presentation-soignants', 'img'))
const only = opt('only', '') ? new Set(opt('only', '').split(',')) : null
const want = (k) => !only || only.has(k)
const lang = opt('lang', 'fr') === 'en' ? 'en' : 'fr'
// The labels the script clicks or looks for, in the app's two languages (the demo follows the browser's language).
const L = {
  fr: { skip: /Passer la visite/, fullForm: /Afficher le formulaire complet/, where: /Où as-tu mal/i, meds: /Médicaments pris|Mes médicaments/i, journal: /Journal/, trends: /Journal/, relief: /Soulager/, consultation: /Consultation/, d90: '90 j', zones: /Où ça fait mal/, treatments: /Ce que tes traitements ont donné/, compare: /Comparer deux périodes/, caresheet: /Fiche pour un soignant/, kids: /Mes enfants/, weather: /Météo du jour/, weatherSheet: /Partager ma météo/, plan: /Ouvrir mon plan/, breathe: /Respirer lentement/, gestures: /Voir et choisir mes gestes/, habits: /Mes habitudes/, leads: /Ce que tes notes racontent/, report: /Préparer le rapport/, gp: /Médecin traitant/, cetd: /Centre douleur/, prevMonth: 'Mois précédent', kine: /Pour ton kiné/, showTo: /Montrer à…/, showToStranger: /Quelqu’un qui ne te connaît pas/, showToPhysio: /Ton kiné/ },
  en: { skip: /Skip the tour/, fullForm: /Show the full form/, where: /Where does it hurt/i, meds: /Medications taken|My medications/i, journal: /Journal/, trends: /Journal/, relief: /Relief/, consultation: /Appointments/, d90: '90 d', zones: /Where it hurts/, treatments: /What your treatments did/, compare: /Compare two periods/, caresheet: /Sheet for a health professional/, kids: /My kids/, weather: /Today's weather/, weatherSheet: /Share my weather/, plan: /Open my plan/, breathe: /Breathe slowly/, gestures: /See and choose my moves/, habits: /My habits/, leads: /What your notes say/, report: /Prepare the report/, gp: /General practitioner/, cetd: /Pain clinic/, prevMonth: 'Previous month', kine: /For your physio/, showTo: /Show to…/, showToStranger: /Someone who does not know you/, showToPhysio: /Your physio/ },
}[lang]
mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())

async function open(viewport, { dpr = 2, path = '' } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, locale: lang === 'en' ? 'en-GB' : 'fr-FR', colorScheme: 'light' })
  const page = await ctx.newPage()
  await page.goto(`${base}/${path}?demo=${lang}`)
  await sleep(1800)
  await page.getByRole('button', { name: L.skip }).click({ timeout: 4000 }).catch(() => {})
  await sleep(1500)
  await unveil(page)
  await hideFixed(page, false)
  return { ctx, page }
}
// The floating "Mode démo" pill, what floats in at the top (and, when asked, the fixed tab bar) are kept out of the pictures.
const hideFixed = (page, withNav) =>
  page.evaluate((nav) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!/Mode démo|Demo mode/.test(n.textContent || '')) continue
      for (let el = n.parentElement; el && el !== document.body; el = el.parentElement) {
        if (getComputedStyle(el).position === 'fixed') { el.style.display = 'none'; break }
      }
    }
    // The demo's tag on the tab bar.
    document.querySelectorAll('[data-demo-pill]').forEach((el) => { el.style.display = 'none' })
    // The line that says one is exploring the demo: the documents already say their pictures come from it.
    document.querySelectorAll('[data-tour="demo-line"]').forEach((el) => { el.style.display = 'none' })
    // « Ton année » is a December and January tile that the demo shows all year round (early access): not what a document shows.
    document.querySelectorAll('[data-year-tile]').forEach((el) => { el.style.display = 'none' })
    // What floats in at the top once the page scrolls (the glass rounds, the period bar, the way back) is not the page itself.
    if (!document.getElementById('no-float')) document.head.insertAdjacentHTML('beforeend', '<style id="no-float">.float-in{display:none!important}</style>')
    if (nav) document.querySelectorAll('nav').forEach((el) => { if (getComputedStyle(el).position === 'fixed') el.style.display = 'none' })
  }, withNav)
// The visit and the sheets dim the page with a translucent layer: it must not end up as a grey veil in a picture.
const unveil = (page) =>
  page.evaluate(() => {
    document.querySelectorAll('body *').forEach((el) => {
      const cs = getComputedStyle(el)
      if (cs.position !== 'fixed') return
      const r = el.getBoundingClientRect()
      const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/)
      const a = m ? (m[1].split(',')[3] === undefined ? 1 : parseFloat(m[1].split(',')[3])) : 0
      if (a > 0 && a < 0.95 && r.width >= innerWidth - 2 && r.height >= innerHeight - 2) el.style.background = 'transparent'
      if (cs.backdropFilter && cs.backdropFilter !== 'none') el.style.backdropFilter = 'none'
    })
  })
const tab = async (page, name) => { await page.locator('nav').getByRole('button', { name }).click(); await sleep(1500); await unveil(page); await hideFixed(page, false) }
const top = (page) => page.evaluate(() => window.scrollTo(0, 0)).then(() => sleep(300))
// The curve lies under the journal's calendar: its period picker at the top of the picture, the curve below it.
const toCurve = async (page) => {
  await page.getByRole('radio', { name: L.d90 }).first().evaluate((e) => { e.closest('[role=radiogroup]').scrollIntoView({ block: 'start' }); window.scrollBy(0, -12) })
  await sleep(450)
}
const scrollToText = async (page, re, off = -16) => {
  const el = page.getByText(re).first()
  await el.evaluate((e, o) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, o) }, off)
  await sleep(450)
}
const KEEP_NAV = new Set(['today-1'])
const shot = async (page, name, opts = {}) => { if (!KEEP_NAV.has(name)) await hideFixed(page, true); await page.screenshot({ path: join(out, `${name}.png`), ...opts }) }

const PHONE = { width: 390, height: 844 }

// Every picture in its own try: a label that moved must not stop the others.
const step = async (key, fn) => {
  if (!want(key)) return
  try { await fn(); console.log('ok  ', key) } catch (e) { console.log('FAIL', key, String(e).split('\n')[0]) }
}

await step('today', async () => {
  const { ctx, page } = await open(PHONE)
  await top(page)
  await shot(page, 'today-1')
  await page.getByRole('button', { name: L.fullForm }).click().catch(() => {})
  await sleep(600)
  // Since 0.27 the parts after the pain are folded rows on Today: open the two the guide shows.
  const unfold = (re) => page.locator('button[aria-expanded="false"]', { hasText: re }).first().click({ timeout: 3000 }).then(() => sleep(500)).catch(() => {})
  await unfold(L.where)
  await scrollToText(page, L.where)
  await shot(page, 'today-zones')
  await unfold(L.meds)
  await scrollToText(page, L.meds, -70)
  await shot(page, 'today-meds')
  await ctx.close()
})

await step('journal', async () => {
  const { ctx, page } = await open(PHONE)
  await tab(page, L.journal)
  // Early in a month its calendar is mostly empty: the month before shows what a month looks like.
  if (new Date().getDate() < 15) { await page.getByRole('button', { name: L.prevMonth }).click(); await sleep(800) }
  await top(page)
  await shot(page, 'journal')
  await ctx.close()
})

await step('trends', async () => {
  const { ctx, page } = await open(PHONE)
  await tab(page, L.trends)
  await page.getByRole('radio', { name: L.d90 }).click().catch(() => {})
  await sleep(900)
  await toCurve(page)
  // Since 0.28 « Ce qui ressort » sits under the period picker: the curve's card goes at the top of trends-1.
  // scrollIntoView keeps the page's scroll padding (room for the floating top): go to the card's own top instead.
  await page.locator('[data-tour="trends-chart"]').first().evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 12))
  await sleep(450)
  await shot(page, 'trends-1')
  await ctx.close()
})

await step('soulager', async () => {
  const { ctx, page } = await open(PHONE)
  await tab(page, L.relief)
  await top(page)
  await shot(page, 'soulager')
  await ctx.close()
})

await step('consultation', async () => {
  const { ctx, page } = await open(PHONE)
  await tab(page, L.consultation)
  await top(page)
  await shot(page, 'consultation')
  await ctx.close()
})

// A sub-page opened from a row of the Journal / Consultations / Today, then the page itself (full height) and its top.
const sub = (key, tabName, rowRe, file) =>
  step(key, async () => {
    const { ctx, page } = await open(PHONE)
    if (tabName) await tab(page, tabName)
    // The floating tab bar can cover the row once it is scrolled into view: out of the way first.
    await hideFixed(page, true)
    // A row, or since 0.28 a row then a line of the sheet it opens (« Montrer à… » › « Ton kiné »).
    const [row, inSheet] = Array.isArray(rowRe) ? rowRe : [rowRe]
    await page.getByRole('button', { name: row }).first().click()
    if (inSheet) { await sleep(800); await page.getByRole('dialog').getByRole('button', { name: inSheet }).first().click() }
    await sleep(1500)
    await unveil(page)
    await hideFixed(page, true)
    await top(page)
    await page.screenshot({ path: join(out, `${file}.png`) })
    await ctx.close()
  })
await sub('zones', L.trends, L.zones, 'zones')
await sub('treatments', L.trends, L.treatments, 'treatments')
await sub('compare', L.trends, L.compare, 'compare')
await sub('caresheet', L.consultation, [L.showTo, L.showToStranger], 'caresheet')
await sub('kids', null, L.kids, 'kids')
await sub('kine', L.consultation, [L.showTo, L.showToPhysio], 'kine')
// « Tes exercices du kiné », the evening card in the day's form (the demo follows a physio series).
await step('kinecard', async () => {
  const { ctx, page } = await open(PHONE)
  await hideFixed(page, true)
  await page.locator('#physio-card').evaluate((e) => { e.scrollIntoView({ block: 'end' }); window.scrollBy(0, 24) })
  await sleep(600)
  await shot(page, 'kine-card')
  await ctx.close()
})
// The weather sheet slides over the page and dims it: only the sheet is photographed, on white.
await step('weather', async () => {
  const { ctx, page } = await open(PHONE)
  await hideFixed(page, true)
  await page.getByRole('button', { name: L.weather }).first().click()
  await sleep(1500)
  await unveil(page)
  const box = await page.evaluate((src) => {
    const re = new RegExp(src)
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!re.test(n.textContent || '')) continue
      for (let el = n.parentElement; el; el = el.parentElement) {
        if (parseFloat(getComputedStyle(el).borderTopLeftRadius) > 8) {
          // The sheet is the rounded panel; its siblings (the dimming layer) go.
          for (let up = el; up && up !== document.body; up = up.parentElement) {
            ;[...(up.parentElement ? up.parentElement.children : [])].forEach((sib) => { if (sib !== up && sib.tagName !== 'SCRIPT') sib.style.visibility = 'hidden' })
          }
          document.documentElement.style.background = '#fff'; document.body.style.background = '#fff'
          const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }
        }
      }
    }
    return null
  }, L.weatherSheet.source)
  if (!box) throw new Error('sheet not found')
  await page.screenshot({ path: join(out, 'weather.png'), clip: box })
  await ctx.close()
})
await sub('plan', L.relief, L.plan, 'plan')
await sub('breathing', L.relief, L.breathe, 'breathing')
await sub('gestures', L.relief, L.gestures, 'gestures')

await step('lead', async () => {
  const { ctx, page } = await open({ width: 390, height: 1400 }, { dpr: 3 })
  await tab(page, L.trends)
  await page.getByRole('button', { name: L.habits }).click()
  await sleep(1300)
  await hideFixed(page, true)
  const card = page.locator('main').getByText(L.leads).first().locator('xpath=ancestor::*[contains(@class,"rounded")][1]')
  await card.scrollIntoViewIfNeeded()
  await sleep(300)
  await card.screenshot({ path: join(out, 'lead.png') })
  await ctx.close()
})

// The two reports (A4 pages, 1100 px wide window): every page, one picture each.
await step('report', async () => {
  for (const [slug, label] of [['gp', L.gp], ['cetd', L.cetd]]) {
    const { ctx, page } = await open({ width: 1100, height: 1400 })
    await tab(page, L.consultation)
    await page.getByRole('button', { name: L.report }).click()
    await sleep(2200)
    await page.getByRole('radio', { name: label }).click()
    const d = new Date(); d.setDate(d.getDate() - 31)
    await page.locator('input[type=date]').first().fill(d.toISOString().slice(0, 10))
    await sleep(4500)
    await hideFixed(page, true)
    const pages = page.locator('.report-page:visible')
    const n = await pages.count()
    const wanted = slug === 'gp' ? [0] : [0, 1, 4] // the pages the guide and the slides show
    for (const i of wanted.filter((k) => k < n)) {
      await pages.nth(i).scrollIntoViewIfNeeded()
      await sleep(250)
      await pages.nth(i).screenshot({ path: join(out, `report-${slug}-${i + 1}.png`) })
    }
    console.log('     ', slug, n, 'pages')
    await ctx.close()
  }
})

await browser.close()
console.log('captures in', out)
