// Run with `npm test`.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PDFDocument, PDFName } from 'pdf-lib'
import { addCover } from '../src/lib/addCover.ts'
import { buildImagePdf } from '../src/lib/pdf.ts'

// A 1×1 white JPEG: enough for a page of the report as the app writes it.
const jpeg = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
  ),
  (c) => c.charCodeAt(0)
)

test('the cover goes before the report pages, which keep their title', async () => {
  const report = buildImagePdf([{ jpeg, width: 1, height: 1 }, { jpeg, width: 1, height: 1 }], 'Rapport 2026-12-01')
  for (const language of ['fr', 'en']) {
    const cover = await readFile(new URL(`../public/soignants/couverture-rapport.${language}.pdf`, import.meta.url))
    const merged = await PDFDocument.load(await (await addCover(report, cover.buffer.slice(cover.byteOffset, cover.byteOffset + cover.byteLength))).arrayBuffer())
    assert.equal(merged.getPageCount(), 3)
    assert.equal(merged.getTitle(), 'Rapport 2026-12-01')
    // The cover first, with its text (fonts); then the report's pages, images only. All A4.
    const hasText = (i: number) => !!merged.getPage(i).node.Resources()?.get(PDFName.of('Font'))
    assert.deepEqual([0, 1, 2].map(hasText), [true, false, false])
    const [a, c] = [merged.getPage(0).getSize(), merged.getPage(2).getSize()]
    assert.ok(Math.abs(a.width - c.width) < 1 && Math.abs(a.height - c.height) < 1)
  }
})
