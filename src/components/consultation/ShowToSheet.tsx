import { IconFileText, IconHeartHandshake, IconMessageHeart, IconPills, IconStethoscope, type Icon } from '@tabler/icons-react'
import { useTranslation } from '../../i18n'
import type { Carer } from '../../lib/carers'
import { LinkRow } from '../ui/LinkRow'
import { ModalSheet } from '../ui/ModalSheet'

/** A row of « Montrer à… »: a carer with a page made for them, or the sheet for someone who does not know the person. */
export type ShowToPick = Carer | 'stranger'

/**
 * « Montrer à… »: who the person is seeing, each row opening the page made for them in Consultations (the report for the doctor, the
 * care sheet for someone new). Nothing new is built here: one home per page, this is only a way there. `stranger`: offer the care
 * sheet as the last row.
 */
export function ShowToSheet({ carers, stranger = false, onPick, onClose }: { carers: Carer[]; stranger?: boolean; onPick: (pick: ShowToPick) => void; onClose: () => void }) {
  const i18n = useTranslation()
  const t = i18n.consultation
  const rows: Record<ShowToPick, { icon: Icon; title: string; hint: string }> = {
    doctor: { icon: IconFileText, title: t.showToDoctor, hint: t.showToDoctorHint },
    physio: { icon: IconHeartHandshake, title: t.showToPhysio, hint: i18n.physio.screenHint },
    psy: { icon: IconMessageHeart, title: t.showToPsy, hint: i18n.psySession.rowHint },
    pharmacy: { icon: IconPills, title: t.showToPharmacy, hint: i18n.pharmacy.rowHint },
    stranger: { icon: IconStethoscope, title: t.showToStranger, hint: i18n.careSheet.row },
  }
  const picks: ShowToPick[] = [...carers, ...(stranger ? (['stranger'] as const) : [])]
  return (
    <ModalSheet title={t.showToTitle} closeLabel={t.showToClose} onClose={onClose}>
      <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>{t.showToIntro}</p>
      <div className="flex flex-col">
        {picks.map((p) => (
          <LinkRow key={p} icon={rows[p].icon} title={rows[p].title} hint={rows[p].hint} onClick={() => onPick(p)} />
        ))}
      </div>
    </ModalSheet>
  )
}
