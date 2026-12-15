// Makes the flyers' QR codes, one per language, to the presentation page (/OUCH/info/, see vite.info.config.ts).
// The language is in the address, so an English flyer opens the English page whatever the phone's language.
//   node communication/flyer-plaquette-patients/qr.mjs
import { encode } from 'uqr'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
for (const lang of ['fr', 'en']) {
  const { data, size } = encode(`https://maxauvy.github.io/OUCH/info/?lang=${lang}`, { ecc: 'M', border: 0 })
  const cells = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  writeFileSync(join(here, 'assets', `qr-info.${lang}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#14212b" d="${cells}"/></svg>`)
  console.log(`assets/qr-info.${lang}.svg`, `${size}×${size}`)
}
