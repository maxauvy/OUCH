import { useRef, useState, type ReactNode } from 'react'
import { IconCheck, IconChevronRight, type Icon } from '@tabler/icons-react'
import { useTranslation } from '../../i18n'

export interface FoldPart {
  key: string
  label: string
  icon: Icon
  /** What is already noted in it, in a few words; null when nothing is. */
  summary: string | null
  content: ReactNode
}

/** Under the pain on the day's page: the line that says the pain is noted and that the rest can wait. */
export function PainNotedLine() {
  const t = useTranslation().entryForm
  return (
    <p role="status" className="flex items-center gap-2 text-body px-1">
      <span className="w-5 h-5 shrink-0 rounded-full flex items-center justify-center" style={{ background: 'var(--cat-mood-soft)', color: 'var(--cat-mood)' }} aria-hidden>
        <IconCheck size={13} stroke={2.5} />
      </span>
      {t.painNotedRest}
    </p>
  )
}

/** The parts of the day's form that can wait, each folded to one line that says what is already in it; touched, a line opens in place
 * and stays open. The lines next to each other share one card, like the rows of a list. */
export function FoldedParts({ parts }: { parts: FoldPart[] }) {
  const t = useTranslation().entryForm
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const opened = useRef(new Map<string, HTMLDivElement>())

  const openPart = (key: string) => {
    setOpen((prev) => new Set(prev).add(key))
    // The row is gone once open: the focus goes to the part that took its place.
    requestAnimationFrame(() => opened.current.get(key)?.focus())
  }

  // Runs of closed rows, each in one card; an open part stands on its own.
  const runs: (FoldPart | FoldPart[])[] = []
  for (const part of parts) {
    if (open.has(part.key)) runs.push(part)
    else {
      const last = runs[runs.length - 1]
      if (Array.isArray(last)) last.push(part)
      else runs.push([part])
    }
  }

  return (
    <>
      {runs.map((run) =>
        Array.isArray(run) ? (
          <div
            key={run[0]!.key}
            className="rounded-[var(--radius-card)] overflow-hidden"
            style={{ background: 'var(--color-surface)', border: 'var(--card-border, none)', boxShadow: 'var(--card-shadow)' }}
          >
            {run.map((part, i) => (
              <button
                key={part.key}
                type="button"
                aria-expanded={false}
                onClick={() => openPart(part.key)}
                className="w-full min-h-14 flex items-center gap-3 px-4 py-2.5 text-left"
                style={i > 0 ? { borderTop: '1px solid var(--color-hairline)' } : undefined}
              >
                <span className="w-[34px] h-[34px] shrink-0 rounded-[11px] flex items-center justify-center" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }} aria-hidden>
                  <part.icon size={19} stroke={1.8} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-body font-semibold">{part.label}</span>
                  <span className="block text-caption line-clamp-2" style={{ color: 'var(--color-ink-muted)' }}>
                    {part.summary ?? t.foldNothingYet}
                  </span>
                </span>
                <IconChevronRight size={20} aria-hidden className="shrink-0" style={{ color: 'var(--color-ink-muted)' }} />
              </button>
            ))}
          </div>
        ) : (
          <div
            key={run.key}
            tabIndex={-1}
            className="outline-none flex flex-col gap-3"
            ref={(el) => {
              if (el) opened.current.set(run.key, el)
              else opened.current.delete(run.key)
            }}
          >
            {run.content}
          </div>
        ),
      )}
    </>
  )
}
