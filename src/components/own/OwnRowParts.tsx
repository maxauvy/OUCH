import { useId, useState } from 'react'
import { IconSparkles } from '@tabler/icons-react'
import type { DailyEntry, OwnIndicator } from '../../db/types'
import { updateSettings } from '../../db'
import { addOwn, cleanOwnName, OWN_NAME_MAX, ownNameTaken, withOwnValue } from '../../lib/ownIndicators'
import { todayISO } from '../../lib/dates'
import { useTranslation } from '../../i18n'
import { ChoiceRow, MetricRow } from '../entry/EntryFields'
import { inputStyle } from './ownStyles'

export type SetField = <K extends keyof DailyEntry>(key: K, value: DailyEntry[K]) => void

function Tag() {
  const t = useTranslation().ownIndicators
  return (
    <span className="ml-2 align-middle text-caption font-medium rounded-full px-2 py-px whitespace-nowrap" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-ink-muted)' }}>
      {t.tag}
    </span>
  )
}

/** One of the person's own indicators in the day's measures, in its form. */
export function OwnRow({ o, own, setField }: { o: OwnIndicator; own: DailyEntry['own']; setField: SetField }) {
  const t = useTranslation().ownIndicators
  const value = own?.[o.id]
  const set = (v: number | undefined) => setField('own', withOwnValue(own, o.id, v))
  if (o.form === 'scale')
    return <MetricRow icon={IconSparkles} cat="own" label={o.name} badge={<Tag />} value={value} onChange={set} endLabels={[o.low ?? t.defaultLow, o.high ?? t.defaultHigh]} />
  const labels = o.form === 'presence' ? t.presence : t.count
  return (
    <ChoiceRow
      icon={IconSparkles}
      cat="own"
      label={o.name}
      badge={<Tag />}
      options={labels.map((label, i) => ({ value: String(i), label }))}
      value={value === undefined ? undefined : String(value)}
      onChange={(v) => set(v === undefined ? undefined : Number(v))}
    />
  )
}

/** At the foot of the measures: « Il manque quelque chose ? », and in place, a name to add one as a 0–10 scale. */
export function AddInPlace({ list }: { list: OwnIndicator[] | undefined }) {
  const t = useTranslation().ownIndicators
  const ids = useId()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const clean = cleanOwnName(name)
  const taken = !!clean && ownNameTaken(list, clean)
  const add = async () => {
    if (!clean || taken) return
    await updateSettings({ ownIndicators: addOwn(list, { name: clean, form: 'scale' }, todayISO()) })
    setName('')
    setOpen(false)
  }
  return (
    <div className="px-4 pt-3.5 pb-3.5" style={{ borderTop: '1px solid var(--color-hairline)' }}>
      {open ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <label htmlFor={`${ids}-name`} className="block text-body font-medium">
            {t.inlineTitle}
          </label>
          <div className="flex gap-2 mt-2">
            <input
              id={`${ids}-name`}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={OWN_NAME_MAX}
              placeholder={t.namePlaceholder}
              autoComplete="off"
              aria-describedby={`${ids}-help`}
              aria-invalid={taken || undefined}
              className="min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-body outline-none"
              style={inputStyle}
            />
            <button type="submit" disabled={!clean || taken} className="rounded-[var(--radius-control)] px-4 text-control font-semibold" style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)', opacity: !clean || taken ? 0.5 : 1 }}>
              {t.inlineAdd}
            </button>
          </div>
          <p id={`${ids}-help`} className="text-caption mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            {taken ? t.nameTaken : t.inlineHint}
          </p>
          <button type="button" onClick={() => setOpen(false)} className="min-h-11 text-caption underline underline-offset-4" style={{ color: 'var(--color-ink-muted)' }}>
            {t.inlineCancel}
          </button>
        </form>
      ) : (
        <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>
          {t.inlineAsk}{' '}
          <button type="button" onClick={() => setOpen(true)} className="font-semibold underline underline-offset-4 min-h-11" style={{ color: 'var(--color-brand)' }}>
            {t.inlineLink}
          </button>
        </p>
      )}
    </div>
  )
}
