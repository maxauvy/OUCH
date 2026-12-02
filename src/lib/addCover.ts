// Puts one PDF in front of another: the doctor report gets its one-page cover
// (public/soignants/couverture-rapport.*.pdf) as its first page, so a doctor
// who meets OUCH for the first time reads what it is before the figures.
// pdf-lib is loaded only here, when the cover is asked for.

/** `report` with every page of `cover` before its own; `report`'s title and other metadata are kept. */
/** Loads the PDF tool ahead of time, so the first PDF with a cover doesn't wait for it. */
export function prepareCover() {
  void import('pdf-lib')
}

export async function addCover(report: Blob, cover: ArrayBuffer): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib')
  const [doc, added] = await Promise.all([
    PDFDocument.load(await report.arrayBuffer(), { updateMetadata: false }),
    PDFDocument.load(cover, { updateMetadata: false }),
  ])
  const pages = await doc.copyPages(added, added.getPageIndices())
  pages.forEach((page, i) => doc.insertPage(i, page))
  return new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' })
}
