import { useEffect, useId, useRef, useState } from 'react'
import { format as formatDate } from 'date-fns'
import { IconArrowLeft, IconCheck } from '@tabler/icons-react'
import { useLoggedEntries } from '../hooks/useEntries'
import { useSettings } from '../hooks/useSettings'
import { useFlares } from '../hooks/useFlares'
import { updateSettings } from '../db'
import { format, quoted, useLanguage, useLocale, useTranslation } from '../i18n'
import { shiftISO, todayISO } from '../lib/dates'
import { colorForPainValue } from '../lib/painWeather'
import { kindOf, MAX_GOAL_LENGTH, withGoal } from '../lib/consultation'
import { flaresOverlapping } from '../lib/flares'
import { factorCompare, factorValue, mostNoted, onPainScale, PSY_SECTIONS, psyWindow, shownFactors, type PsyFactor, type PsySection } from '../lib/psySession'
import { Card, SectionTitle } from '../components/ui/Card'

const muted = { color: 'var(--color-ink-muted)' }
const field = { background: 'var(--color-input)', color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 1px var(--color-input-ring)' }

/** A tick box drawn as the app's own: a filled square with a check, an outlined one when off. */
function Tick({ on, title, hint, onChange }: { on: boolean; title: string; hint?: string; onChange: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={onChange} className="w-full flex items-start gap-3 py-2.5 text-left min-h-11 border-t first:border-t-0" style={{ borderColor: 'var(--color-hairline)' }}>
      <span className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5" style={on ? { background: 'var(--psy-accent)', color: 'var(--color-surface)' } : { boxShadow: 'inset 0 0 0 2px var(--color-hairline)' }} aria-hidden>
        {on && <IconCheck size={16} stroke={3} />}
      </span>
      <span className="min-w-0">
        <span className="block text-body font-semibold">{title}</span>
        {hint && <span className="block text-caption" style={muted}>{hint}</span>}
      </span>
    </button>
  )
}

/**
 * « Pour ta séance »: first « Avant ta séance », where the person ticks what the screen will show (the notes never by default), then the screen
 * itself: pain with mood, stress or sleep on one curve since the last session, the comparison over eight weeks, the words, what helped, and
 * what they want to talk about. Shown, never sent; nothing in it says what causes what.
 */
export function PsySessionPage({ onBack }: { onBack: () => void }) {
  const i18n = useTranslation()
  const t = i18n.psySession
  const language = useLanguage()
  const { dateFnsLocale, intlLocale } = useLocale()
  const settings = useSettings()
  const entries = useLoggedEntries() ?? []
  const flares = useFlares()
  const today = todayISO()
  const ids = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Sorted already today: straight to the screen; « Changer ce que je montre » goes back to the sorting.
  const [step, setStep] = useState<'prepare' | 'show'>(settings.psySortedOn === today && settings.psySections ? 'show' : 'prepare')
  const [picked, setPicked] = useState<string | null>(null)
  const [sections, setSections] = useState<PsySection[]>(settings.psySections ?? [...PSY_SECTIONS])
  const [notes, setNotes] = useState<Set<string>>(new Set())
  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus()
  }, [step])

  const day = (iso: string, f: string) => formatDate(new Date(iso + 'T00:00:00'), f, { locale: dateFnsLocale })
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
  const plain = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 })
  const { from, session } = psyWindow(settings.pastConsultations, today)
  const dates = Array.from({ length: Math.round((Date.parse(today) - Date.parse(from)) / 86_400_000) + 1 }, (_, i) => shiftISO(from, i))
  const byDate = new Map(entries.map((e) => [e.date, e]))
  const factors = shownFactors(entries, from, today)
  const [factor, setFactor] = useState<PsyFactor | undefined>(factors[0])
  const f = factor && factors.includes(factor) ? factor : factors[0]
  const compare = f ? factorCompare(entries, f, today) : null
  const words = mostNoted(entries, from, today, (e) => e.painWords)
  const helped = mostNoted(entries, from, today, (e) => e.positiveActions)
  const withNotes = entries.filter((e) => e.date >= from && e.date <= today && e.notes?.trim()).sort((a, b) => b.date.localeCompare(a.date))
  const hard = flares ? flaresOverlapping(flares.episodes, from, today) : []
  const c = settings.consultation
  const psyNext = c && kindOf(c) === 'psy' && c.date >= today ? c : undefined
  const has = (s: PsySection) => sections.includes(s)
  const toggle = (s: PsySection) => setSections((list) => (list.includes(s) ? list.filter((x) => x !== s) : [...list, s]))
  const since = session ? format(t.sinceSession, { date: day(session, 'EEEE d MMMM') }, language) : t.sinceDays

  const header = (title: string) => (
    <div className="flex items-center gap-2 -ml-2">
      <button type="button" onClick={step === 'show' ? () => setStep('prepare') : onBack} aria-label={i18n.mdph.back} className="w-11 h-11 rounded-[var(--radius-control)] flex items-center justify-center shrink-0" style={{ color: 'var(--color-brand)' }}>
        <IconArrowLeft size={22} aria-hidden />
      </button>
      <h1 ref={headingRef} tabIndex={-1} className="text-title font-semibold outline-none">
        {title}
      </h1>
    </div>
  )
  const talk = psyNext?.goal

  if (step === 'prepare') {
    return (
      <div className="flex flex-col gap-4 px-4 pt-4 pb-28">
        {header(t.prepareTitle)}
        <p className="text-body px-1 -mt-2" style={muted}>
          {since}. {t.prepareIntro}
        </p>
        <Card>
          <div className="flex flex-col">
            <Tick on={has('days')} title={t.sectionDays} hint={t.sectionDaysHint} onChange={() => toggle('days')} />
            <Tick on={has('compare')} title={t.sectionCompare} hint={t.sectionCompareHint} onChange={() => toggle('compare')} />
            <Tick on={has('words')} title={t.sectionWords} hint={words.map((w) => w.text).join(', ') || t.none} onChange={() => toggle('words')} />
            <Tick on={has('helped')} title={t.sectionHelped} hint={helped.map((h) => h.text).join(', ') || t.none} onChange={() => toggle('helped')} />
          </div>
        </Card>
        {withNotes.length > 0 && (
          <Card>
            <SectionTitle>{t.notesTitle}</SectionTitle>
            <p className="text-caption mb-1" style={muted}>{t.notesHint}</p>
            <div className="flex flex-col">
              {withNotes.map((e) => (
                <Tick
                  key={e.date}
                  on={notes.has(e.date)}
                  title={day(e.date, 'EEEE d MMMM')}
                  hint={quoted(`${e.notes!.trim().slice(0, 140)}${e.notes!.trim().length > 140 ? '…' : ''}`, language)}
                  onChange={() => setNotes((s) => { const n = new Set(s); if (n.has(e.date)) n.delete(e.date); else n.add(e.date); return n })}
                />
              ))}
            </div>
          </Card>
        )}
        <Card>
          <label htmlFor={`${ids}-talk`} className="block">
            <SectionTitle>{t.talkTitle}</SectionTitle>
          </label>
          {psyNext ? (
            <textarea
              id={`${ids}-talk`}
              key={psyNext.goal ?? ''}
              defaultValue={psyNext.goal ?? ''}
              maxLength={MAX_GOAL_LENGTH}
              rows={3}
              placeholder={t.talkPlaceholder}
              onBlur={(e) => {
                if (e.target.value.trim() !== (psyNext.goal ?? '')) void updateSettings({ consultation: withGoal(psyNext, e.target.value) })
              }}
              className="w-full rounded-xl px-3.5 py-2.5 text-body outline-none"
              style={field}
            />
          ) : (
            <p className="text-control" style={muted}>{t.talkNoAppointment}</p>
          )}
        </Card>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            void updateSettings({ psySections: sections, psySortedOn: today })
            setStep('show')
          }}
        >
          {t.showButton}
        </button>
      </div>
    )
  }

  // The curve: pain and the chosen factor on one 0–10 height, the harder days as a soft band behind.
  const W = 320
  const H = 132
  const x = (i: number) => (dates.length === 1 ? W / 2 : 8 + (i * (W - 16)) / (dates.length - 1))
  const y = (v: number) => H - 8 - (v * (H - 16)) / 10
  const path = (get: (d: string) => number | undefined) => {
    let out = ''
    let pen = false
    dates.forEach((d, i) => {
      const v = get(d)
      if (v === undefined) {
        pen = false
        return
      }
      out += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)} `
      pen = true
    })
    return out
  }
  const painOf = (d: string) => byDate.get(d)?.painLevel
  const factorOf = (d: string) => {
    const e = byDate.get(d)
    const v = e && f ? factorValue(e, f) : undefined
    return v === undefined || !f ? undefined : onPainScale(f, v)
  }
  const anything = has('days') || has('compare') || has('words') || has('helped') || notes.size > 0 || !!talk
  const chips = factors.length > 1 && (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.sectionDaysHint}>
      {factors.map((k) => (
        <button key={k} type="button" aria-pressed={k === f} onClick={() => setFactor(k)} className="min-h-9 px-3.5 rounded-full text-control font-semibold" style={k === f ? { background: 'var(--psy-accent)', color: 'var(--color-surface)' } : { background: 'var(--chip-bg, var(--color-surface-raised))' }}>
          {t.factor[k]}
        </button>
      ))}
    </div>
  )

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-28">
      {header(t.title)}
      <p className="text-body px-1 -mt-2" style={muted}>
        {[psyNext ? format(t.withWho, { who: psyNext.doctor || i18n.consultation.kindPsy, date: day(psyNext.date, 'EEEE d MMMM') }, language) : null, since].filter(Boolean).join(' · ')}
      </p>

      {!anything && (
        <Card>
          <p className="text-body">{t.nothing}</p>
        </Card>
      )}

      {has('days') && f && (
        <Card>
          <SectionTitle>{t.chartTitle[f]}</SectionTitle>
          {chips}
          <svg viewBox={`0 0 ${W} ${H + 16}`} className="w-full h-auto mt-3" role="img" aria-label={`${t.chartTitle[f]}, ${since.toLocaleLowerCase(language)}`}>
            {hard.map((h) => {
              const a = Math.max(0, dates.indexOf(h.start < from ? from : h.start))
              const b = dates.indexOf(h.end > today ? today : h.end)
              const bEnd = b < 0 ? dates.length - 1 : b
              // A thin band along the bottom, not a block behind the curves: it stays readable when the harder days fill the window.
              return <rect key={h.start} x={x(a) - 4} y={H - 5} width={x(bEnd) - x(a) + 8} height={5} rx={2.5} fill="var(--psy-accent)" opacity={0.35} />
            })}
            {session && dates.includes(session) && (
              <g>
                <line x1={x(dates.indexOf(session))} x2={x(dates.indexOf(session))} y1={4} y2={H - 8} stroke="var(--psy-accent)" strokeWidth={1.2} strokeDasharray="2 3" />
                <text x={x(dates.indexOf(session)) + 4} y={11} fontSize={10} fill="var(--psy-accent)">{t.chartSession}</text>
              </g>
            )}
            {picked && dates.includes(picked) && <line x1={x(dates.indexOf(picked))} x2={x(dates.indexOf(picked))} y1={0} y2={H} stroke="var(--color-hairline)" strokeWidth={10} strokeLinecap="round" opacity={0.6} />}
            <path d={path(factorOf)} fill="none" stroke="var(--psy-accent)" strokeWidth={2.2} strokeDasharray="5 4" strokeLinecap="round" />
            <path d={path(painOf)} fill="none" stroke="var(--color-ink-muted)" strokeWidth={2.4} strokeLinejoin="round" />
            {dates.map((d, i) => {
              const v = painOf(d)
              return v === undefined ? null : <circle key={d} cx={x(i)} cy={y(v)} r={4} fill={colorForPainValue(v)} stroke="var(--color-surface)" strokeWidth={1.5} />
            })}
            {dates.map((d, i) => (
              <rect key={`h${d}`} x={x(i) - W / dates.length / 2} y={0} width={W / dates.length} height={H + 16} fill="transparent" onClick={() => setPicked(picked === d ? null : d)} style={{ cursor: 'pointer' }} />
            ))}
            {dates.map((d, i) =>
              i % Math.ceil(dates.length / 7) === 0 || i === dates.length - 1 ? (
                <text key={`t${d}`} x={x(i)} y={H + 13} textAnchor="middle" fontSize={10} fill="var(--color-ink-muted)">
                  {day(d, 'd')}
                </text>
              ) : null,
            )}
          </svg>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-caption mt-2" style={muted} aria-hidden>
            <span className="inline-flex items-center gap-1.5"><span className="w-4 h-0.5 rounded" style={{ background: 'var(--color-ink-muted)' }} />{t.chartLegendPain}</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed" style={{ borderColor: 'var(--psy-accent)' }} />{t.factor[f].toLocaleLowerCase(language)}</span>
            {hard.length > 0 && <span className="inline-flex items-center gap-1.5"><span className="w-4 h-[5px] rounded-full" style={{ background: 'var(--psy-accent)', opacity: 0.35 }} />{t.chartLegendHard}</span>}
          </p>
          {picked && (() => {
            const e = byDate.get(picked)
            const v = e && f ? factorValue(e, f) : undefined
            return (
              <p className="text-control mt-2 rounded-xl px-3 py-2" style={{ background: 'var(--psy-soft)' }} aria-live="polite">
                <span className="font-semibold">{day(picked, 'EEEE d MMMM')}</span>
                {' · '}
                {e ? [format(t.dayPain, { n: plain.format(e.painLevel) }, language), v !== undefined ? format(t.dayFactor[f], { n: plain.format(v) }, language) : null].filter(Boolean).join(' · ') : t.dayNothing}
              </p>
            )
          })()}
          {f === 'sleep' && <p className="text-caption mt-1" style={muted}>{t.chartSleepScale}</p>}
          <p className="text-caption mt-1" style={muted}>{t.chartTapHint}</p>
        </Card>
      )}

      {has('compare') && f && (
        <Card>
          <SectionTitle>{t.compareTitle}</SectionTitle>
          {!has('days') && chips}
          {!compare ? (
            <p className="text-control mt-2" style={muted}>{format(t.compareNotEnough, { factor: t.factorInSentence[f] }, language)}</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 mt-2">
                {([['worse', compare.worse], ['better', compare.better]] as const).map(([k, s]) => (
                  <div key={k} className="rounded-2xl p-3 flex flex-col gap-1" style={{ background: k === 'worse' ? 'var(--psy-soft)' : 'var(--chip-bg, var(--color-surface-raised))' }}>
                    <span className="text-caption leading-snug min-h-[2.6em]" style={muted}>{t[k][f]}</span>
                    <span className="sky-title text-[30px] leading-none font-extrabold tabular-nums">{nf.format(s.mean)}</span>
                    <span className="text-caption" style={muted}>{format(t.compareMean, { n: s.n }, language)}</span>
                  </div>
                ))}
              </div>
              {!compare.clear && <p className="text-control mt-2">{t.compareNoGap}</p>}
            </>
          )}
          <p className="text-caption mt-2" style={muted}>{t.caveat}</p>
        </Card>
      )}

      {has('words') && words.length > 0 && (
        <Card>
          <SectionTitle>{t.sectionWords}</SectionTitle>
          <ul className="flex flex-wrap gap-1.5">
            {words.map((w) => (
              <li key={w.text} className="rounded-full px-3 py-1.5 text-control font-semibold" style={{ background: 'var(--chip-bg, var(--color-surface-raised))' }}>
                {w.text}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {has('helped') && helped.length > 0 && (
        <Card>
          <SectionTitle>{t.sectionHelped}</SectionTitle>
          <ul className="flex flex-col">
            {helped.map((h) => (
              <li key={h.text} className="flex justify-between gap-3 py-1.5 text-control">
                <span className="font-semibold">{h.text}</span>
                <span style={muted}>{format(t.helpedTimes, { n: h.n }, language)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {notes.size > 0 && (
        <Card>
          <SectionTitle>{t.notesTitle}</SectionTitle>
          <ul className="flex flex-col gap-2">
            {withNotes
              .filter((e) => notes.has(e.date))
              .map((e) => (
                <li key={e.date}>
                  <span className="block text-caption" style={muted}>{day(e.date, 'EEEE d MMMM')}</span>
                  <span className="block text-body">{e.notes!.trim()}</span>
                </li>
              ))}
          </ul>
        </Card>
      )}

      {talk && (
        <Card>
          <SectionTitle>{t.talkTitle}</SectionTitle>
          <p className="text-body rounded-xl px-3.5 py-2.5" style={{ background: 'var(--psy-soft)' }}>{talk}</p>
        </Card>
      )}

      <button type="button" onClick={() => setStep('prepare')} className="self-start min-h-11 px-1 text-control font-semibold underline underline-offset-4" style={{ color: 'var(--color-brand)' }}>
        {t.changeLink}
      </button>
      <p className="text-caption px-1" style={muted}>{t.footer}</p>
    </div>
  )
}
