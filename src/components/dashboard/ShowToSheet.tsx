import { IconFileText, IconHeartHandshake, IconMessageHeart, IconPills, type Icon } from '@tabler/icons-react'
import { useTranslation } from '../../i18n'
import type { Carer } from '../../lib/carers'
import { LinkRow } from '../ui/LinkRow'
import { ModalSheet } from '../ui/ModalSheet'

/**
 * « Montrer à… » from the journal's board: the carers who have a page made for them, each row opening that page in Consultations
 * (the report for the doctor). Nothing new is built here: one home per page, this is only a way there.
 */
export function ShowToSheet({ carers, onPick, onClose }: { carers: Carer[]; onPick: (carer: Carer) => void; onClose: () => void }) {
  const i18n = useTranslation()
  const t = i18n.dashboard
  const rows: Record<Carer, { icon: Icon; title: string; hint: string }> = {
    doctor: { icon: IconFileText, title: t.showToDoctor, hint: t.showToDoctorHint },
    physio: { icon: IconHeartHandshake, title: i18n.physio.screenButton, hint: i18n.physio.screenHint },
    psy: { icon: IconMessageHeart, title: i18n.psySession.row, hint: i18n.psySession.rowHint },
    pharmacy: { icon: IconPills, title: i18n.pharmacy.row, hint: i18n.pharmacy.rowHint },
  }
  return (
    <ModalSheet title={t.showToTitle} closeLabel={t.showToClose} onClose={onClose}>
      <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>{t.showToIntro}</p>
      <div className="flex flex-col">
        {carers.map((c) => (
          <LinkRow key={c} icon={rows[c].icon} title={rows[c].title} hint={rows[c].hint} onClick={() => onPick(c)} />
        ))}
      </div>
    </ModalSheet>
  )
}
