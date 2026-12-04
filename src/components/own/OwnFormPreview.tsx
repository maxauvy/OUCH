import type { OwnForm } from '../../db/types'
import { useTranslation } from '../../i18n'

/** A small picture of how a form is noted: a bare slider, or its few answers. Decoration: the form's name says it. */
export function OwnFormPreview({ form }: { form: OwnForm }) {
  const t = useTranslation().ownIndicators
  const answers = form === 'presence' ? t.presence : form === 'count' ? t.count : null
  return (
    <span aria-hidden className="block mt-2">
      {answers ? (
        <span className="flex flex-wrap gap-1.5">
          {answers.map((a) => (
            <span key={a} className="text-caption rounded-lg px-2.5 py-0.5" style={{ background: 'var(--color-brand-soft)' }}>
              {a}
            </span>
          ))}
        </span>
      ) : (
        <span className="relative block h-1.5 rounded-full my-2 mx-1" style={{ background: 'var(--color-control-off)' }}>
          <i className="absolute -left-1 -top-[5px] block h-4 w-4 rounded-full" style={{ background: 'var(--color-surface)', boxShadow: 'inset 0 0 0 1.5px var(--color-control-off)' }} />
        </span>
      )}
    </span>
  )
}
