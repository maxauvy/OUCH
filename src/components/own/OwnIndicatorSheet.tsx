import { useId, useState } from 'react'
import { OWN_FORMS, type OwnForm, type OwnIndicator } from '../../db/types'
import { updateSettings } from '../../db'
import { addOwn, cleanOwnName, OWN_END_MAX, OWN_NAME_MAX, ownNameTaken, updateOwn } from '../../lib/ownIndicators'
import { todayISO } from '../../lib/dates'
import { format, useLanguage, useTranslation } from '../../i18n'
import { ModalSheet } from '../ui/ModalSheet'
import { OwnFormPreview } from './OwnFormPreview'
import { inputStyle } from './ownStyles'

/**
 * To add one of the person's own indicators (a name, its form, and for a scale the words at both ends), or to change one
 * (`editing`: its name and end words; the form stays, so the days already noted keep their meaning).
 */
export function OwnIndicatorSheet({ list, editing, onClose }: { list: OwnIndicator[] | undefined; editing?: OwnIndicator; onClose: () => void }) {
  const t = useTranslation().ownIndicators
  const language = useLanguage()
  const ids = useId()
  const [name, setName] = useState(editing?.name ?? '')
  const [form, setForm] = useState<OwnForm>(editing?.form ?? 'scale')
  const [low, setLow] = useState(editing?.low ?? '')
  const [high, setHigh] = useState(editing?.high ?? '')
  const clean = cleanOwnName(name)
  const taken = !!clean && ownNameTaken(list, clean, editing?.id)
  const ready = !!clean && !taken

  const save = async () => {
    if (!ready) return
    const next = editing ? updateOwn(list, editing.id, { name: clean, low, high }) : addOwn(list, { name: clean, form, low, high }, todayISO())
    await updateSettings({ ownIndicators: next })
    onClose()
  }

  return (
    <ModalSheet title={editing ? format(t.sheetEdit, { name: editing.name }, language) : t.sheetAdd} closeLabel={t.close} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div>
          <label htmlFor={`${ids}-name`} className="block text-control font-semibold mb-1.5">
            {t.nameLabel}
          </label>
          <input
            id={`${ids}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={OWN_NAME_MAX}
            placeholder={t.namePlaceholder}
            autoComplete="off"
            aria-describedby={`${ids}-name-help`}
            aria-invalid={taken || undefined}
            className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none"
            style={inputStyle}
          />
          <p id={`${ids}-name-help`} className="text-caption mt-1.5" style={{ color: 'var(--color-ink-muted)' }}>
            {taken ? t.nameTaken : t.nameHint}
          </p>
        </div>

        <fieldset className="min-w-0">
          <legend className="text-control font-semibold mb-1.5">{t.formLabel}</legend>
          {editing ? (
            <>
              <div className="rounded-xl p-3" style={{ background: 'var(--color-brand-soft)' }}>
                <p className="text-control font-medium">{t.forms[editing.form]}</p>
                <OwnFormPreview form={editing.form} />
              </div>
              <p className="text-caption mt-1.5" style={{ color: 'var(--color-ink-muted)' }}>
                {t.formLocked}
              </p>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              {OWN_FORMS.map((f) => (
                <label
                  key={f}
                  className="flex gap-3 items-start rounded-xl p-3 cursor-pointer"
                  style={{ background: 'var(--color-surface)', boxShadow: `inset 0 0 0 ${form === f ? 2 : 1}px ${form === f ? 'var(--color-brand)' : 'var(--color-hairline)'}` }}
                >
                  <input type="radio" name={`${ids}-form`} value={f} aria-label={t.forms[f]} checked={form === f} onChange={() => setForm(f)} className="mt-1 accent-[var(--color-brand)]" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-control font-medium">{t.forms[f]}</span>
                    <OwnFormPreview form={f} />
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        {(editing ? editing.form : form) === 'scale' && (
          <fieldset className="min-w-0">
            <legend className="text-control font-semibold mb-1.5">{t.endsLabel}</legend>
            <div className="flex gap-2">
              <input
                value={low}
                onChange={(e) => setLow(e.target.value)}
                maxLength={OWN_END_MAX}
                placeholder={t.lowPlaceholder}
                aria-label={t.lowPlaceholder}
                className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-body outline-none"
                style={inputStyle}
              />
              <input
                value={high}
                onChange={(e) => setHigh(e.target.value)}
                maxLength={OWN_END_MAX}
                placeholder={t.highPlaceholder}
                aria-label={t.highPlaceholder}
                className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-body outline-none"
                style={inputStyle}
              />
            </div>
          </fieldset>
        )}

        <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
          {t.sheetNote}
        </p>
        <button type="submit" disabled={!ready} className="btn-primary" style={ready ? undefined : { opacity: 0.5 }}>
          {editing ? t.saveEdit : t.save}
        </button>
      </form>
    </ModalSheet>
  )
}
