import { useTranslation } from '../../i18n'
import { ModalSheet } from '../ui/ModalSheet'
import { SIMPLE_CARD, SIMPLE_TEXT } from './simpleUi'

/** The `?version=simple` link opened in an app already set up: it asks before switching, and changes nothing on « Non ». */
export function SimpleOffer({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const t = useTranslation().simple
  return (
    <ModalSheet title={t.offerTitle} closeLabel={t.close} onClose={onNo}>
      <p style={{ fontSize: SIMPLE_TEXT.lead, lineHeight: 1.4 }}>{t.offerBody}</p>
      <div className="flex flex-col gap-2.5">
        <button type="button" onClick={onYes} className="min-h-[56px] rounded-full font-bold px-5" style={{ background: 'var(--color-brand)', color: 'var(--color-on-brand)', fontSize: '1.1875rem' }}>
          {t.offerConfirm}
        </button>
        <button type="button" onClick={onNo} className="min-h-[56px] rounded-full font-bold px-5" style={{ ...SIMPLE_CARD, color: 'var(--color-brand)', fontSize: '1.1875rem' }}>
          {t.offerCancel}
        </button>
      </div>
    </ModalSheet>
  )
}
