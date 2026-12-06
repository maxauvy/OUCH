// Puts one PDF in front of another: the doctor report gets its one-page cover
// (public/soignants/couverture-rapport.*.pdf) as its first page, so a doctor
// who meets OUCH for the first time reads what it is before the figures; the
// page for the physio gets its own (couverture-kine.*.pdf) the same way.
// pdf-lib is loaded only here, when the cover is asked for.
import type { Language } from '../i18n'

/** The covers there are, rebuilt by scripts/build-clinician-docs.sh into public/soignants/. */
export type CoverName = 'couverture-rapport' | 'couverture-kine'

const covers = new Map<string, Promise<ArrayBuffer | null>>()
/** A cover in the document's language; null when it can't be fetched (offline: the PDFs aren't precached).
 * Fetched as soon as the option is on, so the PDF doesn't wait for it, and kept; a failed fetch is tried again next time. */
export function fetchCover(name: CoverName, language: Language): Promise<ArrayBuffer | null> {
  const key = `${name}.${language}`
  let cover = covers.get(key)
  if (!cover) {
    cover = fetch(`${import.meta.env.BASE_URL}soignants/${key}.pdf`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null)
      .then((bytes) => {
        if (!bytes) covers.delete(key)
        return bytes
      })
    covers.set(key, cover)
  }
  return cover
}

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
