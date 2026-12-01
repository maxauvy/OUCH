// Run with `npm test`.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PDFDocument } from 'pdf-lib'
import { appendPdf } from '../src/lib/appendPdf.ts'
import { buildImagePdf } from '../src/lib/pdf.ts'

// A 1×1 white JPEG: enough for a page of the report as the app writes it.
const jpeg = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
  ),
  (c) => c.charCodeAt(0)
)

test('the « Lire un rapport » sheet goes after the report pages, which keep their title', async () => {
  const report = buildImagePdf([{ jpeg, width: 1, height: 1 }, { jpeg, width: 1, height: 1 }], 'Rapport 2026-12-01')
  for (const language of ['fr', 'en']) {
    const sheet = await readFile(new URL(`../public/soignants/lire-un-rapport.${language}.pdf`, import.meta.url))
    const merged = await PDFDocument.load(await (await appendPdf(report, sheet.buffer.slice(sheet.byteOffset, sheet.byteOffset + sheet.byteLength))).arrayBuffer())
    assert.equal(merged.getPageCount(), 3)
    assert.equal(merged.getTitle(), 'Rapport 2026-12-01')
    // The sheet is A4 too: same page size as the report's.
    const [a, c] = [merged.getPage(0).getSize(), merged.getPage(2).getSize()]
    assert.ok(Math.abs(a.width - c.width) < 1 && Math.abs(a.height - c.height) < 1)
  }
})
