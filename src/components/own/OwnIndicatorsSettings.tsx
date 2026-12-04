import { useState } from 'react'
import { IconSparkles } from '@tabler/icons-react'
import type { OwnIndicator, Settings } from '../../db/types'
import { updateSettings } from '../../db'
import { activeOwn, canAddOwn, retireOwn } from '../../lib/ownIndicators'
import { format, useLanguage, useTranslation } from '../../i18n'
import { CategoryIcon } from '../entry/EntryFields'
import { OwnIndicatorSheet } from './OwnIndicatorSheet'

/** « Avec tes mots » in Réglages › Ce que je note: the person's own indicators, to add, rename or take out of the form. */
export function OwnIndicatorsSettings({ settings }: { settings: Settings }) {
  const t = useTranslation().ownIndicators
  const language = useLanguage()
  const [sheet, setSheet] = useState<{ editing?: OwnIndicator } | null>(null)
  const active = activeOwn(settings.ownIndicators)

  const retire = (o: OwnIndicator) => {
    if (confirm(format(t.retireConfirm, { name: o.name }, language))) void updateSettings({ ownIndicators: retireOwn(settings.ownIndicators, o.id) })
  }

  return (
    <div className="mt-5 pt-4 border-t" style={{ borderColor: 'var(--color-hairline)' }}>
      <h3 className="text-body font-semibold">{t.settingsTitle}</h3>
      <p className="text-caption mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
        {t.settingsHelper}
      </p>
      {active.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {active.map((o) => (
            <li key={o.id} className="flex items-center gap-3">
              <CategoryIcon icon={IconSparkles} cat="own" />
              <span className="flex-1 min-w-0">
                <span className="block text-control font-medium truncate">{o.name}</span>
                <span className="block text-caption" style={{ color: 'var(--color-ink-muted)' }}>
                  {t.forms[o.form]}
                </span>
              </span>
              <button type="button" onClick={() => setSheet({ editing: o })} className="min-h-11 px-1 text-caption font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
                {t.edit}
              </button>
              <button type="button" onClick={() => retire(o)} className="min-h-11 px-1 text-caption underline underline-offset-4" style={{ color: 'var(--color-ink-muted)' }}>
                {t.retire}
              </button>
            </li>
          ))}
        </ul>
      )}
      {canAddOwn(settings.ownIndicators) ? (
        <button type="button" onClick={() => setSheet({})} className="btn-secondary mt-3">
          {t.add}
        </button>
      ) : (
        <p className="text-caption mt-3" style={{ color: 'var(--color-ink-muted)' }}>
          {t.full}
        </p>
      )}
      {sheet && <OwnIndicatorSheet list={settings.ownIndicators} editing={sheet.editing} onClose={() => setSheet(null)} />}
    </div>
  )
}
