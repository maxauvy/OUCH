// The weather card as an image: a PNG for the share sheet, a lighter WebP (or
// JPEG) for the image kept at Dropbox. The card is captured from the page, so
// it has to be rendered (on screen or off it) at its export size.

let titleFont: Promise<unknown> | null = null

/** The card's title face, fetched once something needs it. Call early so the preview has it too. */
export function loadCardTitleFont(): Promise<unknown> {
  titleFont ??= document.fonts.load('800 30px "Bricolage Grotesque Variable"').catch(() => undefined)
  return titleFont
}

export async function cardToPng(node: HTMLElement): Promise<Blob> {
  const { toPng } = await import('html-to-image')
  await loadCardTitleFont()
  const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true })
  const res = await fetch(dataUrl)
  return res.blob()
}

/** Quality of the image kept at Dropbox: text and icons stay sharp, about 50 kB in WebP and 110-160 kB in JPEG against 300-380 kB in PNG. */
const LIGHT_QUALITY = 0.85

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, LIGHT_QUALITY))
}

let writesWebp: boolean | null = null

/** Whether the browser can write WebP, asked once of a tiny canvas. Safari cannot: it gives a PNG instead, and encodes on the
 * page's thread, so trying WebP first there made a large PNG for nothing, holding the page about 100 ms on a Mac, more on a phone. */
function canWriteWebp(): boolean {
  if (writesWebp === null) {
    const probe = document.createElement('canvas')
    probe.width = probe.height = 1
    writesWebp = probe.toDataURL('image/webp').startsWith('data:image/webp')
  }
  return writesWebp
}

/** Whether pixels (RGBA, as getImageData gives them) are mostly see-through. The card is opaque from edge to edge (its sky
 * and its surface), so a capture that is mostly transparent is one the browser drew nothing into. */
export function mostlyTransparent(rgba: ArrayLike<number>): boolean {
  let clear = 0
  const pixels = Math.floor(rgba.length / 4)
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 10) clear++
  return pixels === 0 || clear > pixels / 2
}

/** Whether the capture came out empty, read on a small copy so as not to read millions of pixels on a phone. */
function drewNothing(canvas: HTMLCanvasElement): boolean {
  const probe = document.createElement('canvas')
  probe.width = 24
  probe.height = 36
  const context = probe.getContext('2d')
  if (!context) return false
  context.drawImage(canvas, 0, 0, probe.width, probe.height)
  try {
    return mostlyTransparent(context.getImageData(0, 0, probe.width, probe.height).data)
  } catch {
    return false
  }
}

/** Tries before giving up on an empty capture. */
const CAPTURE_TRIES = 3

/** The card drawn on a canvas. Safari sometimes draws the page into an image before what it holds is ready, and the
 * canvas comes out empty: in JPEG, the format Safari writes, an empty canvas is a black rectangle, and that was what
 * OUCH Duo showed. An empty capture is made again; still empty, nothing is sent, and the relative keeps the last image. */
async function drawnCard(node: HTMLElement): Promise<HTMLCanvasElement> {
  const { toCanvas } = await import('html-to-image')
  await loadCardTitleFont()
  for (let tries = 1; ; tries++) {
    const canvas = await toCanvas(node, { pixelRatio: 2, cacheBust: true })
    if (!drewNothing(canvas)) return canvas
    if (tries === CAPTURE_TRIES) throw new Error('the card came out empty')
    await new Promise((resolve) => setTimeout(resolve, 150 * tries))
  }
}

/** The canvas on white: JPEG has no transparency and would turn any see-through pixel black. */
function onWhite(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const flat = document.createElement('canvas')
  flat.width = canvas.width
  flat.height = canvas.height
  const context = flat.getContext('2d')
  if (!context) return canvas
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, flat.width, flat.height)
  context.drawImage(canvas, 0, 0)
  return flat
}

/** The card as a light image for the day's image at Dropbox: WebP, or JPEG
 * where the browser cannot write WebP (Safari). */
export async function cardToLightImage(node: HTMLElement): Promise<Blob> {
  const canvas = await drawnCard(node)
  if (canWriteWebp()) {
    const webp = await encode(canvas, 'image/webp')
    if (webp?.type === 'image/webp') return webp
  }
  const jpeg = await encode(onWhite(canvas), 'image/jpeg')
  if (!jpeg) throw new Error('image encoding failed')
  return jpeg
}
