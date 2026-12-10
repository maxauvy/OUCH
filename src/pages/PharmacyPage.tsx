import { useEffect, useId, useRef, useState } from 'react'
import { format as formatDate } from 'date-fns'
import { IconArrowLeft, IconChevronDown, IconHelpCircle } from '@tabler/icons-react'
import { useLoggedEntries } from '../hooks/useEntries'
import { useMedications } from '../hooks/useMedications'
import { useSettings } from '../hooks/useSettings'
import { updateSettings } from '../db'
import { format, useLanguage, useLocale, useTranslation } from '../i18n'
import { shiftISO, todayISO } from '../lib/dates'
import { currentPeriod } from '../lib/medications'
import { formatPosology } from '../lib/medicationFormat'
import { MAX_QUESTION_LENGTH } from '../lib/consultation'
import { cleanPharmacyQuestions, MAX_PHARMACY_QUESTIONS, pharmacyView, type Box, type PharmacyTreatment } from '../lib/pharmacy'
import { Card, SectionTitle } from '../components/ui/Card'

const field = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }
const muted = { color: 'var(--color-ink-muted)' }

/** One day of the organiser: a full pill when taken (small pills, one per intake, for a treatment taken as needed), an outlined one when marked
 * missed, a tinted one when the day was noted without it, a lone dot when nothing was noted: four shapes, apart in light and dark alike.
 * A coral dot: an effect noted that day. Today has a small mark below. */
