import { createContext, createElement, isValidElement, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { IconActivityHeartbeat, IconBodyScan, IconBook2, IconBulb, IconCalendar, IconCalendarWeek, IconChartDots, IconChartLine, IconClipboardCheck, IconCloudStorm, IconHeart, IconHeartbeat, IconInfoCircle, IconLeaf, IconListCheck, IconListDetails, IconMessageQuestion, IconMoodSmile, IconMoon, IconNotes, IconPill, IconRuler2, IconStretching, IconSun, IconSunrise, type Icon as TablerIcon } from '@tabler/icons-react'
import { periodDayOf } from '../../lib/periodDay'
import { lateCount } from '../../lib/lateEntries'
import { WEATHER_BANDS, byWeatherBand, groupByWeather, simpleDayCount } from '../../lib/simpleVersion'
import { dayMix, type MixDirection } from '../../lib/dayMix'
import { timelineItems, type TimelineItem } from '../../lib/trendsTimeline'
import { treatmentEvents } from '../../lib/treatmentEvents'
import { treatmentEventText } from '../trends/treatmentEventText'
import { getTranslations } from '../../i18n'
import { followLines } from '../consultation/decisionTexts'
import './report.css'
import type { LoggedEntry } from '../../db/types'
import { DRAW_ORDER, pieces, type View } from '../../lib/bodyOutlines'
import { zoneSummary } from '../../lib/bodyZones'
import { periodOn } from '../../lib/medications'
import { formatIllnessList } from '../../lib/illnessNames'
import {
  association,
  pressureChange,
  collapseDoublePeriod,
  compareContext,
  daysWithRescueMedication,
  flaresTile,
  meanOf,
  medicationReports,
  strengthIndex,
  tagShares,
  weeklyRows,
  type Association,
  type ContextComparison,
  type PainStats,
  type WeekRow,
} from '../../lib/report'
import type { FlareEpisode } from '../../lib/flares'
import { actionInSentence, type Lead } from '../../lib/leads'
import type { ReportTrial } from '../../lib/leadTrial'
import { DEFAULT_REVIEW_OPTIONS, type TreatmentReview } from '../../lib/treatmentReview'
import { CONTEXT_KEYS, type ContextKey, type TreatmentEvent } from '../../lib/flareContext'
import { PainCalendar, PainChart, PainHistogram, SmallMultiple, TreatmentTimeline } from './ReportCharts'
import { MIX_COLORS, R, RELIEF_COLORS, rampColor } from './reportColors'
import { homeGoalParts, isExercisesLabel, isSessionLabel, type HomeReading } from '../../lib/physio'
import { SYMPTOMS, type ReportData } from './reportData'
import type { ReportFormat } from './reportFormat'
import { REFERENCES } from '../../lib/references'
import { buildSheets, findCut, rowsBlock, rowsToc, type Block, type Cut } from './pagination'
import { summarizeMorningStiffness } from '../../lib/stiffnessSummary'
import { FLAT_BELOW, trend, type Trend } from '../../lib/trend'
import { AppLogo } from '../ui/AppLogo'
import { summarizeNightWakings } from '../../lib/nightWakings'
import { otherIndicatorLines } from '../../lib/indicatorLines'
import { ownLines } from '../../lib/ownSummary'
import { isPaletteWord } from '../../lib/painWords'
import { summarizeHeadaches } from '../../lib/indicatorSummaries'
import { MORNING_STIFFNESS_BANDS } from '../../db/types'


/** The dashboard chart's viewBox width: its card's inner width in CSS pixels
 * (two thirds of the 182 mm text width, less the gap and padding), so the
 * chart prints at the same scale as the full-width ones. */
const DASH_CHART_WIDTH = 430

/** How many levels the report's headings sit below the page's own: 0 when
 * printed (the report is the whole document), 2 in the on-screen preview,
 * where it lives under the page title and the "Preview" heading. */
const HeadingOffset = createContext(0)

/** The round pastille that opens a title or a figure, tinted by what it speaks of, as in the app. Always light: it prints as a pale grey. */
const TONES = {
  pain: { bg: '#fdeaea', ink: '#b3261e' },
  severe: { bg: '#fff1dc', ink: '#9a5b00' },
  flare: { bg: '#ece4f8', ink: '#574a7a' },
  sleep: { bg: '#e8e9fb', ink: '#3b3fa6' },
  body: { bg: '#ddf3f0', ink: '#0f766e' },
  meds: { bg: '#e4f4ea', ink: '#1c7a4a' },
  brand: { bg: '#e3eef6', ink: '#0d5c8c' },
} as const
type Tone = keyof typeof TONES

function Pastille({ tone, icon: I, size = 26 }: { tone: Tone; icon: TablerIcon; size?: number }) {
  return (
    <span className="r-pastille" style={{ width: size, height: size, background: TONES[tone].bg, color: TONES[tone].ink }} aria-hidden>
      <I size={Math.round(size * 0.62)} stroke={1.8} />
    </span>
  )
}

/** What every section of the report is about, and so which pastille opens its title: the same for the same subject on every page and in both variants. */
const KINDS = {
  pain: { icon: IconChartLine, tone: 'pain' },
  calendar: { icon: IconCalendar, tone: 'pain' },
  zones: { icon: IconBodyScan, tone: 'pain' },
  flares: { icon: IconCloudStorm, tone: 'flare' },
  treatments: { icon: IconPill, tone: 'meds' },
  habits: { icon: IconLeaf, tone: 'meds' },
  physio: { icon: IconStretching, tone: 'meds' },
  symptoms: { icon: IconHeartbeat, tone: 'body' },
  stiffness: { icon: IconSunrise, tone: 'body' },
  indicators: { icon: IconListDetails, tone: 'body' },
  sleep: { icon: IconMoon, tone: 'sleep' },
  keyPoints: { icon: IconListCheck, tone: 'brand' },
  compare: { icon: IconChartDots, tone: 'brand' },
  weekdays: { icon: IconCalendarWeek, tone: 'brand' },
  decisions: { icon: IconClipboardCheck, tone: 'brand' },
  goodDays: { icon: IconSun, tone: 'brand' },
  noticed: { icon: IconBulb, tone: 'brand' },
  agenda: { icon: IconMessageQuestion, tone: 'brand' },
  notes: { icon: IconNotes, tone: 'brand' },
  method: { icon: IconInfoCircle, tone: 'brand' },
  references: { icon: IconBook2, tone: 'brand' },
} as const satisfies Record<string, { icon: TablerIcon; tone: Tone }>
type Kind = keyof typeof KINDS

/** A title of the report. With a `kind` it opens with its pastille; without one it is a plain sub-heading. */
function H({ level, children, kind }: { level: 1 | 2 | 3; children: ReactNode; kind?: Kind }) {
  const offset = useContext(HeadingOffset)
  const k = kind ? KINDS[kind] : null
  return createElement(
    `h${Math.min(6, level + offset)}`,
    { className: `r-h${level}${k ? ' has-icon' : ''}` },
    k ? <Pastille tone={k.tone} icon={k.icon} size={level === 2 ? 26 : 22} /> : null,
    children
  )
}

/** The report as A4 page sections, to wrap in an element with class "report".
 * `cuts` move overflowing content to continuation sheets; the instance given
 * `onCut` measures its sheets (so it must be laid out) and reports the next
 * cut needed, until everything fits. */
export function ReportDocument({
  data,
  headingOffset = 0,
  cuts = [],
  onCut,
}: {
  data: ReportData
  headingOffset?: number
  cuts?: Cut[]
  onCut?: (cut: Cut) => void
}) {
  const { options, f, p } = data
  // Built once per report: each cut found while measuring renders the report again, and the same
  // elements let React skip the blocks that did not move (charts, associations over all entries).
  const layout = useMemo(() => (data.options.variant === 'gp' ? { pages: gpPages(data), labels: undefined } : painClinicLayout(data)), [data])
  const pages = layout.pages
  const running = options.variant === 'gp' ? f.t.runningGp : f.t.runningPainClinic
  const sheets = buildSheets(pages, cuts)
  const sectionRefs = useRef<HTMLElement[]>([])
  // Where each section of the contents line starts.
  const tocPages = tocPagesOf(pages, sheets)
  useLayoutEffect(() => {
    if (!onCut) return
    const cut = findCut(sectionRefs.current, sheets, cuts)
    if (cut) onCut(cut)
  })

  return (
    <HeadingOffset.Provider value={headingOffset}>
      <TocPages.Provider value={tocPages}>
      {sheets.map((sheet, i) => (
        <section
          className={`report-page${options.variant === 'gp' ? ' gp' : ''}`}
          key={i}
          ref={(el) => {
            if (el) sectionRefs.current[i] = el
          }}
        >
          <div className="r-running">
            <span className="r-brand">
              <AppLogo size={15} className="r-logo" />
              OUCH · {running}
              {options.patientName && (
                <>
                  {' · '}
                  <span className="r-who">{options.patientName}</span>
                </>
              )}
              {layout.labels && <span className="r-part-name"> · {sheetLabel(layout.labels, sheet, f)}</span>}
            </span>
            <span className="num">
              {f.fullDate(p.start)} → {f.fullDate(p.end)}
            </span>
          </div>
          {options.demo && <div className="r-demo">{f.t.demoBand}</div>}
          <div className="r-body">
            {sheet.parts.map((part) => (
              <div className="r-part" data-part key={`${part.page}-${part.block}-${part.from}`}>
                {part.node}
              </div>
            ))}
          </div>
          <div className="r-foot">
            <span>{f.format(f.t.footer, { date: f.fullDate(p.end) })}</span>
            <span className="num">{f.format(f.t.page, { n: i + 1, total: sheets.length })}</span>
          </div>
        </section>
      ))}
      </TocPages.Provider>
    </HeadingOffset.Provider>
  )
}

/** " (continued)" after the heading of a list or table split across sheets. */
function Continued({ f, on }: { f: ReportFormat; on: boolean }) {
  return on ? <span className="r-hint"> ({f.t.continued})</span> : null
}

// ---------------------------------------------------------------------------
// Variants

// Pages are lists of blocks, not rendered as arrays: each block is placed in
// its own keyed wrapper (see ReportDocument), so the blocks need no key.
/* oxlint-disable react/jsx-key */

function gpPages(d: ReportData): Block[][] {
  const { f } = d
  const keyPoints = keyPointItems(d)
  const notes = noteItems(d, false)
  const timeline = reportTimelineItems(d)
  const hasAgenda = agendaItems(d).length > 0
  const toc: TocEntry[] = [
    { id: 'curve', label: f.t.painChart },
    ...(timeline.length > 0 ? [{ id: 'timeline', label: f.all.trends.timelineTitle }] : []),
    ...(d.meds.length > 0 ? [{ id: 'treatments', label: f.t.treatments }] : []),
    { id: 'symptoms', label: `${f.t.symptoms} · ${f.t.zones}` },
    ...(d.options.includeNotes && notes.length > 0 ? [{ id: 'notes', label: f.t.notes }] : []),
    { id: 'method', label: f.t.method },
  ]
  return [
    // Page 1, « en une minute »: who, in a sentence, what the patient wants to bring up, then what changed, the decision taken last
    // time and what followed, the treatments taken as needed against the period before, and the patient's note after the last appointment. The curve,
    // the days by intensity and the rest follow on page 2.
    [
      <Header d={d} />,
      <Brief d={d} />,
      hasAgenda && <Agenda d={d} />,
      <>
        <H level={2} kind="pain">{f.t.oneMinChanged}</H>
        <GpTiles d={d} />
      </>,
      d.decided && <DecisionsBlock d={d} />,
      asNeededRows(d).length > 0 && <AsNeededBlock d={d} />,
      !!d.options.lastNote && <LastNote d={d} />,
      <Toc entries={toc} f={f} />,
    ],
    // Page 2: the curve and the days by intensity, what happened, the treatments, the symptoms and the zones.
    [
      <TocBlock id="curve">
        <div className="r-card r-chart">
          <H level={2} kind="pain">
            {f.t.painChart}
          </H>
          <p className="r-small" style={{ marginTop: -4 }}>
            {f.t.chartHint}
            {chartFlares(d).length > 0 && f.t.chartHintFlares}
          </p>
          <PainChart entries={d.all} p={d.p} f={f} width={DASH_CHART_WIDTH * 1.45} height={185} summary={painSummary(d)} flares={chartFlares(d)} />
        </div>
      </TocBlock>,
      <DayMix d={d} />,
      timeline.length > 0 && rowsBlock(timeline.length, (from, to, continued) => <ReportTimeline d={d} items={timeline} from={from} to={to} continued={continued} />, 'timeline'),
      d.meds.length > 0 &&
        rowsBlock(d.meds.length, (from, to, continued) => (
          <>
            <H level={2} kind="treatments">
              {f.t.treatments}
              <Continued f={f} on={continued} />
            </H>
            <TreatmentsTable d={d} detailed={false} from={from} to={to} />
          </>
        ), 'treatments'),
      d.physio && <PhysioBlock d={d} />,
      d.reviews.length > 0 && reviewBlock(d),
      d.marked.length > 0 && markedBlock(d),
      <TocBlock id="symptoms">
        <div className="r-grid2 wide-left">
          <div>
            <H level={2} kind="symptoms">{f.t.symptoms}</H>
            <SymptomsTable d={d} />
          </div>
          <div>
            <H level={2} kind="zones">{f.t.zones}</H>
            <ZoneBars d={d} limit={6} />
            <ZoneFacts d={d} full={false} />
          </div>
        </div>
      </TocBlock>,
    ],
    // Page 3: the key points, the habits, the comparison and the notes, then the method.
    [
      rowsBlock(keyPoints.length, (from, to, continued) => (
        <div className="r-card">
          <H level={2} kind="keyPoints">
            {f.t.keyPoints}
            <Continued f={f} on={continued} />
          </H>
          <KeyPointList items={keyPoints} from={from} to={to} />
        </div>
      )),
      d.compare && <CompareBlock d={d} />,
      d.options.includeStiffness && <StiffnessBlock d={d} />,
      d.options.includeNightWakings && <NightWakingsBlock d={d} />,
      <OtherIndicatorsBlock d={d} />,
      <OwnIndicatorsBlock d={d} />,
      d.weekdays && <WeekdaysBlock d={d} />,
      d.goodDays && <GoodDaysBlock d={d} />,
      (d.noticed.length > 0 || d.trials.length > 0) && <Noticed d={d} />,
      d.options.includeNotes &&
        notes.length > 0 &&
        rowsBlock(notes.length, (from, to, continued) => <Notes d={d} all={false} list={notes} from={from} to={to} continued={continued} />, 'notes'),
      <TocBlock id="method">
        <H level={2} kind="method">{f.t.method}</H>
        <div className="r-method">
          <p>{f.t.methodGp}</p>
          <Contributors d={d} plain />
          <LateEntries d={d} plain />
          <SimpleDays d={d} plain />
          <RestDays d={d} plain />
          <p>{f.t.trendNote}</p>
        </div>
      </TocBlock>,
      <References numbers={gpReferences(d)} title={f.t.references} />,
    ],
  ]
}

/** The pain clinic report: a summary page, then the detail in numbered parts, each starting its own page, named in the running band and in the contents on page 1. */
function painClinicLayout(d: ReportData): { pages: Block[][]; labels: string[] } {
  const { f, p } = d
  const symptoms = SYMPTOMS.filter((s) => meanOf(d.current, s.key))
  const keyPoints = keyPointItems(d)
  // Most days noted with the faces: the chart of the days by pain shows the five bands of the weather, not 11 levels with gaps.
  const grouped = groupByWeather(d.current)
  const weeks = weeklyRows(d.current, p)
  const notes = noteItems(d, true)
  const timeline = reportTimelineItems(d)
  const hasAgenda = agendaItems(d).length > 0
  const hasNotes = d.options.includeNotes && notes.length > 0

  const parts: { title: string; hint: string; blocks: Block[] }[] = [
    {
      title: f.t.partPain,
      hint: f.t.partPainHint,
      blocks: [
        rowsBlock(keyPoints.length, (from, to, continued) => (
          <>
            <H level={2} kind="keyPoints">
              {f.t.keyPoints}
              <Continued f={f} on={continued} />
            </H>
            <KeyPointList items={keyPoints} from={from} to={to} />
          </>
        )),
        timeline.length > 0 && rowsBlock(timeline.length, (from, to, continued) => <ReportTimeline d={d} items={timeline} from={from} to={to} continued={continued} />),
        <>
          <H level={3}>{grouped ? f.t.distributionBands : f.t.distribution}</H>
          <div className="r-legend">
            {d.painPrev && (
              <span>
                <i style={{ background: 'var(--r-prev)' }} />
                {f.format(f.t.distPrev, { n: d.painPrev.n })}
              </span>
            )}
            <span>
              <i style={{ background: 'var(--r-blue)' }} />
              {f.format(f.t.distCur, { n: d.pain?.n ?? 0 })}
            </span>
          </div>
          {grouped ? (
            <PainHistogram
              prev={d.painPrev ? byWeatherBand(d.painPrev.distribution) : null}
              cur={byWeatherBand(d.pain?.distribution ?? [])}
              f={f}
              labels={WEATHER_BANDS}
              label={f.t.distributionBands}
            />
          ) : (
            <PainHistogram prev={d.painPrev?.distribution ?? null} cur={d.pain?.distribution ?? []} f={f} />
          )}
        </>,
        <>
          <PainStatsTable d={d} />
          <p className="r-small">{f.t.categoriesNote}</p>
        </>,
        <>
          <H level={2} kind="pain">
            {f.t.evolution}{' '}
            <span className="r-hint">
              {f.t.chartHint}
              {chartFlares(d).length > 0 && f.t.chartHintFlares}
            </span>
          </H>
          <H level={3}>{f.t.painChart}</H>
          <PainChart entries={d.all} p={p} f={f} height={170} summary={painSummary(d)} flares={chartFlares(d)} />
        </>,
        d.flares.current.length > 0 &&
          rowsBlock(d.flares.current.length, (from, to, continued) => (
            <>
              <H level={3} kind="flares">
                {f.t.flaresTitle}
                <Continued f={f} on={continued} />
              </H>
              <FlaresTable d={d} from={from} to={to} />
              {to === d.flares.current.length && <p className="r-small">{f.t.flaresTableNote}</p>}
            </>
          )),
        d.marked.length > 0 && markedBlock(d),
        d.compare && <CompareBlock d={d} />,
        hasFlareContext(d) &&
          rowsBlock(d.flares.current.length, (from, to, continued) => (
            <>
              <H level={3} kind="flares">
                {f.t.flareContextTitle}
                <Continued f={f} on={continued} />
              </H>
              <FlareContextTable d={d} from={from} to={to} />
              {to === d.flares.current.length && <p className="r-small">{f.t.flareContextNote}</p>}
            </>
          )),
      ],
    },
    {
      title: f.t.partTreatments,
      hint: f.t.partTreatmentsHint,
      blocks: [
        d.decided && <DecisionsBlock d={d} />,
        d.meds.length > 0 ? (
          <>
            <H level={3} kind="treatments">{f.t.treatments}</H>
            <div className="r-legend">
              <span>
                <i style={{ background: 'var(--r-blue)' }} />
                {f.t.timelineScheduled}
              </span>
              <span>
                <i style={{ background: 'var(--r-orange)' }} />
                {f.t.timelineAsNeeded}
              </span>
            </div>
            <TreatmentTimeline entries={d.all} meds={medicationReports(d.all, d.medications, p)} p={p} f={f} />
          </>
        ) : (
          <>
            <H level={3} kind="treatments">{f.t.treatments}</H>
            <p className="r-small">{f.t.noTreatments}</p>
          </>
        ),
        d.reviews.length > 0 && reviewBlock(d),
        d.meds.length > 0 &&
          rowsBlock(d.meds.length, (from, to, continued) => (
            <>
              <H level={2} kind="treatments">
                {f.t.treatments} <span className="r-hint">{f.t.treatmentsSince}</span>
                <Continued f={f} on={continued} />
              </H>
              <TreatmentsTable d={d} detailed from={from} to={to} />
            </>
          )),
        d.meds.length > 0 &&
          rowsBlock(weeks.length, (from, to, continued) => (
            <>
              <H level={3} kind="treatments">
                {f.t.weekly}
                <Continued f={f} on={continued} />
              </H>
              <WeeklyTable d={d} weeks={weeks} from={from} to={to} />
            </>
          )),
      ],
    },
    {
      title: f.t.partSymptoms,
      hint: f.t.partSymptomsHint,
      blocks: [
        symptoms.length > 0 &&
          rowsBlock(symptoms.length, (from, to, continued) => (
            <>
              <H level={3} kind="symptoms">
                {f.t.symptoms}
                <Continued f={f} on={continued} />
              </H>
              {symptoms.slice(from, to).map((s, i) => {
                const [label, hint] = f.t.symptomLabels[s.key]
                const cur = meanOf(d.current, s.key)!
                const prev = meanOf(d.previous, s.key)
                const summary = prev ? `${f.format(f.t.before, { v: f.nf(prev.mean) })} → ${f.nf(cur.mean)}` : f.nf(cur.mean)
                return (
                  <div key={s.key} data-row>
                    <SmallMultiple
                      entries={d.all}
                      get={(e) => e[s.key]}
                      label={label}
                      hint={hint}
                      max={s.max}
                      summary={summary}
                      // The date axis goes under the last chart of each sheet.
                      last={from + i === to - 1}
                      p={p}
                      f={f}
                    />
                  </div>
                )
              })}
            </>
          )),
        d.options.includeStiffness && <StiffnessBlock d={d} />,
        d.options.includeNightWakings && <NightWakingsBlock d={d} />,
        <OtherIndicatorsBlock d={d} />,
        <OwnIndicatorsBlock d={d} />,
      ],
    },
    {
      title: f.t.partContext,
      hint: f.t.partContextHint,
      blocks: [
        <NonDrug d={d} />,
        d.physio && <PhysioBlock d={d} />,
        <>
          <H level={2} kind="calendar">{f.t.calendar}</H>
          <PainCalendar entries={d.all} p={p} f={f} />
          <div className="r-legend" style={{ marginTop: 4 }}>
            0
            {[0, 2, 4, 6, 8, 10].map((v) => (
              <i key={v} style={{ background: rampColor(v), marginRight: 0, boxShadow: v <= 3 ? 'inset 0 0 0 0.5px var(--r-prev)' : undefined }} />
            ))}
            10 ·
            <span>
              <i style={{ border: '1px dashed var(--r-axis)', background: 'none' }} />
              {f.t.notLogged}
            </span>
            <span>
              <i style={{ border: '1.5px solid var(--r-ink)', background: 'none' }} />
              {f.t.consultation}
            </span>
          </div>
        </>,
        <>
          <H level={2} kind="zones">{f.t.zones}</H>
          <div className="r-grid2">
            <ZoneFigure d={d} />
            <div>
              <ZoneBars d={d} limit={10} />
              <ZoneFacts d={d} full />
            </div>
          </div>
          <p className="r-small">{f.t.zonesWpi}</p>
        </>,
        d.weekdays && <WeekdaysBlock d={d} />,
        d.goodDays && <GoodDaysBlock d={d} />,
        (d.noticed.length > 0 || d.trials.length > 0) && <Noticed d={d} />,
        <Associations d={d} />,
      ],
    },
    // The patient's notes (what they want to bring up is on the summary): left out when there are none.
    ...(d.options.lastNote || hasNotes
      ? [
          {
            title: f.t.partNotes,
            hint: f.t.partNotesHint,
            blocks: [
              !!d.options.lastNote && <LastNote d={d} />,
              hasNotes && rowsBlock(notes.length, (from, to, continued) => <Notes d={d} all list={notes} from={from} to={to} continued={continued} />),
            ] as Block[],
          },
        ]
      : []),
    {
      title: f.t.partMethod,
      hint: f.t.partMethodHint,
      blocks: [
        <>
          <H level={2} kind="method">{f.t.method}</H>
          <div className="r-method">
            {[f.t.methodCollect, f.t.methodCalc, f.t.methodLimits].map((text) => {
              // "Collection. Daily diary…": the first word is a run-in heading.
              const cut = text.indexOf('. ') + 1
              return (
                <p key={cut + text.slice(0, 12)}>
                  <b>{text.slice(0, cut)}</b>
                  {text.slice(cut)}
                </p>
              )
            })}
            <p>{f.t.trendNote}</p>
          </div>
        </>,
        <References numbers={REFERENCES.flatMap((r, i) => (r.appOnly ? [] : [i + 1]))} title={f.t.references} uses={f.t} />,
      ],
    },
  ]

  const summary: Block[] = [
    <Header d={d} />,
    <Brief d={d} />,
    hasAgenda && <Agenda d={d} />,
    <>
      <H level={2} kind="pain">{f.t.intensity}</H>
      <Tiles d={d} detailed />
    </>,
    <DayMix d={d} />,
    <Completeness d={d} />,
    <Contributors d={d} />,
    <LateEntries d={d} />,
    <SimpleDays d={d} />,
    <RestDays d={d} />,
    <PartsToc parts={parts.map((part, i) => ({ id: `part-${i + 1}`, n: i + 1, title: part.title, hint: part.hint }))} f={f} />,
  ]
  return {
    pages: [summary, ...parts.map((part, i) => [
        <TocBlock id={`part-${i + 1}`}>
          <PartTitle n={i + 1} title={part.title} hint={part.hint} />
        </TocBlock>,
        ...part.blocks,
      ])],
    labels: [f.t.partSummary, ...parts.map((part, i) => `${i + 1} · ${part.title}`)],
  }
}

/* oxlint-enable react/jsx-key */

// ---------------------------------------------------------------------------
// Blocks

/** What the pain chart shows, in words: mean pain before and since. */
function painSummary({ f, pain, painPrev }: ReportData): string {
  const tile = f.t.tileMeanPain.toLocaleLowerCase()
  if (!pain) return ''
  return painPrev ? `${tile} ${f.format(f.t.before, { v: f.nf(painPrev.mean) })} → ${f.nf(pain.mean)}/10` : `${tile} ${f.nf(pain.mean)}/10`
}

function Header({ d }: { d: ReportData }) {
  const { f, p, options } = d
  return (
    <>
      <div className="r-titlebar">
        <Pastille tone="pain" icon={IconHeart} size={44} />
        <div>
          <H level={1}>{options.variant === 'gp' ? f.t.titleGp : f.t.titlePainClinic}</H>
          <div className="r-sub">{f.t.subtitle}</div>
        </div>
      </div>
      <div className="r-id">
        <div>
          <div className="r-k">{f.t.patient}</div>
          <div className="r-v">
            {options.patientName || '—'}
            {options.birthDate && <small> · {f.format(f.t.bornOn, { date: f.fullDate(options.birthDate) })}</small>}
          </div>
          {options.illnesses.length > 0 && (
            <div className="r-note">
              {f.format(options.illnesses.length === 1 ? f.t.declaredIllness : f.t.declaredIllnesses, {
                list: formatIllnessList(options.language, options.illnesses, options.illnessDetails),
              })}
            </div>
          )}
        </div>
        <div>
          <div className="r-k">{options.sinceConsultation ? f.t.periodSince : f.t.period}</div>
          <div className="r-v num">
            {f.fullDate(p.start)} → {f.fullDate(p.end)} <small>· {f.format(f.t.periodDays, { n: p.periodDays })}</small>
          </div>
          <div className="r-note">{f.format(f.t.comparedTo, { n: p.prevDays })}</div>
        </div>
        <div>
          <div className="r-k">{f.t.logged}</div>
          <div className="r-v num">
            {d.current.length} / {p.periodDays} <small>· {f.pct(d.current.length / p.periodDays)}</small>
          </div>
          <div className="r-note">{f.format(f.t.loggedPrev, { n: d.previous.length, days: p.prevDays })}</div>
        </div>
      </div>
      <div className="r-caveat">{f.t.caveat}</div>
    </>
  )
}

/** What the flare detection found in the reported period, in one or two sentences. */
function flareSentence(d: ReportData): string {
  const { f, p, flares } = d
  if (!flares.detectable) return f.t.flaresNotAssessable
  if (!flares.current.length) return f.t.flaresNone
  const longest = flares.current.reduce((a, b) => (b.days > a.days ? b : a))
  const prev = d.painPrev ? f.format(f.t.flaresPrev, { n: flares.previous.length, days: flares.previousDays }) : ''
  const sentences = [
    f.format(f.t.flares, { n: flares.current.length, days: flares.currentDays, share: f.pct(flares.currentDays / p.periodDays), prev }),
    f.format(f.t.flareLongest, {
      range: f.format(f.t.flareRange, { start: f.dayMonth(longest.start), end: f.dayMonth(longest.end) }),
      peak: longest.peak,
      base: f.nfx(longest.baseline),
    }),
  ]
  if (flares.current.some((e) => e.ongoing)) sentences.push(f.t.flareOngoing)
  return sentences.join(' ')
}

/** The key points, one sentence each. */
function keyPointItems(d: ReportData): string[] {
  const { f, pain, painPrev, p } = d
  if (!pain) return []
  const items: string[] = []

  if (painPrev && painPrev.mean > 0) {
    const delta = (pain.mean - painPrev.mean) / painPrev.mean
    items.push(
      `${f.format(f.t.painChange, { mean: f.nf(pain.mean), median: f.nfx(pain.median), prev: f.nf(painPrev.mean), delta: f.signedPct(delta) })} ${
        Math.abs(delta) >= 0.3 ? f.t.painChangeAbove : f.t.painChangeBelow
      }`
    )
  } else {
    items.push(f.format(f.t.painOnly, { mean: f.nf(pain.mean), median: f.nfx(pain.median) }))
  }

  const severeN = Math.round(pain.severe * pain.n)
  const severe = painPrev
    ? f.format(f.t.severeDays, { n: severeN, share: f.pct(pain.severe), prev: f.pct(painPrev.severe) })
    : f.format(f.t.severeDaysNoPrev, { n: severeN, share: f.pct(pain.severe) })
  items.push(severe, flareSentence(d))

  // Treatment events inside the reported period, then what was reported about them.
  for (const m of d.meds) {
    m.med.periods.forEach((per, i) => {
      if (per.start >= p.start && per.start <= p.end) {
        const [from, to] = f.posologyChange(m.regimen, m.med.periods[i - 1], per)
        items.push(
          i > 0
            ? f.format(f.t.doseChange, {
                name: m.med.name,
                from,
                to,
                date: f.dayMonth(per.start),
              })
            : f.format(f.t.medStarted, { name: m.med.name, date: f.dayMonth(per.start) })
        )
      }
      const isLast = i === m.med.periods.length - 1
      if (isLast && per.end && per.end >= p.start && per.end <= p.end) {
        const reason = per.stopReason ? ` (${f.all.medications.stopReasons[per.stopReason].toLocaleLowerCase()})` : ''
        items.push(f.format(f.t.medStopped, { name: m.med.name, date: f.dayMonth(per.end), reason }))
      }
    })
    for (const [effect, dates] of m.sideEffects) {
      items.push(
        dates.length === 1
          ? f.format(f.t.sideEffectReportedOnce, { name: m.med.name, effect, date: f.dayMonth(dates[0]) })
          : f.format(f.t.sideEffectReported, { name: m.med.name, effect, n: dates.length, start: f.dayMonth(dates[0]), end: f.dayMonth(dates[dates.length - 1]) })
      )
    }
    if (m.regimen === 'scheduled' && m.daysMissed > 0) items.push(f.format(f.t.missedDoses, { name: m.med.name, n: m.daysMissed }))
  }

  const rescue = d.meds.filter((m) => m.regimen !== 'scheduled' && m.daysTaken > 0)
  if (rescue.length) {
    items.push(
      f.format(f.t.rescueDays, {
        n: daysWithRescueMedication(d.current, d.medications),
        total: d.current.length,
        list: rescue
          .map((m) =>
            m.daysWithoutCount === m.daysTaken
              ? f.format(f.t.rescueItemNoCount, { name: m.med.name, days: m.daysTaken })
              : f.format(f.t.rescueItem, { name: m.med.name, days: m.daysTaken, doses: m.doses })
          )
          .join(', '),
      })
    )
  }

  // An abbreviated month ends a sentence: "23 sept.." → "23 sept."
  return items.map(collapseDoublePeriod)
}

function KeyPointList({ items, from, to }: { items: string[]; from: number; to: number }) {
  return (
    <ul className="r-key">
      {items.slice(from, to).map((text, i) => (
        <li key={from + i} data-row>
          {text}
        </li>
      ))}
    </ul>
  )
}

/** The arrow beside a figure: the direction since the period before, green when that is the way things get better, orange when it is not, grey when flat. */
function TrendArrow({ trend: t, f, inline = false }: { trend: Trend; f: ReportFormat; inline?: boolean }) {
  const label = t.direction === 'up' ? f.t.trendUp : t.direction === 'down' ? f.t.trendDown : f.t.trendFlat
  const color = t.tone === 'better' ? R.good : t.tone === 'worse' ? R.worse : R.prev
  return (
    <svg className={inline ? 'r-trend inline' : 'r-trend'} viewBox="0 0 16 16" width={16} height={16} role="img" aria-label={label}>
      <title>{label}</title>
      {t.direction === 'up' && <path d="M8 2 15 13H1Z" fill={color} />}
      {t.direction === 'down' && <path d="M8 14 1 3h14Z" fill={color} />}
      {t.direction === 'flat' && <rect x="1" y="6" width="14" height="4" rx="2" fill={color} />}
    </svg>
  )
}

function Tile({ label, value, compare, trend: tr, f, tone, icon }: { label: string; value: ReactNode; compare?: string; trend?: Trend | null; f?: ReportFormat; tone?: Tone; icon?: TablerIcon }) {
  return (
    <div className="r-tile" data-tone={tone}>
      <div className="r-k r-tilehead">
        {tone && icon && <Pastille tone={tone} icon={icon} size={20} />}
        {label}
      </div>
      <div className="r-big r-bigrow">
        <span>{value}</span>
        {tr && f && <TrendArrow trend={tr} f={f} inline />}
      </div>
      {compare && <div className="r-cmp">{compare}</div>}
    </div>
  )
}

/** "Before: …" when there is a period before to compare with. */
function beforeOf(d: ReportData) {
  return (v: string) => (d.painPrev ? d.f.format(d.f.t.before, { v }) : undefined)
}

/** The mean pain over the period, with the period before. */
function meanPainTile(d: ReportData, pain: NonNullable<ReportData['pain']>) {
  const { f, painPrev } = d
  const before = beforeOf(d)
  return (
    <Tile
      key="mean"
      tone="pain"
      icon={IconActivityHeartbeat}
      label={f.t.tileMeanPain}
      value={
        <>
          {f.nf(pain.mean)}
          <small> /10</small>
        </>
      }
      compare={painPrev && painPrev.mean > 0 ? `${before(f.nf(painPrev.mean))} · ${f.signedPct((pain.mean - painPrev.mean) / painPrev.mean)}` : undefined}
      trend={painPrev ? trend(pain.mean, painPrev.mean, 'lower', FLAT_BELOW.score) : null}
      f={f}
    />
  )
}

/** The mean sleep over the period, with the period before and the sleep quality; nothing when no sleep was noted. */
function sleepTile(d: ReportData) {
  const { f } = d
  const sleep = meanOf(d.current, 'sleepHours')
  if (!sleep) return null
  const sleepPrev = meanOf(d.previous, 'sleepHours')
  const quality = meanOf(d.current, 'sleepQuality')
  const before = beforeOf(d)
  return (
    <Tile
      key="sleep"
      tone="sleep"
      icon={IconMoon}
      label={f.t.tileSleep}
      value={
        <>
          {f.nf(sleep.mean)}
          <small> h</small>
        </>
      }
      compare={[sleepPrev && before(f.format(f.t.hours, { v: f.nf(sleepPrev.mean) })), quality && f.format(f.t.sleepQuality, { v: f.nf(quality.mean) })].filter(Boolean).join(' · ')}
      trend={sleepPrev ? trend(sleep.mean, sleepPrev.mean, 'higher', FLAT_BELOW.hours) : null}
      f={f}
    />
  )
}

function Tiles({ d, detailed }: { d: ReportData; detailed: boolean }) {
  const { f, pain, painPrev } = d
  if (!pain) return null
  const before = (v: string) => (painPrev ? f.format(f.t.before, { v }) : undefined)
  const sleep = sleepTile(d)
  const tiles = [
    meanPainTile(d, pain),
    <Tile key="severe" tone="severe" icon={IconSun} label={f.t.tileSevere} value={f.pct(pain.severe)} compare={painPrev ? before(f.pct(painPrev.severe)) : undefined} trend={painPrev ? trend(pain.severe, painPrev.severe, 'lower', FLAT_BELOW.share) : null} f={f} />,
    <Tile key="mild" tone="brand" icon={IconMoodSmile} label={f.t.tileMild} value={f.pct(pain.mild)} compare={painPrev ? before(f.pct(painPrev.mild)) : undefined} trend={painPrev ? trend(pain.mild, painPrev.mild, 'higher', FLAT_BELOW.share) : null} f={f} />,
  ]
  if (sleep) tiles.push(sleep)
  if (detailed)
    tiles.push(
      <Tile
        key="median"
        tone="brand"
        icon={IconRuler2}
        label={f.t.tileMedian}
        value={
          <>
            {f.nfx(pain.median)}
            <small>
              {' '}
              [{f.nf(pain.q1)}–{f.nf(pain.q3)}]
            </small>
          </>
        }
        compare={f.format(f.t.range, { min: pain.min, max: pain.max })}
      />,
      <Tile key="sd" tone="brand" icon={IconChartDots} label={f.t.tileVariability} value={f.nf(pain.sd)} compare={painPrev ? before(f.nf(painPrev.sd)) : undefined} trend={painPrev ? trend(pain.sd, painPrev.sd, 'lower', FLAT_BELOW.score) : null} f={f} />
    )
  return <div className={`r-tiles${detailed ? ' six' : ''}`}>{tiles}</div>
}

/** The GP dashboard's figures: mean pain, then sleep when it is logged, or
 * else the median. */
// ---------------------------------------------------------------------------
// The contents line of page 1 and the list of what happened

/** A section the contents line points to; its title or its first block carries a `TocMark` with the same id. */
interface TocEntry {
  id: string
  label: string
}

/** On which sheet each section of the contents line starts, from the sheets as they are laid out (a section can move to a continuation sheet). */
const TocPages = createContext<Record<string, number>>({})

/** A block of a page the contents line points to; it draws what it holds. */
function TocBlock({ children }: { id: string; children: ReactNode }) {
  return <>{children}</>
}

/** The sheet number (from 1) each named block starts on: its first part, whatever the cuts. */
function tocPagesOf(pages: Block[][], sheets: ReturnType<typeof buildSheets>): Record<string, number> {
  const found: Record<string, number> = {}
  sheets.forEach((sheet, i) => {
    for (const part of sheet.parts) {
      const block = pages[part.page]?.[part.block]
      const id = block !== undefined && isValidElement(block) && block.type === TocBlock ? (block.props as { id: string }).id : block !== undefined ? rowsToc(block) : undefined
      if (id && part.from === 0) found[id] ??= i + 1
    }
  })
  return found
}

/** The title band that opens each numbered part of the pain clinic report, on its own page (or after the end of a part that overflowed, kept with what follows it). */
function PartTitle({ n, title, hint }: { n: number; title: string; hint: string }) {
  return (
    <div className="r-partband" data-keep-with-next>
      <b className="r-partn">{n}</b>
      <span className="r-parttitle">{title}</span>
      <em className="r-parthint">{hint}</em>
    </div>
  )
}

/** The contents of the pain clinic report: the numbered parts, what each holds and the page it starts on (measured from the laid-out sheets). */
function PartsToc({ parts, f }: { parts: { id: string; n: number; title: string; hint: string }[]; f: ReportFormat }) {
  const pages = useContext(TocPages)
  return (
    <div className="r-card r-partstoc">
      <H level={2} kind="keyPoints">
        {f.t.tocTitle}
      </H>
      <div className="r-partslist">
        {parts.map((part) => (
          <div key={part.id}>
            <b className="r-partn">{part.n}</b>
            <span>
              <b>
                {part.title}
                {pages[part.id] ? <span className="r-tocpage"> · {f.format(f.t.tocPage, { n: pages[part.id]! })}</span> : null}
              </b>
              <small>{part.hint}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Toc({ entries, f }: { entries: TocEntry[]; f: ReportFormat }) {
  const pages = useContext(TocPages)
  return (
    <div className="r-card r-toc">
      <span className="r-toctitle">{f.t.tocTitle}</span>
      {entries.map((e) => (
        <span className="r-tocitem" key={e.id}>
          {e.label}
          {pages[e.id] ? <> · {f.format(f.t.tocPage, { n: pages[e.id]! })}</> : null}
        </span>
      ))}
    </div>
  )
}

/** What happened in the reported period, newest first, as on the Trends screen: the flares, the periods the patient marked, the treatment changes, the one-week trials and the appointments. A dated list, nothing concluded. */
function reportTimelineItems(d: ReportData): TimelineItem[] {
  return timelineItems({
    from: d.p.start,
    to: d.p.end,
    flares: d.flares.detectable ? d.flares.current : [],
    marked: d.marked,
    events: d.medications.length ? treatmentEvents(d.medications) : [],
    appointments: d.options.appointments ?? [],
    history: d.options.leadTrials?.history ?? [],
    current: d.options.leadTrials?.current,
    today: d.options.end,
  })
}

const DOT = { flare: '#574a7a', marked: '#574a7a', treatment: '#0d5c8c', trial: '#c7ab68', appointment: '#0f766e' } as const

function ReportTimeline({ d, items, from, to, continued }: { d: ReportData; items: TimelineItem[]; from: number; to: number; continued: boolean }) {
  const { f } = d
  const t = f.all.trends
  const range = (start: string, end: string) => f.format(t.flareRange, { start: f.dayMonth(start), end: f.dayMonth(end) })
  const locale = d.options.language === 'fr' ? 'fr-FR' : 'en-US'
  function describe(item: TimelineItem): { text: string; note: string } {
    switch (item.kind) {
      case 'flare': {
        const e = item.episode
        return {
          text: f.format(t.timelineFlare, { n: e.days }),
          note: [range(e.start, e.end), f.format(t.timelineFlarePeak, { peak: e.peak, usual: f.nfx(e.baseline) }), e.ongoing ? t.flareOngoing : null].filter(Boolean).join(' · '),
        }
      }
      case 'marked':
        return { text: f.format(f.all.report.markedTimeline, { n: item.flare.days }), note: range(item.flare.start, item.flare.last) }
      case 'treatment':
        return { text: treatmentEventText(item.event, f.all, d.options.language, locale), note: f.dayMonth(item.date) }
      case 'trial':
        return { text: f.format(t.timelineTrial, { action: item.trial.action }), note: `${range(item.trial.start, item.trial.end)} · ${item.running ? t.timelineTrialRunning : t.timelineTrialDone}` }
      case 'appointment':
        return { text: item.appointment.kind === 'cetd' ? t.timelineAppointmentCetd : item.appointment.kind === 'kine' ? t.timelineAppointmentKine : item.appointment.kind === 'psy' ? t.timelineAppointmentPsy : t.timelineAppointmentGp, note: [f.dayMonth(item.date), item.appointment.doctor].filter(Boolean).join(' · ') }
    }
  }
  return (
    <div className="r-card">
      <H level={2} kind="flares">
        {t.timelineTitle}
        <Continued f={f} on={continued} />
      </H>
      <ul className="r-tl">
        {items.slice(from, to).map((item, i) => {
          const { text, note } = describe(item)
          return (
            <li key={`${item.kind}-${item.date}-${from + i}`} data-row>
              <i style={{ background: DOT[item.kind] }} aria-hidden />
              <div>
                <b>{text}</b>
                <div className="r-small">{note}</div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** What a sheet of the pain clinic report is about, for the running band: its part, or "Parts 3 to 4" when the end of a part and the next one share it. */
function sheetLabel(labels: string[], sheet: { parts: { page: number }[] }, f: ReportFormat): string {
  const pages = [...new Set(sheet.parts.map((part) => part.page))].sort((a, b) => a - b)
  if (pages.length === 1) return labels[pages[0]!] ?? ''
  if (pages[0] === 0) return labels[0] ?? ''
  return f.format(f.t.partRange, { a: pages[0]!, b: pages[pages.length - 1]! })
}

/** The one sentence a doctor reads first. Built from the same figures as the tiles under it (same mean, same count of severe days, same flares), so it cannot say something else. Nothing without pain logged. */
function briefSentence(d: ReportData): string {
  const { f, pain, painPrev, flares } = d
  if (!pain) return ''
  const mean = f.format(f.t.briefMean, { v: f.nf(pain.mean) })
  let change = ''
  if (painPrev && painPrev.mean > 0) {
    const t = trend(pain.mean, painPrev.mean, 'lower', FLAT_BELOW.score)
    const pct = f.pct(Math.abs(pain.mean - painPrev.mean) / painPrev.mean)
    change = f.format(t.direction === 'down' ? f.t.briefDown : t.direction === 'up' ? f.t.briefUp : f.t.briefFlat, { pct })
  }
  const severeN = Math.round(pain.severe * pain.n)
  const second = [
    severeN > 0 ? f.format(f.t.briefSevere, { n: severeN }) : f.t.briefNoSevere,
    flares.detectable && flares.current.length > 0 ? f.format(f.t.briefFlares, { n: flares.current.length, days: flares.currentDays }) : null,
  ]
    .filter(Boolean)
    .join(f.t.briefAnd)
  return `${mean}${change}. ${second.charAt(0).toLocaleUpperCase()}${second.slice(1)}.`
}

function Brief({ d }: { d: ReportData }) {
  const text = briefSentence(d)
  if (!text) return null
  return (
    <div className="r-brief">
      <div className="r-k">{d.f.t.briefTitle}</div>
      <p className="r-sentence">{text}</p>
    </div>
  )
}

/** The figures a doctor reads first, in a row on the GP report's first page: mean pain, severe days, flares and, when followed, morning stiffness. A figure with nothing behind it is left out. */
function GpTiles({ d }: { d: ReportData }) {
  const { f, pain, painPrev, flares } = d
  if (!pain) return null
  const before = (v: string) => (painPrev ? f.format(f.t.before, { v }) : undefined)
  const severeN = Math.round(pain.severe * pain.n)
  const stiff = d.options.includeStiffness ? summarizeMorningStiffness(d.current) : null
  const tiles: ReactNode[] = [
    meanPainTile(d, pain),
    <Tile key="severe" tone="severe" icon={IconSun} label={f.t.tileSevere} value={severeN} compare={painPrev ? (d.p.prevDays === d.p.periodDays ? before(String(Math.round(painPrev.severe * painPrev.n))) : f.format(f.t.beforeOfDays, { v: Math.round(painPrev.severe * painPrev.n), days: d.p.prevDays })) : undefined} trend={painPrev ? trend(pain.severe, painPrev.severe, 'lower', FLAT_BELOW.share) : null} f={f} />,
  ]
  const flaresTileOf = flaresTile(flares.detectable, flares.current.length, d.marked.length)
  if (flaresTileOf) {
    const marked = d.marked.length ? f.format(f.t.tileMarked, { n: d.marked.length }) : null
    const detected = flares.detectable && flares.current.length ? f.format(f.t.flareDays, { n: flares.currentDays }) : null
    // The count is the flares OUCH detected, with the patient's own periods beside it, never in it. When nothing can be detected the tile counts the marked periods, and says so in its name.
    const ofMarked = flaresTileOf.kind === 'marked'
    tiles.push(
      <Tile
        key="flares"
        tone="flare"
        icon={IconCloudStorm}
        label={ofMarked ? f.t.tileMarkedLabel : f.t.flaresTitle}
        value={flaresTileOf.value}
        compare={ofMarked ? f.t.tileMarkedBy : [detected, marked && `+ ${marked}`].filter(Boolean).join(' · ') || undefined}
        trend={flares.detectable && painPrev ? trend(flares.currentDays / d.p.periodDays, flares.previousDays / d.p.prevDays, 'lower', FLAT_BELOW.share) : null}
        f={f}
      />
    )
  }
  const sleep = sleepTile(d)
  if (sleep) tiles.push(sleep)
  else if (stiff?.commonest)
    tiles.push(<Tile key="stiffness" tone="body" icon={IconSunrise} label={f.t.stiffness.title} value={<small>{f.t.stiffness.bands[stiff.commonest]}</small>} compare={f.format(f.t.stiffness.noted, { n: stiff.noted })} />)
  return <div className="r-tiles r-first-tiles">{tiles}</div>
}

/** The days of the period by intensity, with the period before it: two bars one under the other, then for each class its share, the share before and the gap in points. The arrows say which way the gap goes (green when it is the way things get better, orange when it is not, grey when flat or when the class says nothing alone); the report describes, it does not conclude. */
function DayMix({ d }: { d: ReportData }) {
  const { f, pain, painPrev } = d
  if (!pain) return null
  const rows = dayMix(pain, painPrev)
  const labels = [f.t.mixMild, f.t.mixModerate, f.t.mixSevere]
  const bar = (shares: number[]) => (
    <div className="r-mix" aria-hidden>
      {shares.map((share, i) => (
        <span key={i} style={{ flex: share, background: MIX_COLORS[i] }} />
      ))}
    </div>
  )
  const arrow = (direction: MixDirection | undefined, points: number | undefined) => {
    if (direction === undefined || points === undefined) return null
    const color = direction === 'better' ? R.good : direction === 'worse' ? R.worse : R.muted
    const sign = points > 0 ? '+' : points < 0 ? '−' : '±'
    const glyph = points > 0 ? '▲' : points < 0 ? '▼' : '▬'
    return (
      <span className="r-mixgap" style={{ color }}>
        {glyph} {sign}
        {f.format(f.t.mixPts, { n: Math.abs(points) })}
      </span>
    )
  }
  return (
    <div className="r-card r-mixcard">
      <H level={2} kind="pain">
        {f.t.dayMix}
      </H>
      {painPrev ? (
        <div className="r-mixbars">
          <span className="r-mixlabel">{f.t.previousPeriod}</span>
          {bar(rows.map((r) => r.prev ?? 0))}
          <span className="r-mixlabel strong">{f.t.mixThis}</span>
          {bar(rows.map((r) => r.share))}
        </div>
      ) : (
        <div className="r-mixbars single">{bar(rows.map((r) => r.share))}</div>
      )}
      <div className="r-mixblocks">
        {rows.map((r, i) => (
          <div className="r-mixblock" key={r.key}>
            <div className="r-mixname">
              <i style={{ background: MIX_COLORS[i] }} aria-hidden />
              {labels[i]}
            </div>
            <div className="r-mixvalue num">{f.pct(r.share)}</div>
            {r.prev !== undefined && <div className="r-mixprev">{f.format(f.t.before, { v: f.pct(r.prev) })}</div>}
            {arrow(r.direction, r.points)}
          </div>
        ))}
      </div>
    </div>
  )
}

function PainStatsTable({ d }: { d: ReportData }) {
  const { f } = d
  const rows: [string, PainStats | null, number | null][] = [
    [f.t.previousPeriod, d.painPrev, d.flares.detectable ? d.flares.previous.length : null],
    [f.format(f.t.sinceConsultation, { date: f.dayMonth(d.p.start) }), d.pain, d.flares.detectable ? d.flares.current.length : null],
  ]
  return (
    <table style={{ marginTop: 10 }}>
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">{f.t.period}</span>
          </th>
          <th scope="col" className="r">{f.t.colMeanSd}</th>
          <th scope="col" className="r">{f.t.colMedianIqr}</th>
          <th scope="col" className="r">{f.t.colMinMax}</th>
          <th scope="col" className="r">≤ 3</th>
          <th scope="col" className="r">4–6</th>
          <th scope="col" className="r">≥ 7</th>
          <th scope="col" className="r">{f.t.colFlares}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, s, flareCount]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            {s ? (
              <>
                <td className="r">
                  {f.nf(s.mean)} ({f.nf(s.sd)})
                </td>
                <td className="r">
                  {f.nfx(s.median)} [{f.nf(s.q1)}–{f.nf(s.q3)}]
                </td>
                <td className="r">
                  {s.min}–{s.max}
                </td>
                <td className="r">{f.pct(s.mild)}</td>
                <td className="r">{f.pct(s.moderate)}</td>
                <td className="r">{f.pct(s.severe)}</td>
                <td className="r">{flareCount ?? '—'}</td>
              </>
            ) : (
              <td className="r" colSpan={7}>
                —
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Completeness({ d }: { d: ReportData }) {
  const { f, current } = d
  if (!current.length) return null
  const fields: [string, (e: LoggedEntry) => unknown][] = [
    [f.t.symptomLabels.fatigueLevel[0], (e) => e.fatigueLevel],
    [f.t.symptomLabels.sleepQuality[0], (e) => e.sleepQuality],
    [f.t.symptomLabels.brainFog[0], (e) => e.brainFog],
    [f.t.symptomLabels.moodLevel[0], (e) => e.moodLevel],
    [f.t.symptomLabels.activityLevel[0], (e) => e.activityLevel],
    [f.all.factors.painLocations.label, (e) => e.painLocations?.length || undefined],
    [f.all.factors.medications.label, (e) => e.intakes?.length || undefined],
  ]
  const list = fields
    .map(([label, get]) => [label, current.filter((e) => get(e) !== undefined).length / current.length] as const)
    .filter(([, share]) => share > 0)
    .map(([label, share]) => `${label.toLocaleLowerCase()} ${f.pct(share)}`)
    .join(' · ')
  return list ? <p className="r-small">{f.format(f.t.completeness, { list })}</p> : null
}

/** How many logged days were written two days or more after their day, where recall is less reliable; nothing when none. */
function LateEntries({ d, plain }: { d: ReportData; plain?: boolean }) {
  const { f, current } = d
  const late = lateCount(current)
  if (late === 0) return null
  const text = f.format(f.t.lateEntries, { total: current.length, late })
  return plain ? <p>{text}</p> : <p className="r-small">{text}</p>
}

/** How many days of the period were noted in the « Version simple », whose values are coarser; nothing when none. */
function SimpleDays({ d, plain }: { d: ReportData; plain?: boolean }) {
  const { f, current } = d
  const n = simpleDayCount(current)
  if (n === 0) return null
  const text = f.format(f.t.simpleDays, { total: current.length, n })
  return plain ? <p>{text}</p> : <p className="r-small">{text}</p>
}

/** The labels the patient noted on days as what may have played a part, with the number of days of each; said as their sense of it. Nothing when none. */
function Contributors({ d, plain }: { d: ReportData; plain?: boolean }) {
  const { f, contributors } = d
  if (contributors.length === 0) return null
  const list = contributors.map((c) => f.format(f.t.contributorDays, { label: f.t.markedFactors[c.factor].toLocaleLowerCase(), n: c.days })).join(' · ')
  const text = f.format(f.t.contributors, { list })
  return plain ? <p>{text}</p> : <p className="r-small">{text}</p>
}

/** How many quiet days the patient chose in the period, said once; nothing when none. */
function RestDays({ d, plain }: { d: ReportData; plain?: boolean }) {
  const { f, restDays } = d
  if (restDays === 0) return null
  const text = f.format(f.t.restDays, { n: restDays })
  return plain ? <p>{text}</p> : <p className="r-small">{text}</p>
}

/** Rows `from` to `to` of the treatments table; the legend goes with the last row. */
function TreatmentsTable({ d, detailed, from, to }: { d: ReportData; detailed: boolean; from: number; to: number }) {
  const { f, p } = d
  return (
    <>
      <table>
        <thead>
          <tr>
            <th scope="col">{f.t.colTreatment}</th>
            <th scope="col">{f.t.colPosology}</th>
            <th scope="col">{f.t.colUse}</th>
            <th scope="col">{f.t.colRelief}</th>
            <th scope="col">{f.t.colSideEffects}</th>
          </tr>
        </thead>
        <tbody>
          {d.meds.slice(from, to).map((m) => {
            const current = periodOn(m.med, p.end) ?? m.med.periods[m.med.periods.length - 1]
            const index = current ? m.med.periods.indexOf(current) : -1
            const earlier = index > 0 && current.start > p.prevStart ? m.med.periods[index - 1] : undefined
            const ratedTotal = m.relief.reduce((a, b) => a + b, 0)
            const explicitDays = m.daysTaken + m.daysMissed
            return (
              <tr key={m.med.id} data-row>
                <th scope="row">
                  <b>{m.med.name}</b>
                  <span className={`r-pill ${m.regimen}`}>{f.t.regimens[m.regimen]}</span>
                  {detailed && m.med.reason && <span className="sm">{m.med.reason}</span>}
                </th>
                <td>
                  {m.regimen === 'unspecified' ? (
                    <span className="r-faint">{f.t.notDescribed}</span>
                  ) : m.regimen === 'scheduled' ? (
                    <>
                      {f.posology(m.regimen, current) || '—'}
                      {earlier && earlier.end && (
                        <span className="sm">{f.format(f.t.until, { dose: f.posology(m.regimen, earlier), date: f.dayMonth(earlier.end) })}</span>
                      )}
                    </>
                  ) : (
                    <>
                      {current?.dose ? f.format(f.t.perIntake, { dose: f.posology(m.regimen, { ...current, perDay: undefined }) }) : '—'}
                      {current?.perDay && <span className="sm">{f.format(f.t.maxPrescribed, { n: current.perDay })}</span>}
                    </>
                  )}
                </td>
                <td>
                  {m.regimen === 'scheduled' ? (
                    <>
                      {f.format(f.t.takenDays, { n: m.daysTaken, total: explicitDays })}
                      {explicitDays > 0 && <span className="sm">{f.format(f.t.adherence, { v: f.pct(m.daysTaken / explicitDays) })}</span>}
                    </>
                  ) : m.daysWithoutCount === m.daysTaken ? (
                    f.format(f.t.usedDays, { days: m.daysTaken })
                  ) : (
                    <>
                      {f.format(f.t.prnUse, { days: m.daysTaken, doses: m.doses })}
                      <span className="sm">
                        {f.format(f.t.maxUsed, { n: m.maxDosesInADay })}
                        {current?.perDay && m.maxDosesInADay > current.perDay ? ` ${f.t.aboveMax}` : ''}
                      </span>
                      {m.daysWithoutCount > 0 && <span className="sm">{f.format(f.t.withoutCount, { n: m.daysWithoutCount })}</span>}
                    </>
                  )}
                </td>
                <td>
                  {m.regimen === 'scheduled' ? (
                    <span className="r-faint">{f.t.notAsked}</span>
                  ) : !ratedTotal ? (
                    '—'
                  ) : detailed ? (
                    <>
                      <div className="r-stack" aria-hidden>
                        {m.relief.map((n, level) => (n ? <span key={level} style={{ flex: n, background: RELIEF_COLORS[level] }} /> : null))}
                      </div>
                      <span className="sm">
                        {m.relief
                          .map((n, level) => (n ? `${f.t.reliefLevels[level]} ${n}` : ''))
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </>
                  ) : (
                    <>
                      {f.format(f.t.reliefModStrong, { v: f.pct((m.relief[2] + m.relief[3]) / ratedTotal) })}
                      <span className="sm">{f.t.ofIntakes}</span>
                    </>
                  )}
                </td>
                <td>
                  {m.sideEffects.size ? (
                    [...m.sideEffects].map(([effect, dates]) => `${effect} (${f.format(f.t.usedDays, { days: dates.length })})`).join(', ')
                  ) : (
                    <span className="r-faint">{f.t.none}</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {detailed && to === d.meds.length && d.meds.some((m) => m.relief.some(Boolean)) && (
        <div className="r-legend" style={{ marginTop: 6 }}>
          {f.t.reliefLegend}
          {f.t.reliefLevels.map((label, level) => (
            <span key={label}>
              <i style={{ background: RELIEF_COLORS[level] }} />
              {label}
            </span>
          ))}
        </div>
      )}
    </>
  )
}

/** Episodes drawn on the pain chart, previous period included. */
function chartFlares(d: ReportData): FlareEpisode[] {
  return [...d.flares.previous, ...d.flares.current]
}

function FlaresTable({ d, from, to }: { d: ReportData; from: number; to: number }) {
  const { f } = d
  return (
    <table className="r-flares">
      <thead>
        <tr>
          <th scope="col">{f.t.colFlareDates}</th>
          <th scope="col" className="r">{f.t.colFlareLength}</th>
          <th scope="col" className="r">{f.t.colFlarePeak}</th>
          <th scope="col" className="r">{f.t.colFlareUsual}</th>
          <th scope="col" className="r">{f.t.colFlareRescue}</th>
        </tr>
      </thead>
      <tbody>
        {d.flares.current.slice(from, to).map((e) => {
          const logged = d.all.filter((x) => x.date >= e.start && x.date <= e.end)
          return (
            <tr key={e.start} data-row>
              <th scope="row" className="num">{f.format(f.t.flareRange, { start: f.dayMonth(e.start), end: f.dayMonth(e.end) })}</th>
              {/* The length, not a « return » time: with one pain a day, the first day under the threshold is nearly always back at the usual level. */}
              <td className="r">{f.format(e.ongoing ? f.t.flareLengthOngoing : e.endUnknown ? f.t.flareLengthAtLeast : f.t.flareDays, { n: e.days })}</td>
              <td className="r">{e.peak}/10</td>
              <td className="r">{f.nfx(e.baseline)}</td>
              <td className="r">
                {d.medications.length ? f.format(f.t.flareRescue, { n: daysWithRescueMedication(logged, d.medications), total: logged.length }) : '—'}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** The periods the patient marked, in a table of their own: their dates and length, what the patient says may have played a part, and their note. */
function markedBlock(d: ReportData) {
  const { f } = d
  return rowsBlock(d.marked.length, (from, to, continued) => (
    <>
      <H level={3} kind="flares">
        {f.t.markedTitle}
        <Continued f={f} on={continued} />
      </H>
      <table className="r-flares">
        <thead>
          <tr>
            <th scope="col">{f.t.colMarkedDates}</th>
            <th scope="col" className="r">{f.t.colMarkedLength}</th>
            <th scope="col">{f.t.colMarkedFactors}</th>
            <th scope="col">{f.t.colMarkedNote}</th>
          </tr>
        </thead>
        <tbody>
          {d.marked.slice(from, to).map((m) => (
            <tr key={m.start} data-row>
              <th scope="row" className="num">
                {f.format(f.t.flareRange, { start: f.dayMonth(m.start), end: f.dayMonth(m.last) })}
                {m.ongoing && ` (${f.t.markedOngoing})`}
              </th>
              <td className="r">{f.format(f.t.flareDays, { n: m.days })}</td>
              <td>{m.factors.map((k) => f.t.markedFactors[k]).join(', ') || '—'}</td>
              <td>{m.note ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {to === d.marked.length && <p className="r-small">{f.t.markedNote}</p>}
    </>
  ))
}

/** The previous period and the reported one side by side, with how much two periods of that length usually differ for this patient, so that the gap can be read against it. */
function CompareBlock({ d }: { d: ReportData }) {
  const { f, compare: c, compareSpans: spans } = d
  if (!c) return null
  const t = f.t
  const range = (from: string, to: string) => f.format(t.flareRange, { start: f.dayMonth(from), end: f.dayMonth(to) })
  const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`
  const bands = t.stiffness.bands
  const rows: [string, string, string, string][] = [
    [t.tileMeanPain, c.a.pain === null ? '—' : f.nf(c.a.pain), c.b.pain === null ? '—' : f.nf(c.b.pain), c.diff === null ? '—' : `${c.diff > 0 ? '+' : c.diff < 0 ? '−' : ''}${f.nf(Math.abs(c.diff))}`],
    [t.tileSevere, String(c.a.severe), String(c.b.severe), signed(c.b.severe - c.a.severe)],
    ...(c.a.flareDays !== null && c.b.flareDays !== null ? [[t.colReviewFlares, String(c.a.flareDays), String(c.b.flareDays), signed(c.b.flareDays - c.a.flareDays)] as [string, string, string, string]] : []),
    ...(d.options.includeStiffness ? [[t.stiffness.title, c.a.stiffness ? bands[c.a.stiffness] : '—', c.b.stiffness ? bands[c.b.stiffness] : '—', ''] as [string, string, string, string]] : []),
    [t.colReviewDays, `${c.a.logged} / ${c.a.days}`, `${c.b.logged} / ${c.b.days}`, ''],
  ]
  const diff = c.diff === null || Math.abs(c.diff) < 0.05 ? null : Math.abs(c.diff)
  return (
    <>
      <H level={2} kind="compare">{t.compareTitle}</H>
      <table className="r-reviews">
        <thead>
          <tr>
            <td />
            <th scope="col" className="r">{range(spans.a.from, spans.a.to)}</th>
            <th scope="col" className="r">{range(spans.b.from, spans.b.to)}</th>
            <th scope="col" className="r">{t.colCompareGap}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, a, b, gap]) => (
            <tr key={label} data-row>
              <th scope="row">{label}</th>
              <td className="r">{a}</td>
              <td className="r">{b}</td>
              <td className="r">{gap}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="r-small">
        {diff === null ? t.compareDiffSame : f.format(c.diff! < 0 ? t.compareDiffLower : t.compareDiffHigher, { diff: f.nf(diff), n: diff })}{' '}
        {c.gap === null ? t.compareNoUsual : f.format(c.within ? t.compareWithin : t.compareOutside, { gap: f.nf(c.gap), n: c.gap, days: c.windowDays })} {t.compareNote}
      </p>
    </>
  )
}

/** Measures with at least one figure before some flare: one that is not
 * tracked would be a column of dashes. */
function contextKeys(d: ReportData): ContextKey[] {
  return CONTEXT_KEYS.filter((k) => d.flares.context.some((c) => c.values[k].window !== null || c.values[k].usual !== null))
}

/** Nothing to describe: no flare, or none with a figure or a treatment change. */
function hasFlareContext(d: ReportData): boolean {
  return d.flares.context.some((c) => c.events.length > 0) || (d.flares.current.length > 0 && contextKeys(d).length > 0)
}

/** Pain by day of the week: each weekday's mean and its gap to the mean of the
 * period, against the band chance alone can fill (see `lib/weekdays.ts`). The
 * bars repeat the figures, which are all written out. */
function WeekdaysBlock({ d }: { d: ReportData }) {
  const { f, weekdays: w } = d
  if (!w) return null
  const W = 130
  const mid = W / 2
  const reach = Math.max(w.band * 1.25, ...w.days.map((s) => Math.abs(s.gap))) * 1.1 || 1
  const px = (points: number) => (points / reach) * (mid - 4)
  return (
    <>
      <H level={3} kind="weekdays">{f.t.weekdaysTitle}</H>
      <table className="r-weekdays">
        <thead>
          <tr>
            <th scope="col">{f.t.weekdaysColDay}</th>
            <th scope="col" className="r">{f.t.weekdaysColMean}</th>
            <th scope="col" className="r">{f.t.weekdaysColGap}</th>
            <th scope="col" aria-hidden />
            <th scope="col" className="r">{f.t.weekdaysColDays}</th>
          </tr>
        </thead>
        <tbody>
          {w.days.map((s) => {
            const outside = Math.abs(s.gap) > w.band
            return (
              <tr key={s.index} data-row>
                <th scope="row">{f.all.weekdaysFull[s.jsDay as 0 | 1 | 2 | 3 | 4 | 5 | 6]}</th>
                <td className="r num">{f.nf(s.mean)}</td>
                <td className="r num">{f.signed(s.gap, 1)}</td>
                <td aria-hidden>
                  <svg viewBox={`0 0 ${W} 14`} style={{ width: W, display: 'block' }}>
                    <rect x={mid - px(w.band)} y={0} width={2 * px(w.band)} height={14} rx={3} fill={R.hair} opacity={0.7} />
                    <line x1={mid} x2={mid} y1={0} y2={14} stroke={R.axis} />
                    <rect
                      x={s.gap < 0 ? mid + px(s.gap) : mid}
                      y={3}
                      width={Math.abs(px(s.gap))}
                      height={8}
                      rx={2}
                      fill={R.blue550}
                      opacity={outside ? 1 : 0.4}
                    />
                  </svg>
                </td>
                <td className="r num">{s.n}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="r-small">{f.t.weekdaysLegend}</p>
      <p className="r-small">{f.format(f.t.weekdaysNote, { overall: f.nf(w.overall), min: w.minDays, band: f.nf(w.band) })}</p>
    </>
  )
}

/** What the eve of the good days looked like, over the whole diary, against chance (see `lib/beforeGoodDays.ts`). Only when a line stands out; every line is
 * shown then, the ones within the band included, so that nothing is fished out alone. */
function GoodDaysBlock({ d }: { d: ReportData }) {
  const { f, goodDays: g } = d
  if (!g) return null
  const band = (low: number, high: number) => (low === high ? String(low) : `${low}–${high}`)
  return (
    <>
      <H level={3} kind="goodDays">{f.t.goodDaysTitle}</H>
      <table className="r-weekdays">
        <thead>
          <tr>
            <th scope="col">{f.t.goodDaysColMeasure}</th>
            <th scope="col" className="r">{f.t.goodDaysColSeen}</th>
            <th scope="col" className="r">{f.t.goodDaysColChance}</th>
          </tr>
        </thead>
        <tbody>
          {g.lines.map((l) => {
            const above = l.verdict === 'above'
            return (
              <tr key={l.key} data-row style={above ? { fontWeight: 700 } : undefined}>
                <th scope="row" style={above ? { fontWeight: 700 } : undefined}>{f.t.goodDaysMeasures[l.key]}</th>
                <td className="r num">{`${l.observed} / ${l.n}`}</td>
                <td className="r num">{band(l.low, l.high)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="r-small">{f.format(f.t.goodDaysNote, { n: g.rows })}</p>
    </>
  )
}

/** The table of changes of background treatment, split between sheets by rows. */
function reviewBlock(d: ReportData) {
  const { f } = d
  return rowsBlock(d.reviews.length, (from, to, continued) => (
    <>
      <H level={3} kind="treatments">
        {f.t.reviewTitle}
        <Continued f={f} on={continued} />
      </H>
      <ReviewTable d={d} from={from} to={to} />
      {to === d.reviews.length && <p className="r-small">{f.t.reviewNote}</p>}
      {to === d.reviews.length && <ReviewUsual d={d} />}
    </>
  ))
}

/** How much two periods in a row usually differ for this patient, so that a
 * difference in the table can be read against it. Taken from the latest
 * review that has it. */
function ReviewUsual({ d }: { d: ReportData }) {
  const { f } = d
  const gap = [...d.reviews].reverse().find((r) => r.measures.pain.usualGap !== null)?.measures.pain.usualGap
  if (gap == null) return null
  return <p className="r-small">{f.format(f.t.reviewUsual, { gap: f.nf(gap), n: gap })}</p>
}

function ReviewTable({ d, from, to }: { d: ReportData; from: number; to: number }) {
  const { f } = d
  const pair = (c: { before: number | null; after: number | null }, show: (v: number) => string) =>
    c.before === null || c.after === null ? '—' : `${show(c.before)} → ${show(c.after)}`
  const perDay = (v: number) => f.format(f.t.reviewPerDay, { v: f.nf(v) })
  const asList = (events: TreatmentEvent[]) => events.map((e) => eventText(d, e).replace(/\.$/, '')).join(' ; ')
  const effects = (r: TreatmentReview) =>
    r.sideEffects.after.map((e) => f.format(f.t.reviewSideEffect, { effect: e.effect, n: e.days })).join(', ')
  return (
    <table className="r-reviews">
      <thead>
        <tr>
          <th scope="col">{f.t.colReviewChange}</th>
          <th scope="col" className="r">{f.t.colReviewPain}</th>
          <th scope="col" className="r">{f.t.colReviewFlares}</th>
          <th scope="col" className="r">{f.t.colReviewRescue}</th>
          <th scope="col" className="r">{f.t.colReviewDays}</th>
          <th scope="col">{f.t.colReviewNotes}</th>
        </tr>
      </thead>
      <tbody>
        {d.reviews.slice(from, to).map((r) => {
          const m = r.measures
          const notes = [
            r.status === 'tooFewDays' ? f.format(f.t.reviewTooFew, { before: r.nBefore, after: r.nAfter }) : null,
            r.status === 'inProgress' ? f.format(f.t.reviewInProgress, { n: r.daysAfter }) : null,
            r.alsoChanged.length ? f.format(f.t.reviewAlsoChanged, { list: asList(r.alsoChanged) }) : null,
            r.duringFlare ? f.t.reviewDuringFlare : null,
            r.settleDays !== DEFAULT_REVIEW_OPTIONS.settleDays ? f.format(f.t.reviewSettle, { n: r.settleDays }) : null,
            r.comparable && r.sideEffects.after.length ? f.format(f.t.reviewSideEffects, { list: effects(r) }) : null,
          ].filter((x): x is string => x !== null)
          return (
            <tr key={`${r.event.med.id}-${r.event.kind}-${r.date}`} data-row>
              <th scope="row">{asList([r.event])}</th>
              <td className="r num">{pair(m.pain, f.nf)}</td>
              <td className="r num">{pair(m.flareDays, (v) => String(v))}</td>
              <td className="r num">{pair(m.rescue, perDay)}</td>
              <td className="r num">{`${r.nBefore} · ${r.nAfter}`}</td>
              <td>{notes.length ? notes.map((n) => <span key={n} className="sm-line">{n}</span>) : '—'}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function eventText(d: ReportData, ev: TreatmentEvent): string {
  const { f } = d
  const name = ev.med.name
  const date = f.dayMonth(ev.date)
  if (ev.kind === 'started') return f.format(f.t.medStarted, { name, date })
  if (ev.kind === 'doseChanged') {
    const [from, to] = f.posologyChange(ev.med.regimen, ev.previous, ev.period)
    return f.format(f.t.doseChange, { name, from, to, date })
  }
  const reason = ev.period.stopReason ? ` (${f.all.medications.stopReasons[ev.period.stopReason].toLocaleLowerCase()})` : ''
  return f.format(f.t.medStopped, { name, date, reason })
}

function FlareContextTable({ d, from, to }: { d: ReportData; from: number; to: number }) {
  const { f } = d
  const keys = contextKeys(d)
  const figure = (v: number | null) => (v === null ? '—' : f.nf(v))
  return (
    <table className="r-flare-context">
      <thead>
        <tr>
          <th scope="col">{f.t.colFlareStart}</th>
          {keys.map((k) => (
            <th key={k} scope="col" className="r">
              {f.t.symptomLabels[k][0]}
            </th>
          ))}
          <th scope="col">{f.t.colFlareTreatment}</th>
        </tr>
      </thead>
      <tbody>
        {d.flares.current.slice(from, to).map((e, i) => {
          const c = d.flares.context[from + i]!
          return (
            <tr key={e.start} data-row>
              <th scope="row" className="num">{f.dayMonth(e.start)}</th>
              {keys.map((k) => (
                <td key={k} className="r">
                  {figure(c.values[k].window)}
                  <span className="sm">{f.format(f.t.flareContextUsual, { v: figure(c.values[k].usual) })}</span>
                </td>
              ))}
              <td>
                {c.events.length === 0 ? '—' : c.events.map((ev) => <span key={`${ev.med.id}-${ev.kind}-${ev.date}`} className="sm-line">{collapseDoublePeriod(eventText(d, ev))}</span>)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function WeeklyTable({ d, weeks, from, to }: { d: ReportData; weeks: WeekRow[]; from: number; to: number }) {
  const { f } = d
  // At most five medication columns: those actually taken, ongoing ones first.
  const columns = d.meds.filter((m) => m.daysTaken > 0).slice(0, 5)
  return (
    <table className="r-weekly">
      <thead>
        <tr>
          <th scope="col">{f.t.colWeek}</th>
          <th scope="col" className="r">{f.t.colDays}</th>
          <th scope="col" className="r">{f.t.colMeanPain}</th>
          {columns.map((m) => (
            <th scope="col" key={m.med.id} className="r">
              {m.med.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.slice(from, to).map((w) => (
          <tr key={w.start} data-row>
            <th scope="row" className="num">
              {f.dayMonth(w.start)} – {f.dayMonth(w.end)}
            </th>
            <td className="r">
              {w.logged}/{w.days}
            </td>
            <td className="r">{w.meanPain === null ? '—' : f.nf(w.meanPain)}</td>
            {columns.map((m) => {
              const n = w.byMedication.get(m.med.id) ?? 0
              const dose = periodOn(m.med, w.start)?.dose
              const total = m.regimen === 'asNeeded' && dose && n ? ` (${f.nfx(n * dose.amount)} ${f.unit(dose.unit, n * dose.amount)})` : ''
              return (
                <td key={m.med.id} className="r">
                  {m.regimen === 'scheduled' ? `${n}/${w.logged}` : n}
                  {total && <span className="r-faint">{total}</span>}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The morning stiffness the patient noted, described: the days in each band and the band noted most often.
 * Nothing when no day carries it. */
function StiffnessBlock({ d }: { d: ReportData }) {
  const { f } = d
  const s = summarizeMorningStiffness(d.current)
  if (s.noted === 0) return null
  const t = f.t.stiffness
  return (
    <>
      <H level={2} kind="stiffness">{t.title}</H>
      <p>
        {f.format(t.noted, { n: s.noted })}
        {s.commonest && ` ${f.format(t.commonest, { band: t.bands[s.commonest] })}`}
        {s.severity && ` ${f.format(t.severity, { v: f.nf(s.severity.mean), n: s.severity.n })}`}
      </p>
      <ul>
        {MORNING_STIFFNESS_BANDS.map((b) => (
          <li key={b}>
            {t.bands[b].charAt(0).toUpperCase() + t.bands[b].slice(1)} : {f.format(t.band, { n: s.counts[b] })}
          </li>
        ))}
      </ul>
      <p className="r-small">{t.note}</p>
    </>
  )
}

/** The wakings because of pain the patient noted, described. Nothing when no day carries it. */
function NightWakingsBlock({ d }: { d: ReportData }) {
  const { f } = d
  const s = summarizeNightWakings(d.current)
  if (s.noted === 0) return null
  const t = f.t.nightWakings
  return (
    <>
      <H level={2} kind="sleep">{t.title}</H>
      <p>
        {f.format(t.noted, { n: s.noted, w: s.withWaking })} {f.format(t.mean, { v: f.nf(s.mean ?? 0) })}
      </p>
      <p className="r-small">{t.note}</p>
    </>
  )
}

/** The other indicators the patient noted, one line each, described over the period. A line only
 * appears when a day carries it; the whole block is absent when none does. Shares are over the days
 * noted, since a day left blank is not a day with "no". */
function OtherIndicatorsBlock({ d }: { d: ReportData }) {
  const { f } = d
  const t = f.t.indicators
  const pw = f.all.painWords
  const wordLabel = (w: string) => (isPaletteWord(w) ? pw.words[w].toLocaleLowerCase(d.options.language) : w)
  const words = d.painWords.noted > 0
    ? [
        f.format(pw.reportLine, { n: d.painWords.noted }),
        f.format(pw.reportTop, {
          list: d.painWords.words
            .slice(0, 6)
            .map((w) => (w.flareDays > 0 ? f.format(pw.reportItemFlare, { word: wordLabel(w.word), n: w.days, f: w.flareDays }) : f.format(pw.reportItem, { word: wordLabel(w.word), n: w.days })))
            .join(', '),
        }),
      ]
    : []
  const lines = [...otherIndicatorLines(d.current, f.t, f.format, { mohReference: MOH_REFERENCE }), ...words]
  if (lines.length === 0) return null
  return (
    <>
      <H level={2} kind="indicators">{t.title}</H>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="r-small">{t.note}</p>
      {words.length > 0 && <p className="r-small">{pw.reportNote}</p>}
    </>
  )
}

function SymptomsTable({ d }: { d: ReportData }) {
  const { f } = d
  const rows = SYMPTOMS.filter((s) => s.max === 10 && meanOf(d.current, s.key))
  if (!rows.length) return <p className="r-faint">—</p>
  return (
    <>
      <table>
        <thead>
          <tr>
            <th scope="col">{f.t.colSymptom}</th>
            <th scope="col" className="r">{f.t.colBefore}</th>
            <th scope="col" className="r">{f.t.colPeriod}</th>
            <th scope="col" className="r">{f.t.colDiff}</th>
            <th scope="col">{f.t.colTrend}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const [label, hint] = f.t.symptomLabels[s.key]
            const cur = meanOf(d.current, s.key)!
            const prev = meanOf(d.previous, s.key)
            const diff = prev ? cur.mean - prev.mean : null
            const trend =
              diff === null ? '—' : Math.abs(diff) < 0.5 ? f.t.trendStable : diff * s.better > 0 ? f.t.trendBetter : f.t.trendWorse
            return (
              <tr key={s.key}>
                <th scope="row">
                  {label}
                  <span className="sm">{hint}</span>
                </th>
                <td className="r">{prev ? f.nf(prev.mean) : '—'}</td>
                <td className="r">
                  <b>{f.nf(cur.mean)}</b>
                </td>
                <td className="r">{diff === null ? '—' : f.signed(diff, 1)}</td>
                <td>{trend}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="r-small">{f.t.symptomsNote}</p>
    </>
  )
}

function ZoneBars({ d, limit, columns = 1 }: { d: ReportData; limit: number; columns?: 1 | 2 }) {
  const { f } = d
  const shares = zoneSummary(d.current).shares.slice(0, limit)
  if (!shares.length) return <p className="r-faint">—</p>
  return (
    <>
      <div className={`r-bars wide${columns === 2 ? ' cols2' : ''}`}>
        {shares.map(([zone, share]) => (
          <div className="r-row" key={zone}>
            <span>{f.all.bodyZones[zone]}</span>
            <div>
              <div className="r-fill" style={{ width: `${share * 100}%` }} />
            </div>
            <span className="r-pct">{f.pct(share)}</span>
          </div>
        ))}
      </div>
      <p className="r-small">{f.t.zonesNote}</p>
    </>
  )
}

/** The facts under the zones: counts of what was declared, never a WPI score. */
function ZoneFacts({ d, full }: { d: ReportData; full: boolean }) {
  const { f } = d
  const z = zoneSummary(d.current)
  const lines = [
    z.areasReported > 0 && f.format(f.t.zonesAreas, { n: z.areasReported }),
    full && z.meanAreasPerDay !== null && f.format(f.t.zonesMean, { mean: f.nf(z.meanAreasPerDay), days: z.daysWithAreas }),
    z.widespreadDays > 0 && f.format(f.t.zonesWidespread, { n: z.widespreadDays }),
    full && z.daysWithOldZones > 0 && f.format(f.t.zonesOld, { n: z.daysWithOldZones }),
  ].filter((l): l is string => !!l)
  if (!lines.length) return null
  return (
    <ul className="r-small" style={{ margin: '4px 0 0', paddingLeft: 16 }}>
      {lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  )
}

/** Front and back silhouette, tinted by how often each zone is reported. */
function ZoneFigure({ d }: { d: ReportData }) {
  const { f } = d
  const share = new Map(zoneSummary(d.current).shares)
  const views: { view: View; x: number; label: string }[] = [
    { view: 'front', x: 0, label: f.t.zonesFront },
    { view: 'back', x: 215, label: f.t.zonesBack },
  ]
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox="0 0 415 412" role="img" aria-label={f.t.zonesFigureAlt} style={{ maxWidth: 300, margin: '0 auto' }}>
        {views.map(({ view, x, label }) => (
          <g key={view} transform={`translate(${x} 0)`}>
            {DRAW_ORDER.flatMap((region) =>
              pieces(region, view).map(({ zone, mirror, d }) => {
                const s = share.get(zone) ?? 0
                return (
                  <path
                    key={zone}
                    d={d}
                    transform={mirror ? 'translate(200 0) scale(-1 1)' : undefined}
                    strokeLinejoin="round"
                    style={{ fill: s > 0 ? 'var(--r-blue-700)' : 'none', fillOpacity: s > 0 ? 0.12 + 0.83 * s : 0, stroke: 'var(--r-prev)', strokeWidth: 1.2 }}
                  />
                )
              })
            )}
            <text x="100" y="408" textAnchor="middle" fontSize="13" fill="var(--r-muted)">
              {label}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="r-small" style={{ textAlign: 'center' }}>
        {f.t.zonesScale}
      </figcaption>
    </figure>
  )
}

/** With the physio block in the report, its sessions and exercises are told there, not again among what helped. */
function nonDrugShares(d: ReportData) {
  return tagShares(d.current, (e) => (d.physio ? e.positiveActions?.filter((a) => !isSessionLabel(a) && !isExercisesLabel(a)) : e.positiveActions))
}
const physioMoved = (d: ReportData) => !!d.physio && d.current.some((e) => e.positiveActions?.some((a) => isSessionLabel(a) || isExercisesLabel(a)))

function NonDrug({ d }: { d: ReportData }) {
  const { f } = d
  const shares = nonDrugShares(d)
  if (!shares.length) return null
  return (
    <>
      <H level={2} kind="habits">
        {f.t.nonDrug} <span className="r-hint">{f.t.nonDrugHint}</span>
      </H>
      <div className="r-bars wide">
        {shares.map(([action, share]) => (
          <div className="r-row" key={action}>
            <span>{action}</span>
            <div>
              <div className="r-fill" style={{ width: `${share * 100}%` }} />
            </div>
            <span className="r-pct">{f.pct(share)}</span>
          </div>
        ))}
      </div>
      {physioMoved(d) && <p className="r-small">{getTranslations(d.options.language).physio.reportNonDrugMoved}</p>}
    </>
  )
}

/**
 * « Suivi kiné », in the report. For the family doctor, what helps decide, in a few lines: the sessions, the result kept for them with the
 * goals, the exercises in one figure, the patient's question. For the pain clinic, all of it once, in two columns (the exercises: how many,
 * how they felt, why not; the result: the pain, the goals, with and without exercises), then the pain around the sessions of the period.
 */
function PhysioBlock({ d }: { d: ReportData }) {
  const { f, physio } = d
  if (!physio) return null
  const t = getTranslations(d.options.language).physio
  const lang = d.options.language
  const gp = d.options.variant === 'gp'
  const ex = physio.exercises
  const r = physio.result
  const sessions =
    f.format(t.reportSessions, { n: physio.sessions }) +
    (physio.series ? f.format(t.reportSeries, { total: physio.series.total, date: f.fullDate(physio.series.start), done: physio.series.done }) : '') +
    (physio.therapist ? f.format(t.reportTherapist, { name: physio.therapist }) : '') +
    '.'
  const exercisesLine = ex && (
    <>
      {f.format(gp ? t.reportExercises : t.reportExercisesShort, { text: ex.text, done: Number.isInteger(ex.count.done) ? ex.count.done : f.nf(ex.count.done), date: f.fullDate(ex.since) })}
      {ex.count.planned ? f.format(t.reportPlanned, { planned: ex.count.planned }) : ''}
      {ex.count.part ? getTranslations(lang).decisions.habitPartial.replace('{{n}}', String(ex.count.part)) : ''}
      {!gp && ex.count.gentle ? f.format(t.exercisesGentle, { n: ex.count.gentle }) : ''}.
    </>
  )
  const resultLine = r && (
    <p>
      <b>{t.reportResultTitle}</b> ({f.fullDate(r.start)} – {f.fullDate(r.end)}).{' '}
      {f.format(t.reportResult, { first: r.first.mean === null ? '–' : f.nf(r.first.mean), n: r.window, nFirst: r.first.n, last: r.last.mean === null ? '–' : f.nf(r.last.mean), nLast: r.last.n, way: t.reportResultWays[r.way] })}
    </p>
  )
  const goalLines = physio.goals?.map((g) => <p key={g.goal.id}>{f.format(t.reportGoal, { text: g.goal.text, first: g.first ?? '–', last: g.last ?? '–', when: t.reportGoalWhen[g.end !== undefined ? 'end' : 'last'] })}</p>)
  // Shown once: not when it is already among the questions for the appointment.
  const question = physio.question && !agendaItems(d).includes(physio.question) && <p className="r-quote">{f.format(t.reportQuestion, { q: physio.question })}</p>
  const h = physio.home
  const homeSince = h && f.format(t.reportHomeSince, { date: f.fullDate(h.start) })
  const homeFigures = h && [
    h.pain === null ? '' : h.way && h.reference ? f.format(t.reportHomePainRef, { v: f.nf(h.pain), ref: f.nf(h.reference.mean), way: t.reportHomeWays[h.way] }) : f.format(t.reportHomePain, { v: f.nf(h.pain) }),
    h.perWeekDone === null ? '' : f.format(h.perWeek ? t.reportHomeExercises : t.reportHomeExercisesNoPlan, { v: f.nfx(Math.round(h.perWeekDone * 10) / 10), n: h.perWeek ?? 0 }),
    h.part ? f.format(t.partRead, { days: h.part.days, list: h.part.skipped.map((x) => f.format(t.partReadItem, { text: x.text, n: x.n })).join(', ') }) : '',
  ]
    .filter(Boolean)
    .join(' ')
  const homeGoalLines = h?.goals.map((g) => {
    const { end, endAt, points } = homeGoalParts(g)
    const list = [end === null ? '' : f.format(endAt === 'end' ? t.homeGoalEnd : t.homeGoalSession, { v: end }), ...points.map((p) => f.format(t.homeGoalPoint, { v: p.value, date: f.fullDate(p.date) }))].filter(Boolean).join(', ')
    return (
      <p key={g.goal.id}>
        {f.format(t.homeGoalLine, { text: g.goal.text, list }).replace(/\.$/, '')} <span className="r-faint">({t.homeGoalScale.replace(/\.$/, '')})</span>.
      </p>
    )
  })
  const caveat = (
    <p className="r-small">
      {gp ? t.reportCaveatShort : t.reportCaveat}
      {r ? ` ${t.reportResultCaveat}` : ''}
    </p>
  )

  if (gp)
    return (
      <div className="r-card r-physio">
        <H level={2} kind="physio">{t.reportTitle}</H>
        <p>{sessions}</p>
        {resultLine}
        {goalLines}
        {ex && <p>{exercisesLine}</p>}
        {h && (
          <p>
            <b>{t.reportHomeTitle}</b> ({homeSince}). {homeFigures}
          </p>
        )}
        {homeGoalLines}
        {question}
        {caveat}
      </div>
    )

  const painWith = ex && ex.pain.with !== null && ex.pain.without !== null ? <p>{f.format(t.reportPain, { with: f.nf(ex.pain.with), without: f.nf(ex.pain.without) })}</p> : null
  const right = (resultLine || goalLines?.length || painWith) && (
    <div>
      <H level={3}>{r ? t.reportResultTitle : t.reportPainGoalTitle}</H>
      {r ? <p>{f.format(t.reportResult, { first: r.first.mean === null ? '–' : f.nf(r.first.mean), n: r.window, nFirst: r.first.n, last: r.last.mean === null ? '–' : f.nf(r.last.mean), nLast: r.last.n, way: t.reportResultWays[r.way] })} <span className="r-faint">({f.fullDate(r.start)} – {f.fullDate(r.end)})</span></p> : null}
      {goalLines}
      {painWith}
    </div>
  )
  const left = ex && (
    <div>
      <H level={3}>{t.reportExercisesTitle}</H>
      <p>{exercisesLine}</p>
      {ex.count.strain ? <p>{f.format(t.docStrain, { n: ex.count.strain, m: ex.count.done - ex.count.part / 2 })}</p> : null}
      {ex.reasons.length ? <p>{f.format(t.reportReasons, { list: ex.reasons.map((x) => f.format(t.exercisesReason, { reason: t.reasons[x.reason].toLocaleLowerCase(), n: x.n })).join(', ') })}</p> : null}
    </div>
  )
  const a = physio.around
  return (
    <div className="r-card r-physio">
      <H level={2} kind="physio">
        {t.reportTitle} <span className="r-hint">{sessions}</span>
      </H>
      {left && right ? (
        <div className="r-grid2">
          {left}
          {right}
        </div>
      ) : (
        left || right
      )}
      {a && (
        <>
          <H level={3}>
            {t.reportAroundTitle} <span className="r-hint">{f.format(t.reportAroundHint, { n: a.sessions })}</span>
          </H>
          <table className="r-around">
            <thead>
              <tr>
                {t.reportAroundCols.map((c, i) => (
                  <th key={c} scope="col" className={i === 1 ? 'on' : undefined}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {a.cols.map((c, i) => (
                  <td key={i}>
                    {c.mean === null ? (
                      <span className="r-faint">–</span>
                    ) : (
                      <span className="r-cell num">
                        <i aria-hidden style={{ background: rampColor(c.mean) }} />
                        {f.nf(c.mean)}
                      </span>
                    )}
                    <span className="r-n">{f.format(t.reportAroundN, { n: c.n })}</span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </>
      )}
      {h && (
        <>
          <H level={3}>
            {t.reportHomeTitle} <span className="r-hint">{homeSince}</span>
          </H>
          {homeFigures && <p>{homeFigures}</p>}
          <HomeWeeksTable h={h} d={d} />
          {homeGoalLines}
        </>
      )}
      {question}
      {caveat}
    </div>
  )
}

/** The home programme week by week, for the CETD report: the end of the series first as a landmark, then each week's exercises and mean pain. */
function HomeWeeksTable({ h, d }: { h: HomeReading; d: ReportData }) {
  const { f } = d
  const t = getTranslations(d.options.language).physio
  const swatch = (v: number | null) =>
    v === null ? (
      <span className="r-faint">–</span>
    ) : (
      <span className="r-cell num">
        <i aria-hidden style={{ background: rampColor(v) }} />
        {f.nf(v)}
      </span>
    )
  return (
    <table className="r-around r-home">
      <thead>
        <tr>
          <td />
          {h.reference && <th scope="col">{t.reportHomeRef}</th>}
          {h.weeks.map((w) => (
            <th key={w.start} scope="col">
              {w.current ? t.reportHomeCurrent : f.format(t.reportHomeWeek, { date: f.dayMonth(w.start) })}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">{t.reportHomeRowExercises}</th>
          {h.reference && <td className="r-faint">–</td>}
          {h.weeks.map((w) => (
            <td key={w.start} className="num">
              {f.nfx(w.done)}
              {h.perWeek ? <span className="r-faint"> / {h.perWeek}</span> : null}
            </td>
          ))}
        </tr>
        <tr>
          <th scope="row">{t.reportHomeRowPain}</th>
          {h.reference && <td>{swatch(h.reference.mean)}</td>}
          {h.weeks.map((w) => (
            <td key={w.start}>{swatch(w.pain)}</td>
          ))}
        </tr>
      </tbody>
    </table>
  )
}

function agendaItems(d: ReportData): string[] {
  return d.options.agenda.map((a) => a.trim()).filter(Boolean)
}

/** The leads the patient kept for the appointment, in their own diary's numbers: the high side of each factor first. */
function noticedLine(d: ReportData, lead: Lead): string {
  const { f } = d
  const t = f.t
  const action = actionInSentence(lead.action ?? '')
  const [name, high, low] = {
    sleep: [t.noticedSleep, t.noticedSleepHigh, t.noticedSleepLow],
    stress: [t.noticedStress, t.noticedStressHigh, t.noticedStressLow],
    activity: [t.noticedActivity, t.noticedActivityHigh, t.noticedActivityLow],
    action: [lead.action ?? '', f.format(t.noticedActionHigh, { action }), t.noticedActionLow],
  }[lead.kind]
  return f.format(t.noticedLine, {
    name,
    a: f.nf(lead.high.mean),
    aLabel: high,
    aN: lead.high.n,
    b: f.nf(lead.low.mean),
    bLabel: low,
    bN: lead.low.n,
  })
}

/** One trial the patient ran, as the diary reads it: the days with the action beside the others, and for a drawn trial the next day too. */
function trialLine(d: ReportData, { trial, result }: ReportTrial): string {
  const { f } = d
  if (trial.plan) {
    const line = f.format(f.t.noticedTrialDrawnLine, {
      action: trial.action,
      days: trial.plan.length,
      from: f.dayMonth(trial.start),
      to: f.dayMonth(trial.end),
      a: f.nf(result.with.mean),
      aN: result.with.n,
      b: f.nf(result.without.mean),
      bN: result.without.n,
    })
    return result.next ? line + f.format(f.t.noticedTrialNext, { c: f.nf(result.next.with.mean), d: f.nf(result.next.without.mean) }) : line
  }
  return f.format(f.t.noticedTrialLine, {
    action: trial.action,
    from: f.dayMonth(trial.start),
    to: f.dayMonth(trial.end),
    a: f.nf(result.with.mean),
    aN: result.with.n,
    b: f.nf(result.without.mean),
    bN: result.without.n,
  })
}

function Noticed({ d }: { d: ReportData }) {
  const { f, noticed, trials } = d
  if (!noticed.length && !trials.length) return null
  return (
    <>
      <H level={2} kind="noticed">{f.t.noticed}</H>
      <div className="r-quote">
        <ul>
          {noticed.map((lead) => (
            <li key={lead.key}>{noticedLine(d, lead)}</li>
          ))}
          {trials.map((t) => (
            <li key={`${t.trial.key}-${t.trial.start}`}>{trialLine(d, t)}</li>
          ))}
        </ul>
      </div>
      <p className="r-small">
        {noticed.length > 0 && f.t.noticedNote} {trials.some((x) => !x.trial.plan) && f.t.noticedTrialNote}
        {trials.some((x) => !x.trial.plan && x.result.gap > 0) && ` ${f.t.noticedTrialHarder}`}
        {trials.some((x) => x.trial.plan) && ` ${f.t.noticedTrialDrawnNote}`}
      </p>
    </>
  )
}

/** The treatments taken as needed: doses noted in the period, and in the period before (shorter when the journal began inside it). */
function asNeededRows(d: ReportData): { name: string; now: number; days: number; before: number | null }[] {
  const doses = (entries: readonly LoggedEntry[], id: string) =>
    entries.reduce((n, e) => n + (e.intakes ?? []).filter((i) => i.medicationId === id).reduce((k, i) => k + (i.doses ?? 1), 0), 0)
  return d.meds
    .filter((m) => m.regimen === 'asNeeded' && m.doses > 0)
    .map((m) => ({ name: m.med.name, now: m.doses, days: m.daysTaken, before: d.previous.length ? doses(d.previous, m.med.id) : null }))
    .sort((a, b) => b.now - a.now)
}

function AsNeededBlock({ d }: { d: ReportData }) {
  const { f } = d
  const rows = asNeededRows(d)
  if (!rows.length) return null
  return (
    <>
      <H level={2} kind="treatments">{f.t.oneMinAsNeeded}</H>
      <table className="r-asneeded">
        <thead>
          <tr>
            <th scope="col">{f.t.oneMinAsNeededCol}</th>
            <th scope="col" className="r">{f.format(f.t.oneMinNow, { n: d.p.periodDays })}</th>
            <th scope="col" className="r">{f.format(f.t.oneMinBefore, { n: d.p.prevDays })}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} data-row>
              <th scope="row">{r.name}</th>
              <td className="r num">
                <b>{f.format(f.t.oneMinDoses, { n: r.now })}</b> <span className="r-hint">· {f.format(f.t.oneMinDays, { n: r.days })}</span>
              </td>
              <td className="r num">{r.before === null ? '—' : f.format(f.t.oneMinDoses, { n: r.before })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/** « Ce qu'on a décidé »: the decisions of the last appointment and what the journal shows since each one, counted and never judged. */
function DecisionsBlock({ d }: { d: ReportData }) {
  const { f, decided } = d
  if (!decided) return null
  const t = getTranslations(d.options.language).decisions
  return (
    <>
      <H level={2} kind="decisions">{f.format(t.sinceTitle, { date: f.fullDate(decided.date) })}</H>
      <table className="r-decisions">
        <thead>
          <tr>
            <th scope="col" style={{ width: '34%' }}>{f.t.decisionsColDecision}</th>
            <th scope="col">{f.t.decisionsColJournal}</th>
          </tr>
        </thead>
        <tbody>
          {decided.follows.map((x, i) => (
            <tr key={i} data-row>
              <th scope="row">
                <b>{x.decision.text}</b>
                <br />
                <span className="r-small">{t.kinds[x.decision.kind].toLocaleLowerCase(d.options.language)}</span>
              </th>
              <td>{followLines(x, t, d.options.language, (v) => f.nf(v)).join(' ') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="r-small">
        {t.declared} {t.caveat}
      </p>
    </>
  )
}

/** What the patient wants to bring up, near the top of page 1: their priority first, in bold. */
function Agenda({ d }: { d: ReportData }) {
  const priority = d.options.agendaPriority
  return (
    <>
      <H level={2} kind="agenda">{d.f.t.agenda}</H>
      <div className="r-quote">
        <ul>
          {agendaItems(d).map((a, i) => (
            <li key={i}>{priority && a.startsWith(priority) ? <b>{a}</b> : a}</li>
          ))}
        </ul>
      </div>
    </>
  )
}

/** What the patient noted after the last appointment. */
function LastNote({ d }: { d: ReportData }) {
  const note = d.options.lastNote
  if (!note) return null
  return (
    <>
      <H level={2} kind="notes">{d.f.format(d.f.t.lastNoteTitle, { date: d.f.fullDate(note.date) })}</H>
      <div className="r-quote">
        <p style={{ whiteSpace: 'pre-line' }}>{note.text}</p>
      </div>
    </>
  )
}

/** Notes on the report: all of them, or the GP's last three on hard days. */
function noteItems(d: ReportData, all: boolean): LoggedEntry[] {
  const withNotes = d.current.filter((e) => e.notes?.trim())
  const hard = withNotes.filter((e) => e.painLevel >= 6)
  return all ? withNotes : (hard.length ? hard : withNotes).slice(-3)
}

function Notes({ d, all, list, from, to, continued }: { d: ReportData; all: boolean; list: LoggedEntry[]; from: number; to: number; continued: boolean }) {
  const { f } = d
  return (
    <>
      <H level={2} kind="notes">
        {f.t.notes} <span className="r-hint">{all ? f.t.notesHintAll : f.t.notesHintGp}</span>
        <Continued f={f} on={continued} />
      </H>
      <ul className="r-notes">
        {list.slice(from, to).map((e) => (
          <li key={e.date} data-row>
            <span className="r-muted">{f.weekdayDate(e.date)}</span>
            <span className="num">{e.painLevel}/10</span>
            <span>{e.notes}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function Associations({ d }: { d: ReportData }) {
  const { f, all, options } = d
  const t = f.t
  const rows = [
    association(all, 'sleepQuality', (e) => e.sleepQuality),
    association(all, 'sleepHours', (e) => e.sleepHours),
    association(all, 'stress', (e) => e.stressLevel),
    association(all, 'activityPrev', (_, prev) => prev?.activityLevel),
    association(all, 'positiveActions', (e) => e.positiveActions?.length),
    association(all, 'pressure', pressureChange(all)),
    association(all, 'fatigue', (e) => e.fatigueLevel),
  ].filter((a): a is Association => a !== null)

  const contexts = [
    compareContext(all, 'afterActive', (_, prev) => (prev?.activityLevel === undefined ? undefined : prev.activityLevel >= 8)),
    compareContext(all, 'actions', (e) => {
      const n = e.positiveActions?.length
      return n === undefined ? undefined : n >= 2 ? true : n === 0 ? false : undefined
    }),
    options.includeCycle && all.some((e) => periodDayOf(e)) ? compareContext(all, 'period', (e) => !!periodDayOf(e)) : null,
  ].filter((c): c is ContextComparison => c !== null)

  if (!rows.length && !contexts.length) return null
  const median = (v: number, n: number) => (
    <>
      {f.nfx(v)}/10 <span className="r-faint">(n = {n})</span>
    </>
  )
  return (
    <>
      <H level={2} kind="compare">{t.associations}</H>
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">{t.colFactor}</th>
              {/* Not uppercased like other headers: a capital rho reads as a P. */}
              <th scope="col" className="r" style={{ textTransform: 'none' }}>
                ρ
              </th>
              <th scope="col" aria-hidden>−1 · 0 · +1</th>
              <th scope="col">{t.colStrength}</th>
              <th scope="col" className="r">n</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const key = a.key as keyof typeof t.factorLabels
              const note = t.factorNotes[key as keyof typeof t.factorNotes]
              return (
                <tr key={a.key}>
                  <th scope="row">
                    {t.factorLabels[key]}
                    {note && <span className="sm">{note}</span>}
                  </th>
                  <td className="r">{f.signed(a.rho, 2)}</td>
                  <td aria-hidden>
                    <svg viewBox="0 0 100 10" style={{ width: 100 }}>
                      <line x1={50} x2={50} y1={0} y2={10} stroke={R.axis} />
                      <rect x={a.rho < 0 ? 50 + a.rho * 50 : 50} y={2} width={Math.abs(a.rho) * 50} height={6} rx={2} fill={a.rho < 0 ? R.blue : R.orange} />
                    </svg>
                  </td>
                  <td>{t.strengths[strengthIndex(a.rho)]}</td>
                  <td className="r">{a.n}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {contexts.length > 0 && (
        <table style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th scope="col">{t.contexts}</th>
              <th scope="col" className="r">{t.yes}</th>
              <th scope="col" className="r">{t.otherwise}</th>
            </tr>
          </thead>
          <tbody>
            {contexts.map((c) => (
              <tr key={c.key}>
                <th scope="row">{t.contextLabels[c.key as keyof typeof t.contextLabels]}</th>
                <td className="r">{median(c.withMedian, c.withN)}</td>
                <td className="r">{median(c.withoutMedian, c.withoutN)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="r-small">{t.associationsNote}</p>
    </>
  )
}

/** Numbers (1-based) of the references the 2-page GP summary cites. Footnote
 * numbers are positions in REFERENCES, so the list keeps them with `value`. */
const GP_REFERENCES = [1, 2, 8, 9, 16]

/** The guideline that recalls the definition of medication overuse headache, cited by the reference points in the headache lines. */
const MOH_REFERENCE = REFERENCES.findIndex((r) => r.pmid === '36031642') + 1

/** The short report lists its sources by hand: the guideline joins them when the reference points are on it. */
const gpReferences = (d: ReportData) => (summarizeHeadaches(d.current).acuteMedDays > 0 ? [...GP_REFERENCES, MOH_REFERENCE] : GP_REFERENCES)

function References({
  numbers,
  title,
  uses,
}: {
  numbers: number[]
  title: string
  /** When given, each reference is followed by how OUCH uses it. */
  uses?: Pick<ReportData['f']['t'], 'referenceUses' | 'referenceUsesLabel'>
}) {
  return (
    <>
      <H level={3} kind="references">{title}</H>
      <ol className="r-refs">
      {numbers.map((n) => (
          <li key={n} value={n}>
            {REFERENCES[n - 1].citation}
            {uses && (
              <span className="r-ref-use">
                {uses.referenceUsesLabel} {uses.referenceUses[n - 1]}
              </span>
            )}
          </li>
        ))}
      </ol>
    </>
  )
}

/** The indicators the patient named in their own words: described as noted, marked as theirs, never scored. */
function OwnIndicatorsBlock({ d }: { d: ReportData }) {
  const { f } = d
  const t = f.t.own
  const lines = ownLines(d.options.ownIndicators, d.current, d.previous, t, f.format, (v) => f.nf(v))
  if (lines.length === 0) return null
  return (
    <>
      <H level={2} kind="indicators">{t.title}</H>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="r-small">{t.note}</p>
    </>
  )
}
