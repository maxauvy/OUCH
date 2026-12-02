import type { PdfImage } from './pdf'

/** Loads the tool that turns pages into images ahead of time, so the first PDF doesn't wait for it. */
export function preparePageCapture() {
  void import('html-to-image')
}

/** The pages of a preview as JPEGs, at twice the A4 size in CSS pixels (about
 * 190 dpi once printed). `skip` leaves out what belongs to the screen only
 * (a prompt to fill something in), so it is not part of the file. `onPage` is
 * told before each page how many are done, out of how many. */
export async function capturePages(
  container: HTMLElement,
  { skip, onPage }: { skip?: (node: HTMLElement) => boolean; onPage?: (done: number, total: number) => void } = {}
): Promise<PdfImage[]> {
  const { toCanvas } = await import('html-to-image')
  const pages = Array.from(container.querySelectorAll<HTMLElement>('.report-page'))
  const images: PdfImage[] = []
  for (const page of pages) {
    onPage?.(images.length, pages.length)
    // Turning a page into an image keeps the browser busy: let it draw the screen once in between, or the progress shown never moves.
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
    const canvas = await toCanvas(page, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      // The preview's page shadow and spacing aren't part of the page.
      style: { boxShadow: 'none', margin: '0' },
      filter: skip ? (node) => !(node instanceof HTMLElement && skip(node)) : undefined,
    })
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG encoding failed'))), 'image/jpeg', 0.9)
    )
    images.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height })
  }
  return images
}
