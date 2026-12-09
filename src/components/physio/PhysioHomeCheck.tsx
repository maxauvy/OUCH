import { useState } from 'react'
import { updateSettings } from '../../db'
import type { DailyEntry, PhysioHomeCheckAnswer, Settings } from '../../db/types'
import { format, useLanguage, useLocale, useTranslation } from '../../i18n'
import { homeCheckDue, homeReading, lighterHome, lighterOptions } from '../../lib/physio'
import { Chip } from '../ui/Chip'

type Done = 'keep' | 'perWeek' | 'gentle' | 'stop'

/**
 * « Ton programme te sert toujours ? », on the day's page six weeks into « Ton programme à la maison », for a week at most (see
 * `homeCheckDue`). « Oui, je continue » changes nothing; « Je l'allège » offers once a week less or the gentle version as the programme;
 * « J'arrête » stops it, as in Réglages. Left without an answer, nothing changes and it does not come back. « En parler d'abord avec mon
 * kiné » opens « Pour ton kiné » and its sheet. Not on a hard day.
 */
export function PhysioHomeCheck({ settings, allEntries, today, onOpenPhysio }: { settings: Settings; allEntries: readonly DailyEntry[]; today: string; onOpenPhysio: () => void }) {
  const t = useTranslation().physio
  const language = useLanguage()
  const { intlLocale } = useLocale()
  const [lighter, setLighter] = useState(false)
  // Said here: the thanks stay until the page changes.
  const [done, setDone] = useState<{ how: Done; n?: number } | null>(null)
  const home = settings.physioHome
  if (done)
    return (
      <p role="status" className="text-caption px-1" style={{ color: 'var(--color-ink-muted)' }}>
        {format(t.checkDone[done.how], { n: done.n ?? 0 }, language)}
      </p>
    )
  if (!home || !homeCheckDue({ home, today, check: settings.physioHomeCheck })) return null
  const reading = homeReading({ allEntries, past: settings.pastConsultations, series: settings.physioSeries, home, today })
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 })
  const summary = [
    reading?.perWeekDone != null ? format(home.perWeek ? t.homeReadExercises : t.homeReadExercisesNoPlan, { v: nf.format(reading.perWeekDone), n: home.perWeek ?? 0 }, language) : '',
    reading?.way ? t.homeReadWay[reading.way] : '',
  ]
    .filter(Boolean)
    .join(' ')
  const options = lighterOptions(home)
  const canLighten = !!(options.perWeek || options.gentle)
  const answer = (a: PhysioHomeCheckAnswer, how: Done) => {
    const check = { start: home.start, answer: a }
    const next = how === 'stop' ? { ...home, stopped: today } : how === 'perWeek' || how === 'gentle' ? lighterHome(home, how) : home
    void updateSettings({ physioHome: next, physioHomeCheck: check })
    setDone({ how, n: next.perWeek })
  }
  return (
    <section aria-labelledby="physio-home-check" className="rounded-[var(--radius-card)] p-4 flex flex-col gap-3" style={{ background: 'var(--color-surface)', boxShadow: 'var(--card-shadow), inset 0 0 0 2px var(--physio-accent)' }}>
      <div>
        <p className="text-caption font-bold" style={{ color: 'var(--physio-accent)' }}>
          {t.homeEyebrow} · {t.checkWeeks}
        </p>
        <h2 id="physio-home-check" className="text-heading font-bold">
          {t.checkTitle}
        </h2>
      </div>
      {summary && (
        <p className="text-control" style={{ color: 'var(--color-ink-muted)' }}>
          {summary}
        </p>
      )}
      <div role="group" aria-labelledby="physio-home-check" className="flex flex-wrap gap-2">
        <Chip label={t.checkKeep} selected={false} onClick={() => answer('keep', 'keep')} />
        {canLighten && <Chip label={t.checkLighter} selected={lighter} onClick={() => setLighter(!lighter)} />}
        <Chip label={t.checkStop} selected={false} onClick={() => answer('stop', 'stop')} />
      </div>
      {lighter && (
        <div className="flex flex-col gap-2 rounded-[16px] px-3 py-3" style={{ background: 'var(--physio-soft)' }}>
          <p id="physio-home-lighter" className="text-control font-semibold">
            {t.checkHow}
          </p>
          <div role="group" aria-labelledby="physio-home-lighter" className="flex flex-wrap gap-2">
            {options.perWeek && <Chip label={format(t.homePerWeek, { n: options.perWeek }, language)} selected={false} onClick={() => answer('lighter', 'perWeek')} />}
            {options.gentle && <Chip label={t.checkGentle} selected={false} onClick={() => answer('lighter', 'gentle')} />}
          </div>
          {options.gentle && (
            <p className="text-caption" style={{ color: 'var(--color-ink-muted)' }}>
              {format(t.checkGentleText, { text: options.gentle }, language)}
            </p>
          )}
        </div>
      )}
      <button type="button" onClick={onOpenPhysio} className="text-control font-semibold underline underline-offset-2 min-h-11 self-start" style={{ color: 'var(--color-ink-muted)' }}>
        {t.checkPhysio}
      </button>
    </section>
  )
}