function Pill({ box, asNeeded, today }: { box: Box; asNeeded: boolean; today: boolean }) {
  const base = 'relative h-5 rounded-full flex items-center justify-center gap-[3px]'
  const dot = (
    <>
      {box.effect && <span className="absolute -top-1 -right-0.5 w-2 h-2 rounded-full" style={{ background: 'var(--pharmacy-effect)', boxShadow: '0 0 0 2px var(--color-surface)' }} />}
      {today && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3 h-[3px] rounded-full" style={{ background: 'var(--color-ink-muted)' }} />}
    </>
  )
  if (box.state === 'taken' && asNeeded) {
    return (
      <span className={base} style={{ background: 'var(--pharmacy-none)' }}>
        {Array.from({ length: Math.min(box.doses, 4) }, (_, i) => (
          <span key={i} className="w-1.5 h-2.5 rounded-full" style={{ background: 'var(--pharmacy-pill)' }} />
        ))}
        {dot}
      </span>
    )
  }
  const style =
    box.state === 'taken'
      ? { background: 'var(--pharmacy-pill)' }
      : box.state === 'missed'
        ? { boxShadow: 'inset 0 0 0 2px var(--pharmacy-pill)' }
        : box.state === 'none'
          ? { background: 'var(--pharmacy-none)' }
          : {}
  return (
    <span className={base} style={style}>
      {box.state === 'blank' && <span className="w-1 h-1 rounded-full" style={{ background: 'var(--color-ink-muted)', opacity: 0.5 }} />}
      {dot}
    </span>
  )
}

/**
 * « Pour ton pharmacien »: the last four weeks as a pill organiser, to show at the counter. The questions first, then one card per treatment
 * with a single figure; a tap opens the detail (missed days, relief, pain on the days it was taken). Nothing is sent, nothing is checked.
 */
export function PharmacyPage({ onBack }: { onBack: () => void }) {
  const i18n = useTranslation()
  const t = i18n.pharmacy
  const language = useLanguage()
  const { dateFnsLocale, intlLocale } = useLocale()
  const settings = useSettings()
  const entries = useLoggedEntries()
  const medications = useMedications()
  const today = todayISO()
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus()
  }, [])
  const ids = useId()
  const [question, setQuestion] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const day = (iso: string, f: string) => formatDate(new Date(iso + 'T00:00:00'), f, { locale: dateFnsLocale })
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 })
  const view = pharmacyView({ entries: entries ?? [], medications: medications ?? [], today })
  const questions = settings.pharmacyQuestions ?? []
  const saveQuestions = (list: string[]) => void updateSettings({ pharmacyQuestions: cleanPharmacyQuestions(list) })
  // Rows from Monday to Sunday, like a real organiser: the first week starts with empty slots up to the first day shown.
  const lead = (new Date(view.from + 'T00:00:00').getDay() + 6) % 7
  const weekdays = Array.from({ length: 7 }, (_, i) => day(shiftISO(view.from, i - lead), 'EEEEE'))

  const card = (tr: PharmacyTreatment) => {
    const asNeeded = tr.regimen !== 'scheduled'
    const posology = [formatPosology(i18n, tr.regimen, currentPeriod(tr.med), intlLocale), tr.regimen === 'scheduled' ? t.scheduled : tr.regimen === 'asNeeded' ? t.asNeeded : ''].filter(Boolean).join(' · ')
    const label = asNeeded ? format(t.asNeededLabel, { n: tr.takenDays, doses: tr.doses }, language) : format(t.takenLabel, { n: tr.takenDays, total: tr.notedDays }, language)
    const isOpen = open === tr.med.id
    const reliefTotal = tr.relief.reduce((s, v) => s + v, 0)
    const detailId = `${ids}-${tr.med.id}`
    return (
      <Card key={tr.med.id}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={detailId}
          onClick={() => setOpen(isOpen ? null : tr.med.id)}
          className="w-full text-left flex items-end justify-between gap-3 min-h-11"
        >
          <span className="min-w-0">
            <span className="block text-body font-semibold">{tr.med.name}</span>
            {posology && <span className="block text-caption" style={muted}>{posology}</span>}
          </span>
          <span className="flex items-end gap-1.5 shrink-0">
            <span className="sky-title text-[28px] leading-none font-extrabold tabular-nums" aria-hidden>
              {tr.takenDays}
              <span className="text-body font-bold" style={muted}>
                {asNeeded ? ` ${format(t.asNeededFigure, { n: tr.takenDays }, language)}` : ` / ${tr.notedDays}`}
              </span>
            </span>
            <span className="sr-only">{label}</span>
            <IconChevronDown size={18} aria-hidden className="mb-1 transition-transform" style={{ ...muted, transform: isOpen ? 'rotate(180deg)' : undefined }} />
          </span>
        </button>
        <div className="grid grid-cols-7 gap-x-1 gap-y-2 mt-3 pb-1" aria-hidden>
          {weekdays.map((w, i) => (
            <span key={`w${i}`} className="text-[11px] text-center" style={muted}>
              {w}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`l${i}`} />
          ))}
          {tr.boxes.map((b) => (
            <Pill key={b.date} box={b} asNeeded={asNeeded} today={b.date === today} />
          ))}
        </div>
        {tr.effects.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 mt-3" aria-label={t.effectsTitle}>
            {tr.effects.map((e) => (
              <li key={e.name} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-semibold" style={{ background: 'var(--chip-bg, var(--color-surface-raised))' }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--pharmacy-effect)' }} aria-hidden />
                {format(t.effectDays, { name: e.name, n: e.days }, language)}
              </li>
            ))}
          </ul>
        )}
        {isOpen && (
          <div id={detailId} className="flex flex-col gap-3 mt-3 pt-3 border-t" style={{ borderColor: 'var(--color-hairline)' }}>
            <p className="text-control">{label}</p>
            {tr.missed.length > 0 && <p className="text-control">{format(t.missedOn, { n: tr.missed.length, dates: tr.missed.map((d) => day(d, 'EEE d MMM')).join(', ') }, language)}</p>}
            <div>
              <p className="text-caption font-semibold mb-1.5">{t.reliefTitle}</p>
              {reliefTotal === 0 ? (
                <p className="text-control" style={muted}>{t.reliefNone}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {tr.relief.map((n, i) => (
                    <li key={i} className="grid grid-cols-[5.5rem_1fr_1.5rem] items-center gap-2 text-control">
                      <span>{i18n.medications.relief[i]}</span>
                      <span className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--chip-bg, var(--color-surface-raised))' }}>
                        <span className="block h-full rounded-full" style={{ width: `${(n / reliefTotal) * 100}%`, background: 'var(--pharmacy-pill)' }} />
                      </span>
                      <span className="text-right font-semibold tabular-nums">{n}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {tr.painWith !== undefined && tr.painWithout !== undefined && <p className="text-control">{format(t.painWith, { a: nf.format(tr.painWith), b: nf.format(tr.painWithout) }, language)}</p>}
          </div>
        )}
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-28">
      <div className="flex items-center gap-2 -ml-2">
        <button type="button" onClick={onBack} aria-label={i18n.mdph.back} className="w-11 h-11 rounded-[var(--radius-control)] flex items-center justify-center shrink-0" style={{ color: 'var(--color-brand)' }}>
          <IconArrowLeft size={22} aria-hidden />
        </button>
        <h1 ref={headingRef} tabIndex={-1} className="text-title font-semibold outline-none">
          {t.row}
        </h1>
      </div>
      <p className="text-body px-1 -mt-2" style={muted}>
        {format(t.since, { from: day(view.from, 'd MMMM'), to: day(view.to, 'd MMMM') }, language)}
      </p>

      <Card>
        <SectionTitle>{t.questionsTitle}</SectionTitle>
        {questions.length === 0 ? (
          <p className="text-control" style={muted}>{t.questionsNone}</p>
        ) : (
          <ul>
            {questions.map((q, i) => (
              <li key={q} className="flex items-start justify-between gap-3 py-1.5">
                <span className="flex items-start gap-2.5 text-body font-semibold">
                  <IconHelpCircle size={22} aria-hidden className="shrink-0" style={{ color: 'var(--color-brand)' }} />
                  {q}
                </span>
                <button type="button" onClick={() => saveQuestions(questions.filter((_, j) => j !== i))} aria-label={format(t.removeQuestion, { q }, language)} className="min-h-11 min-w-11 -my-2 text-control shrink-0" style={muted}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        {questions.length < MAX_PHARMACY_QUESTIONS && (
          <form
            className="flex gap-2 mt-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!question.trim()) return
              saveQuestions([...questions, question])
              setQuestion('')
            }}
          >
            <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={MAX_QUESTION_LENGTH} placeholder={t.questionPlaceholder} aria-label={t.questionsTitle} className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none" style={field} />
            <button type="submit" disabled={!question.trim()} className="min-h-11 text-control font-semibold underline underline-offset-4 shrink-0 disabled:opacity-40" style={{ color: 'var(--color-brand)' }}>
              {t.addQuestion}
            </button>
          </form>
        )}
      </Card>

      {view.treatments.length === 0 ? (
        <Card>
          <p className="text-body">{t.empty}</p>
        </Card>
      ) : (
        <>
          {view.treatments.map(card)}
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-caption px-1" style={muted} aria-hidden>
            <span className="inline-flex items-center gap-1.5"><span className="w-4 h-2.5 rounded-full" style={{ background: 'var(--pharmacy-pill)' }} />{t.legendTaken}</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-4 h-2.5 rounded-full" style={{ boxShadow: 'inset 0 0 0 1.5px var(--pharmacy-pill)' }} />{t.legendMissed}</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-4 h-2.5 rounded-full" style={{ background: 'var(--pharmacy-none)' }} />{t.legendNone}</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-4 flex justify-center"><span className="w-1 h-1 rounded-full" style={{ background: 'var(--color-ink-muted)', opacity: 0.5 }} /></span>{t.legendBlank}</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: 'var(--pharmacy-effect)' }} />{t.legendEffect}</span>
          </p>
        </>
      )}

      {view.stopped.length > 0 && (
        <Card>
          <SectionTitle>{t.stoppedTitle}</SectionTitle>
          <ul className="flex flex-col">
            {view.stopped.map((s) => (
              <li key={s.med.id} className="flex justify-between gap-3 py-1.5 text-control">
                <span className="font-semibold">{s.med.name}</span>
                <span className="text-right" style={muted}>
                  {[format(t.stoppedLine, { date: day(s.end, 'd MMMM yyyy') }, language), s.reason ? i18n.medications.stopReasons[s.reason].toLocaleLowerCase(language) : null].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-caption px-1" style={muted}>
        {t.footer}
      </p>
    </div>
  )
}
