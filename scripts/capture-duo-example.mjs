// Captures the weather card of the demo at 1.5x (630 px wide), French and English, for Duo's example image (src/duo/example.ts).
// Needs the app served in dev (npm run dev: it imports src/db to turn the flare off on the image) and Google Chrome:
//   node scripts/capture-duo-example.mjs [base] [out dir] [day]
//   cwebp -q 80 example-fr.png -o src/duo/assets/example-fr.webp   (and the same for en)
// It prints the top and bottom of each part of the card, to update EXAMPLE_SIZE, EXAMPLE_PARTS and EXAMPLE_FOCUS.
import { chromium } from 'playwright'
const [, , base = 'http://localhost:5173', out = '.', day = '2026-11-21T10:00:00'] = process.argv
const browser = await chromium.launch({ channel: 'chrome' })
for (const lang of ['fr', 'en']) {
  const ctx = await browser.newContext({ viewport: { width: 430, height: 900 }, deviceScaleFactor: 1.5, locale: lang === 'fr' ? 'fr-FR' : 'en-US', colorScheme: 'light' })
  const page = await ctx.newPage()
  await page.clock.setFixedTime(new Date(day))
  await page.goto(`${base}/?demo=${lang}`)
  await page.waitForTimeout(2500)
  const skip = page.getByRole('button', { name: lang === 'fr' ? /Passer la visite/ : /Skip the tour/ })
  if (await skip.count()) await skip.first().click()
  await page.waitForTimeout(500)
  // As the example always was: no flare on it (Duo's tour explains four parts, not the flare line).
  await page.evaluate(async () => (await import('/src/db/index.ts')).updateSettings({ flareOnImage: false }))
  await page.waitForTimeout(500)
  await page.getByText(lang === 'fr' ? 'Partager' : 'Share', { exact: true }).first().click()
  await page.waitForTimeout(600)
  await page.getByText(lang === 'fr' ? 'Météo du jour' : "Today's weather", { exact: true }).first().click()
  await page.waitForTimeout(2500)
  // A copy of the card alone over the page, at its real size: the sheet's header and its scaling stay out of the capture.
  await page.evaluate(() => {
    const c = document.querySelector('[role=img] > div > div').cloneNode(true)
    c.id = 'capture-card'
    Object.assign(c.style, { position: 'fixed', top: '0', left: '0', zIndex: '2147483647' })
    document.body.appendChild(c)
    // Hidden, not closed: the card stays mounted, so the logo's gradients (url(#…)) still resolve in the copy.
    for (const d of document.querySelectorAll('dialog[open]')) d.style.opacity = '0'
    document.getElementById('root').style.visibility = 'hidden'
  })
  const card = page.locator('#capture-card')
  await page.waitForTimeout(500)
  await card.screenshot({ path: `${out}/example-${lang}.png` })
  const parts = await page.evaluate(() => {
    const el = document.getElementById('capture-card')
    const top = el.getBoundingClientRect().top
    return { height: el.offsetHeight, kids: [...el.children].map((c) => [Math.round(c.getBoundingClientRect().top - top), Math.round(c.getBoundingClientRect().bottom - top), c.textContent.slice(0, 40)]) }
  })
  console.log(lang, JSON.stringify(parts))
  await ctx.close()
}
await browser.close()
