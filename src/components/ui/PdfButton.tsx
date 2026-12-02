import { useSyncExternalStore, type CSSProperties } from 'react'
import { IconFileTypePdf } from '@tabler/icons-react'
import { format, useLanguage, useTranslation } from '../../i18n'
import type { PdfProgressStore } from '../../lib/pdfProgress'

/**
 * The button that makes a PDF. While the file is made it fills up, page by page, and says which page it is on, so a
 * wait of a few seconds on a phone doesn't look like a freeze. Before the pages are counted, or for a single page, it says `busyLabel`.
 */
export function PdfButton({
  label,
  busyLabel,
  busy,
  progress,
  disabled,
  onClick,
  describedBy,
}: {
  label: string
  busyLabel: string
  busy: boolean
  progress: PdfProgressStore
  disabled?: boolean
  onClick: () => void
  describedBy?: string
}) {
  const t = useTranslation()
  const language = useLanguage()
  const now = useSyncExternalStore(progress.subscribe, progress.get)
  const counted = busy && now != null && now.total > 1 ? now : null
  // The page being made counts: « Page 3 sur 6 » is half full, and the last page fills the button.
  const n = counted ? Math.min(counted.done + 1, counted.total) : 0
  const text = counted ? format(t.pdf.progress, { n, total: counted.total }, language) : busy ? busyLabel : label
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-describedby={describedBy}
      className={counted ? 'btn-primary btn-progress w-full' : 'btn-primary w-full'}
      style={counted ? ({ '--progress': `${(n / counted.total) * 100}%` } as CSSProperties) : undefined}
    >
      <IconFileTypePdf size={18} aria-hidden />
      <span className="tabular-nums">{text}</span>
    </button>
  )
}
