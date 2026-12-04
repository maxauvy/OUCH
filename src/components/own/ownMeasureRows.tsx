import type { ReactNode } from 'react'
import type { DailyEntry, Settings } from '../../db/types'
import { activeOwn, canAddOwn } from '../../lib/ownIndicators'
import { AddInPlace, OwnRow, type SetField } from './OwnRowParts'

/** The person's own rows for the day's measures card, then the way to add one, while there is room. */
export function ownRows({ settings, local, setField, canAddHere }: { settings: Settings; local: Partial<DailyEntry>; setField: SetField; canAddHere: boolean }): ReactNode[] {
  const rows: ReactNode[] = activeOwn(settings.ownIndicators).map((o) => <OwnRow key={o.id} o={o} own={local.own} setField={setField} />)
  if (canAddHere && canAddOwn(settings.ownIndicators)) rows.push(<AddInPlace key="own-add" list={settings.ownIndicators} />)
  return rows
}
