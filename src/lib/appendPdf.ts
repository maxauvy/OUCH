// Puts the pages of one PDF after those of another: the doctor report gets
// the one-page « Lire un rapport » sheet (public/soignants/) at its end, so a
// doctor who meets OUCH for the first time has the key in the same file.
// pdf-lib is loaded only here, when the sheet is asked for.

/** `base` with every page of `extra` after its own; `base`'s title and other metadata are kept. */
export async function appendPdf(base: Blob, extra: ArrayBuffer): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib')
  const [doc, added] = await Promise.all([
    PDFDocument.load(await base.arrayBuffer(), { updateMetadata: false }),
    PDFDocument.load(extra, { updateMetadata: false }),
  ])
  for (const page of await doc.copyPages(added, added.getPageIndices())) doc.addPage(page)
  return new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' })
}
