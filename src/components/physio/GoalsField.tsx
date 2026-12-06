import { useId, useState } from 'react'
import { IconX } from '@tabler/icons-react'
import { updateSettings } from '../../db'
import type { PhysioGoal, Settings } from '../../db/types'
import { useTranslation } from '../../i18n'
import { MAX_GOALS, MAX_GOAL_LENGTH, newGoalId } from '../../lib/physio'

const field = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }
const fieldClass = 'w-full rounded-xl px-3.5 py-2.5 text-body outline-none'
const tidy = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, MAX_GOAL_LENGTH)

/**
 * In the appointment sheet, for a physio appointment: « Qu'aimerais-tu pouvoir refaire ? », one to three things in the person's words. Each is
 * kept when the field is left (emptied, it goes); its ratings stay with its id. On session days the card asks where the person is with each.
 */
export function GoalsField({ settings }: { settings: Settings }) {
  const t = useTranslation().physio
  const ids = useId()
  const goals = settings.physioGoals ?? []
  const [draft, setDraft] = useState('')
  const save = (next: PhysioGoal[]) => void updateSettings({ physioGoals: next.length ? next : undefined })
  const edit = (goal: PhysioGoal, text: string) => {
    const clean = tidy(text)
    if (clean === goal.text) return
    save(clean ? goals.map((g) => (g.id === goal.id ? { ...g, text: clean } : g)) : goals.filter((g) => g.id !== goal.id))
  }
  const add = () => {
    const clean = tidy(draft)
    if (!clean || goals.length >= MAX_GOALS) return
    save([...goals, { id: newGoalId(), text: clean }])
    setDraft('')
  }

  return (
    <div className="flex flex-col gap-2">
      <p id={`${ids}-label`} className="text-caption font-semibold">
        {t.goalsLabel}
      </p>
      {goals.map((g) => (
        <div key={g.id} className="flex items-center gap-1">
          <input
            key={g.text}
            aria-labelledby={`${ids}-label`}
            defaultValue={g.text}
            maxLength={MAX_GOAL_LENGTH}
            onBlur={(e) => edit(g, e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className={fieldClass}
            style={field}
          />
          <button type="button" onClick={() => save(goals.filter((x) => x.id !== g.id))} aria-label={`${t.goalRemove} : ${g.text}`} className="w-11 h-11 grid place-items-center shrink-0" style={{ color: 'var(--color-ink-muted)' }}>
            <IconX size={18} aria-hidden />
          </button>
        </div>
      ))}
      {goals.length < MAX_GOALS && (
        <input
          value={draft}
          maxLength={MAX_GOAL_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={goals.length ? t.goalsMore : t.goalsPlaceholder}
          {...(goals.length ? { 'aria-label': t.goalsMore } : { 'aria-labelledby': `${ids}-label` })}
          aria-describedby={`${ids}-hint`}
          className={fieldClass}
          style={field}
        />
      )}
      <p id={`${ids}-hint`} className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
        {t.goalsHint}
      </p>
    </div>
  )
}
