import { useId } from 'react'
import { IconCheck } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import type { Consultation } from '../../db/types'
import { toggleAsked } from '../../lib/consultation'
import { useTranslation } from '../../i18n'

/** « natation ? »: the question mark never goes alone to the next line. */
const joined = (s: string) => s.replace(/ (?=[?!:;»])/g, '\u00a0')

/**
 * What the person wrote for the appointment, to read at a glance on its card: the priority, then the questions. `ticking`, from the day
 * itself: each question can be ticked once brought up, on the spot, during the appointment.
 */
export function AppointmentNotes({ consultation: c, ticking, onEdit }: { consultation: Consultation; ticking: boolean; onEdit: () => void }) {
  const t = useTranslation().consultation
  const id = useId()
  const muted = { color: 'var(--color-ink-muted)' }
  return (
    <div className="flex flex-col gap-2">
      {c.goal && (
        <div className="rounded-2xl px-3.5 py-3" style={{ background: 'var(--color-brand-soft)' }}>
          <p className="text-caption" style={{ color: 'var(--color-ink)' }}>
            {t.priorityLabel}
          </p>
          <p className="text-body font-semibold leading-snug break-words">{joined(c.goal)}</p>
        </div>
      )}
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption" style={muted}>
            <span id={id}>{t.questionsTitle}</span>
            {ticking && c.questions.length > 0 && ` · ${t.tickHint}`}
          </p>
          <button type="button" onClick={onEdit} aria-label={`${t.editNotes}, ${t.questionsRow}`} className="min-h-11 shrink-0 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
            {t.editNotes}
          </button>
        </div>
        {c.questions.length === 0 ? (
          <p className="text-control" style={muted}>
            {t.noQuestions}
          </p>
        ) : (
          <ul aria-labelledby={id}>
            {c.questions.map((q) => {
              const asked = !!c.asked?.includes(q)
              return (
                <li key={q} className="border-t first:border-t-0" style={{ borderColor: 'var(--color-hairline)' }}>
                  {ticking ? (
                    <button type="button" role="checkbox" aria-checked={asked} onClick={() => void updateSettings({ consultation: toggleAsked(c, q) })} className="w-full min-h-12 py-2.5 flex items-start gap-3 text-left text-body">
                      <span
                        aria-hidden
                        className="w-6 h-6 shrink-0 rounded-lg flex items-center justify-center"
                        style={asked ? { background: 'var(--color-brand)', color: 'var(--color-on-brand)' } : { boxShadow: 'inset 0 0 0 2px var(--color-ink-muted)' }}
                      >
                        {asked && <IconCheck size={16} stroke={3} />}
                      </span>
                      <span className="min-w-0 break-words" style={asked ? muted : undefined}>
                        {joined(q)}
                      </span>
                    </button>
                  ) : (
                    <p className="py-2.5 flex items-start gap-3 text-body">
                      <span aria-hidden className="w-1.5 h-1.5 shrink-0 rounded-full mt-[0.55em]" style={{ background: 'var(--color-brand)' }} />
                      <span className="min-w-0 break-words">{joined(q)}</span>
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
