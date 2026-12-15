import { IconFlask } from '@tabler/icons-react'
import { exitDemo } from '../../lib/demoSession'
import { useTranslation } from '../../i18n'

/**
 * At the top of Aujourd'hui, in the demo only: what the person is looking at, and the way back to their own journal (feedback 2026-12-03:
 * the « Démo » tag alone did not say how to leave). Mockup B, in the brand's own colour so it is seen at once, without an alert's colour.
 * The « Démo » tag stays on the tab bar for the other tabs. Leaving needs no confirmation: nothing in the sandbox is worth keeping.
 */
export function DemoExitLine() {
  const t = useTranslation().demo
  return (
    <aside
      aria-label={t.settingsTitle}
      data-tour="demo-line"
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-[var(--radius-card)] py-2 pl-3 pr-2 text-caption"
      style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)' }}
    >
      <IconFlask size={18} aria-hidden className="shrink-0" />
      {/* At least 9 rem: with large text the line wraps under the way back instead of being squeezed to a letter per line. */}
      <p className="flex-1 min-w-[9rem]">{t.lineText}</p>
      <button
        type="button"
        onClick={() => void exitDemo()}
        className="min-h-11 shrink-0 px-1 font-semibold underline underline-offset-4 text-right"
        style={{ color: 'var(--color-on-brand)' }}
      >
        {t.lineExit}
      </button>
    </aside>
  )
}
