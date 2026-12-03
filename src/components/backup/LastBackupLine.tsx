import { IconShield } from '@tabler/icons-react'
import { daysBetween, todayISO } from '../../lib/dates'
import { useSettings } from '../../hooks/useSettings'
import { useEntryCount } from '../../hooks/useEntries'
import { format, useLocale, useTranslation } from '../../i18n'

/** Days after which an old backup is worth a word under the title. */
export const STALE_BACKUP_DAYS = 14

/** Under the day's title, only when it has something to say: the journal was
 * never backed up, or not for two weeks. A recent backup says nothing (feedback
 * 2026-12-03: the line on every day weighed on the screen); Settings still
 * gives the date. Touching it opens the backup section. Quiet by design: the
 * reminder card is what asks for action, and only when it is time. Nothing is
 * said before the first entry, when there is nothing yet to keep. */
export function LastBackupLine({ onClick }: { onClick: () => void }) {
  const t = useTranslation()
  const { intlLocale } = useLocale()
  const { lastBackupAt } = useSettings()
  const entries = useEntryCount()

  if (lastBackupAt === undefined && !entries) return null
  if (lastBackupAt !== undefined && daysBetween(todayISO(new Date(lastBackupAt)), todayISO()) < STALE_BACKUP_DAYS) return null

  // The year only when it is not this one.
  const date = (ms: number) => {
    const d = new Date(ms)
    const sameYear = d.getFullYear() === Number(todayISO().slice(0, 4))
    return d.toLocaleDateString(intlLocale, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-0.5 -ml-0.5 flex min-h-6 items-center gap-1.5 text-caption underline underline-offset-4"
      style={{ color: 'var(--color-ink-muted)' }}
    >
      <IconShield size={15} aria-hidden />
      {lastBackupAt === undefined ? t.backup.neverBackedUp : format(t.backup.lastBackup, { date: date(lastBackupAt) })}
    </button>
  )
}
