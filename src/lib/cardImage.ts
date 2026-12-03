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

/** The card as a light image for the day's image at Dropbox: WebP, or JPEG
 * where the browser cannot write WebP (Safari). */
export async function cardToLightImage(node: HTMLElement): Promise<Blob> {
  const { toCanvas } = await import('html-to-image')
  await loadCardTitleFont()
  const canvas = await toCanvas(node, { pixelRatio: 2, cacheBust: true })
  if (canWriteWebp()) {
    const webp = await encode(canvas, 'image/webp')
    if (webp?.type === 'image/webp') return webp
  }
  const jpeg = await encode(canvas, 'image/jpeg')
  if (!jpeg) throw new Error('image encoding failed')
  return jpeg
}
