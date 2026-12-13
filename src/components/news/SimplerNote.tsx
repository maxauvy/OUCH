import { IconListCheck, IconMoodSmile, type Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { ModalSheet } from '../ui/ModalSheet'

/** « Nouveautés »: the two ways to make OUCH simpler, where each is switched in Réglages, and a button that switches it now. Nothing is
 * erased either way, and both are undone in the same place. */
export function SimplerNote({ paceOn, onSimple, onGradual, onClose }: { paceOn: boolean; onSimple: () => void; onGradual: () => void; onClose: () => void }) {
  const t = useTranslation().news.simpler
  return (
    <ModalSheet title={t.title} closeLabel={t.later} onClose={onClose}>
      <p className="text-body leading-relaxed">{t.intro}</p>
      <Way icon={IconMoodSmile} title={t.simpleTitle} body={t.simpleBody} where={t.simpleWhere}>
        <button type="button" onClick={onSimple} className="min-h-12 rounded-[var(--radius-control)] px-4 text-control font-semibold" style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)' }}>
          {t.simpleDo}
        </button>
      </Way>
      <Way icon={IconListCheck} title={t.paceTitle} body={t.paceBody} where={t.paceWhere}>
        {paceOn ? (
          <p className="text-caption font-semibold" style={{ color: 'var(--color-ink-muted)' }}>
            {t.paceOn}
          </p>
        ) : (
          <button type="button" onClick={onGradual} className="min-h-12 rounded-[var(--radius-control)] px-4 text-control font-semibold" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }}>
            {t.paceDo}
          </button>
        )}
      </Way>
      <button type="button" onClick={onClose} className="min-h-11 text-control underline underline-offset-4 self-center" style={{ color: 'var(--color-ink-muted)' }}>
        {t.later}
      </button>
    </ModalSheet>
  )
}

function Way({ icon: I, title, body, where, children }: { icon: Icon; title: string; body: string; where: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-[var(--radius-card)] p-4" style={{ background: 'var(--color-surface)', border: 'var(--card-border, 1px solid var(--color-hairline))' }}>
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }} aria-hidden>
          <I size={20} />
        </span>
        <h3 className="text-control font-semibold">{title}</h3>
      </div>
      <p className="text-body leading-relaxed">{body}</p>
      <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {where}
      </p>
      {children}
    </section>
  )
}
