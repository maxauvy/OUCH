// The weather card as an image: a PNG for the share sheet, a lighter WebP (or
// JPEG) for the image kept at Dropbox. The card is captured from the page, so
// it has to be rendered (on screen or off it) at its export size.

let titleFont: Promise<unknown> | null = null

/** The card's title face, fetched once something needs it. Call early so the preview has it too. */
export function loadCardTitleFont(): Promise<unknown> {
  titleFont ??= document.fonts.load('800 30px "Bricolage Grotesque Variable"').catch(() => undefined)
  return titleFont
}

/** The rules of index.css (Tailwind's reset) the card stands on: all the rest is written on its elements, in literal values. */
const RESET = '*,::before,::after{box-sizing:border-box;margin:0;padding:0;border:0 solid}svg{display:block;vertical-align:middle}strong{font-weight:bolder}'
/** What the card takes from the page around it without writing it. */
const INHERITED = ['font-size', 'font-weight', 'letter-spacing', 'font-feature-settings', '-webkit-font-smoothing', 'font-synthesis', 'text-rendering']

let fontCss: Promise<string> | null = null

/** The card's fonts, written into the image (it cannot fetch them). Read once per page load: they are the same for every card. */
function cardFontCss(node: HTMLElement): Promise<string> {
  fontCss ??= import('html-to-image')
    .then(({ getFontEmbedCSS }) => getFontEmbedCSS(node))
    .catch((e: unknown) => {
      fontCss = null
      throw e
    })
  return fontCss
}

/** An image that never answers fails after this long (ms), rather than holding every later one. */
const LOAD_TIMEOUT_MS = 10_000

async function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image()
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('the card did not load')), LOAD_TIMEOUT_MS)
    img.onload = () => {
      clearTimeout(timer)
      resolve()
    }
    img.onerror = () => {
      clearTimeout(timer)
      reject(new Error('the card could not be read'))
    }
    img.src = url
  })
  // One more frame lets Safari get the fonts ready. No frame comes while the app is hidden: a short wait instead.
  await Promise.race([
    img
      .decode()
      .catch(() => undefined)
      .then(() => new Promise((resolve) => requestAnimationFrame(resolve))),
    new Promise((resolve) => setTimeout(resolve, 300)),
  ])
  return img
}

/**
 * The card drawn on a canvas, twice its size, through an SVG. html-to-image does it for any page by writing every computed style on
 * every element: 2.9 MB of SVG for this card, most of it styles it does not need, which held a phone for a moment each time. The
 * card writes its own styles, so its elements are copied as they are: a tenth of that.
 */
async function drawCard(node: HTMLElement): Promise<HTMLCanvasElement> {
  const fonts = await cardFontCss(node)
  const width = node.offsetWidth
  const height = node.offsetHeight
  const copy = node.cloneNode(true) as HTMLElement
  const page = getComputedStyle(node)
  for (const name of INHERITED) copy.style.setProperty(name, page.getPropertyValue(name))
  // Read in pixels, it would be the same for every size of text: given back as a multiple of the font size, as the page has it.
  const line = parseFloat(page.lineHeight) / parseFloat(page.fontSize)
  if (line) copy.style.lineHeight = `${line}`
  const style = document.createElement('style')
  style.textContent = RESET + fonts
  copy.prepend(style)
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('width', `${width}`)
  svg.setAttribute('height', `${height}`)
  const frame = document.createElementNS(NS, 'foreignObject')
  frame.setAttribute('width', '100%')
  frame.setAttribute('height', '100%')
  frame.append(copy)
  svg.append(frame)
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`)
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no canvas')
  context.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

export async function cardToPng(node: HTMLElement): Promise<Blob> {
  const canvas = await drawnCard(node)
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!png) throw new Error('image encoding failed')
  return png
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
  await loadCardTitleFont()
  for (let tries = 1; ; tries++) {
    const canvas = await drawCard(node)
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
