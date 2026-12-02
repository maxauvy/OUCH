// Makes the launch screens iOS shows when the installed app starts (public/launch/, apple-touch-startup-image in
// index.html): the lock's sky and the logo where the lock draws it, so that the lock, or the day's page, comes onto the
// same picture instead of a plain page. Drawn from the real lock screen, one picture per iPhone screen, light and dark.
// Needs the app served (npm run dev -- --port 5180) and Playwright (npm i --no-save playwright); sharp is a dependency.
//   node scripts/build-launch-images.mjs [--base http://localhost:5180]
// iOS reads these pictures when the app is added to the Home Screen: an app already there may keep its old one.
import { chromium } from 'playwright'
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLock } from '../src/lib/pinLock.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'http://localhost:5180'
const out = join(root, 'public/launch')

// Screens in points, their pixel ratio, the status bar's height and the home indicator's (the safe areas). The installed
// app draws under the status bar (viewport-fit=cover) and starts its content 28px below it (index.css, --root-pad-top):
// the lock is drawn here with the same numbers, since a desktop browser has no safe areas. Several iPhones share a screen.
const SCREENS = [
  { w: 440, h: 956, r: 3, top: 62, bottom: 34 }, // 16 Pro Max, 17 Pro Max
  { w: 420, h: 912, r: 3, top: 62, bottom: 34 }, // Air
  { w: 402, h: 874, r: 3, top: 62, bottom: 34 }, // 16 Pro, 17, 17 Pro
  { w: 430, h: 932, r: 3, top: 59, bottom: 34 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { w: 393, h: 852, r: 3, top: 59, bottom: 34 }, // 14 Pro, 15, 15 Pro, 16
  { w: 428, h: 926, r: 3, top: 47, bottom: 34 }, // 12 Pro Max, 13 Pro Max, 14 Plus
  { w: 390, h: 844, r: 3, top: 47, bottom: 34 }, // 12, 12 Pro, 13, 13 Pro, 14, 16e
  { w: 375, h: 812, r: 3, top: 47, bottom: 34 }, // X, XS, 11 Pro, 12 mini, 13 mini
  { w: 414, h: 896, r: 3, top: 44, bottom: 34 }, // XS Max, 11 Pro Max
  { w: 414, h: 896, r: 2, top: 48, bottom: 34 }, // XR, 11
  { w: 414, h: 736, r: 3, top: 20, bottom: 0 }, // 6s Plus, 7 Plus, 8 Plus
  { w: 375, h: 667, r: 2, top: 20, bottom: 0 }, // SE 2nd and 3rd generation, 8
]

const lock = JSON.stringify(await createLock('0000'))
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const links = []
for (const s of SCREENS) {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.r, colorScheme: scheme, locale: 'fr-FR' })
    const page = await ctx.newPage()
    await page.addInitScript((value) => localStorage.setItem('ouch:pin-lock', value), lock)
    await page.goto(base)
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    await page.evaluate(() => document.fonts.ready)
    // Only the sky and the logo: the rest of the lock comes with the app.
    await page.evaluate(async ({ top, bottom }) => {
      const box = document.querySelector('[role=dialog]')
      // The iPhone's safe areas, where the lock reads env(): its sky starts below the status bar, its keys above the home indicator.
      document.documentElement.style.setProperty('--root-pad-top', `${top + 28}px`)
      box.setAttribute('style', box.getAttribute('style').replaceAll('env(safe-area-inset-top, 0px)', `${top}px`).replaceAll('env(safe-area-inset-bottom)', `${bottom}px`))
      for (const el of box.querySelectorAll('*')) el.style.visibility = 'hidden'
      const logo = box.querySelector('svg, img').closest('span') ?? box.querySelector('svg, img')
      for (const el of [logo, ...logo.querySelectorAll('*')]) el.style.visibility = 'visible'
      await new Promise((r) => setTimeout(r, 300))
    }, s)
    const shot = await page.screenshot()
    await ctx.close()
    const name = `launch-${s.w}x${s.h}@${s.r}${scheme === 'dark' ? '-dark' : ''}.png`
    await sharp(shot).png({ compressionLevel: 9 }).toFile(join(out, name))
    const media = `(device-width: ${s.w}px) and (device-height: ${s.h}px) and (-webkit-device-pixel-ratio: ${s.r}) and (orientation: portrait)${scheme === 'dark' ? ' and (prefers-color-scheme: dark)' : ''}`
    links.push(`    <link rel="apple-touch-startup-image" media="${media}" href="/launch/${name}" />`)
    console.log(name)
  }
}
await browser.close()

// The links go between the two markers of index.html, replaced at each run. Light first: the dark one, listed after, wins in dark mode.
const html = join(root, 'index.html')
const start = '    <!-- launch screens: scripts/build-launch-images.mjs -->'
const end = '    <!-- /launch screens -->'
const text = readFileSync(html, 'utf8')
const block = [start, ...links.filter((l) => !l.includes('-dark')), ...links.filter((l) => l.includes('-dark')), end].join('\n')
writeFileSync(html, text.includes(start) ? text.replace(new RegExp(`${start}[\\s\\S]*?${end}`), block) : text.replace('  </head>', `${block}\n  </head>`))
