import { useEffect, useRef, useState } from 'react'
import { buildImagePdf } from '../lib/pdf'
import { capturePages, preparePageCapture } from '../lib/capturePages'
import { usePdfProgress } from '../lib/pdfProgress'
import { sharePdf } from '../lib/sharePdf'
import { addCover } from '../lib/addCover'

/**
 * A PDF made from a copy of the paper sheet laid out out of sight, only while it is being made:
 * render the copy with `captureRef` while `capturing`, and call `start` from the button.
 * `title` ("title date") is the PDF's title and the page's while it is open; `fileName` the file's name.
 * `start(cover)`: `cover`, when given, fetches a page put in front of the PDF; when it can't be had, the PDF goes out without it and
 * `coverMissing` says so.
 */
export function usePaperPdf(title: string, fileName: string, shareTitle: string) {
  const captureRef = useRef<HTMLDivElement>(null)
  const [capturing, setCapturing] = useState(false)
  const [failed, setFailed] = useState(false)
  const [coverMissing, setCoverMissing] = useState(false)
  const coverRef = useRef<(() => Promise<ArrayBuffer | null>) | undefined>(undefined)
  const progress = usePdfProgress()

  // The tool that makes the PDF is fetched while the person reads the page.
  useEffect(preparePageCapture, [])

  // Browsers name the PDF saved from the print dialog after the page title.
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])

  useEffect(() => {
    if (!capturing) return
    let live = true
    void (async () => {
      try {
        await document.fonts?.ready
        await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
        if (!captureRef.current) return
        const coverBytes = coverRef.current?.()
        const extra = coverBytes ? 1 : 0
        const pages = await capturePages(captureRef.current, { onPage: (done, total) => live && progress.set({ done, total: total + extra }) })
        let blob = buildImagePdf(pages, title)
        const front = coverBytes && (await coverBytes)
        if (coverBytes && !front && live) setCoverMissing(true)
        if (front) blob = await addCover(blob, front)
        if (live) progress.set({ done: pages.length + extra, total: pages.length + extra })
        await sharePdf(blob, fileName, shareTitle)
      } catch (e) {
        console.error(e)
        if (live) setFailed(true)
      } finally {
        if (live) {
          setCapturing(false)
          progress.set(null)
        }
      }
    })()
    return () => {
      live = false
    }
  }, [capturing, title, fileName, shareTitle, progress])

  const start = (cover?: () => Promise<ArrayBuffer | null>) => {
    coverRef.current = cover
    setFailed(false)
    setCoverMissing(false)
    setCapturing(true)
  }
  return { captureRef, capturing, progress, failed, coverMissing, start }
}
