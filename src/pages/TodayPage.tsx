import { useState } from 'react'
import { LazyShareSheet } from '../components/weather/LazyShareSheet'
import { IS_DEMO } from '../lib/demoMode'
import { DailyEntryForm } from '../components/entry/DailyEntryForm'
import { Footer } from '../components/layout/Footer'
import { hasPain } from '../lib/loggedEntries'
import { useAllEntries, useLoggedEntries, useTodayEntry } from '../hooks/useEntries'
import type { TodayMessages } from '../lib/todayMessages'
import type { Tab } from '../components/layout/TabBar'
import type { Detail } from './JournalReading'
import { useSettings } from '../hooks/useSettings'
import { useWeatherImageDue } from '../hooks/useWeatherImageDue'
import { format, useLocale, useTranslation } from '../i18n'
import { takeWeatherShareNotice } from '../lib/weatherShareRuntime'
import { IconCloud, IconMoodKid, type Icon } from '@tabler/icons-react'
import { GroupCaption } from '../components/ui/Card'
import { BackupReminderCard } from '../components/backup/BackupReminderCard'
import { RemindersCard } from '../components/today/RemindersCard'
import { YearTodayCard } from '../components/year/YearTodayCard'
import { TodayList } from '../components/today/TodayList'
import { NewsButton } from '../components/news/NewsButton'
import { useEarlyAccess } from '../lib/earlyAccess'
import { shiftISO, todayISO } from '../lib/dates'
import { DayMenu } from '../components/today/DayMenu'
import { DemoExitLine } from '../components/demo/DemoExitLine'
import { TrialBanner, TrialTodayCard } from '../components/trial/TrialToday'
import { PhysioBanner } from '../components/physio/PhysioBanner'
import { PhysioEndQuestion } from '../components/physio/PhysioEndQuestion'
import { PhysioHomeAsk } from '../components/physio/PhysioHomeAsk'
import { PhysioHomeCheck } from '../components/physio/PhysioHomeCheck'
import { PhysioResultShort } from '../components/physio/PhysioResultCard'
import { physioTherapist, resultFresh, seriesGoals, seriesResult } from '../lib/physio'
import { usePhysio } from '../hooks/usePhysio'
import { ToolsSheet } from '../components/settings/ToolsSheet'
import { shareShown, toolsPace } from '../lib/toolsPace'

export function TodayPage({
  onGoToBackup,
  onOpenSettings,
  news,
  onOpenKids,
  onGoToTab,
  messages,
  onOpenPhysio,
}: {
  onGoToBackup: () => void
  onOpenSettings: () => void
  /** « Nouveautés »: how many items are unread (0 on a quiet day: the dot waits), and what opens the sheet. */
  news?: { unread: number; onOpen: () => void }
  /** Absent when the kids' page is turned off in the settings. */
  onOpenKids?: () => void
  onGoToTab: (tab: Tab, date?: string, detail?: Detail) => void
  /** What waits on the day's page: worked out once, by the app, which also needs it for the Trends dot. */
  messages: TodayMessages | null
  /** « Suivi kiné »: opens « Pour ton kiné », the screen to show the physio. */
  onOpenPhysio: () => void
}) {
  const entry = useTodayEntry()
  const settings = useSettings()
  const t = useTranslation()
  const { intlLocale } = useLocale()
  // Back from Dropbox after allowing the daily image's link: the share sheet opens again and says how it went.
  const [shareNotice] = useState(takeWeatherShareNotice)
  const [sharing, setSharing] = useState(shareNotice !== null)
  const today = todayISO()
  // The day's page can note yesterday too (its title is a menu), the day still well remembered; an older day is noted in the journal.
  // Back on today at each visit of the tab (the page is drawn anew).
  const [onYesterday, setOnYesterday] = useState(false)
  // Switched from the title's menu: the title takes the focus back once the page is drawn for the other day.
  const [switched, setSwitched] = useState(false)
  const yesterday = shiftISO(today, -1)
  const date = onYesterday ? yesterday : today
  // « Noter hier » from the list « Pour toi »: yesterday opens here, on the day's page, rather than in the journal.
  const goToTab: typeof onGoToTab = (tab, day, detail) => {
    if (tab === 'journal' && day === yesterday && !detail) {
      setOnYesterday(true)
      window.scrollTo(0, 0)
    } else onGoToTab(tab, day, detail)
  }
  // The title is the menu of the day: today or yesterday, and the way to an older day.
  const dayPage = {
    title: (
      <DayMenu
        onYesterday={onYesterday}
        yesterday={yesterday}
        onChoose={(y) => {
          setOnYesterday(y)
          setSwitched(true)
        }}
        onOlder={() => onGoToTab('journal')}
        autoFocus={switched}
      />
    ),
    past: onYesterday,
  }
  const earlyAccess = useEarlyAccess()
  // A journal begun « Doucement »: the way to the other tools is one quiet line at the bottom of the page.
  const gradual = toolsPace(settings) === 'gradual'
  const [toolsOpen, setToolsOpen] = useState(false)

  // What waits for the person is one quiet line under the title, which opens a
  // list (never during a flare: the soft word of the hard days stands alone).
  // The backup reminder keeps its own card: losing the journal is the worst case.
  const logged = useLoggedEntries()
  // A drawn trial under way has its own line under the title and its card in the form (a week from before the draw stays in « Pour toi »).
  const trial = settings.leadTrial?.plan ? settings.leadTrial : undefined
  // « Suivi kiné »: its own banner under the title too, slimmer when a trial's banner is there.
  const physio = usePhysio(settings)
  const allEntries = useAllEntries()
  // The end of a series: for a week after its last session, a short card in place of the line under the title, the whole result on « Pour
  // ton kiné » (not on a hard day: the line then says the result is ready and opens it there).
  const result = physio && allEntries && settings.physioSeries ? seriesResult({ allEntries, past: settings.pastConsultations, series: settings.physioSeries, today }) : null
  const showResult = !!result && !!settings.physioSeries && resultFresh(settings.physioSeries, result.end, today) && !messages?.quiet
  // « Doucement »: the weather tile waits until sharing was brought and taken (or a share is already set up).
  const canShareWeather = !!entry && hasPain(entry) && shareShown(settings)
  // The daily image goes to Dropbox on its own: the tile says that it is on its way, then when it went.
  const imageDue = useWeatherImageDue()
  const autoSentAt = settings.weatherShare?.sentAt
  const autoSentToday = autoSentAt !== undefined && todayISO(new Date(autoSentAt)) === today
  const weatherHint = imageDue && !settings.weatherShare?.lastFailure
    ? t.today.shareWeatherSendingHint
    : autoSentToday
    ? format(t.today.shareWeatherAutoHint, { time: new Date(autoSentAt).toLocaleTimeString(intlLocale, { hour: '2-digit', minute: '2-digit' }) })
    : t.today.shareWeatherHint

  const share = (canShareWeather || onOpenKids) && (
    <section aria-labelledby="share-title" data-tour="share" className="mt-1 flex flex-col gap-2">
      <GroupCaption>
        <span id="share-title">{t.today.shareTitle}</span>
      </GroupCaption>
      <div className="grid grid-cols-2 gap-2">
        {canShareWeather && (
          <ShareTile
            icon={IconCloud}
            title={t.today.shareWeather}
            hint={weatherHint}
            onClick={() => setSharing(true)}
            tint="var(--cat-weather-soft)"
            color="var(--cat-weather)"
          />
        )}
        {onOpenKids && (
          <ShareTile
            icon={IconMoodKid}
            title={t.today.kidsTile}
            hint={t.today.kidsTileHint}
            onClick={onOpenKids}
            tint="var(--kids-soft, #ece4f8)"
            color="var(--kids, #6b4fa8)"
          />
        )}
      </div>
    </section>
  )

  return (
    <div className="wide-page relative isolate flex flex-col gap-4 px-4 pt-4 pb-28">
      {IS_DEMO ? <DemoExitLine /> : <BackupReminderCard onBackup={onGoToBackup} />}
      <DailyEntryForm
        key={date}
        date={date}
        onGoToBackup={IS_DEMO ? undefined : onGoToBackup}
        onOpenSettings={onOpenSettings}
        headerAction={news && <NewsButton unread={news.unread} onClick={news.onOpen} />}
        dayPage={dayPage}
        afterPain={<RemindersCard onOpenConsultations={() => goToTab('consultation')} />}
        yearCard={<YearTodayCard />}
        afterHeader={
          <>
            {trial && logged && <TrialBanner trial={trial} entries={logged} today={today} still={!!messages?.quiet} />}
            {showResult && settings.physioSeries ? (
              <PhysioResultShort
                result={result}
                series={settings.physioSeries}
                goals={seriesGoals({ goals: settings.physioGoals, allEntries: allEntries ?? [], past: settings.pastConsultations, series: settings.physioSeries, today })}
                therapist={physioTherapist(settings.pastConsultations, settings.consultation)}
                onOpen={onOpenPhysio}
              />
            ) : (
              physio && allEntries && <PhysioBanner settings={settings} entry={entry} allEntries={allEntries} today={today} quiet={!!messages?.quiet} compact={!!(trial && logged)} onOpenScreen={onOpenPhysio} />
            )}
            {physio && allEntries && !messages?.quiet && <PhysioEndQuestion settings={settings} allEntries={allEntries} today={today} />}
            {physio && allEntries && !messages?.quiet && <PhysioHomeCheck settings={settings} allEntries={allEntries} today={today} onOpenPhysio={onOpenPhysio} />}
            {messages && logged && <TodayList messages={messages} settings={settings} entries={logged} today={today} earlyAccess={earlyAccess} onGoToTab={goToTab} />}
          </>
        }
        afterForm={share}
        beforeHelped={
          <>
            {showResult && settings.physioSeries && <PhysioHomeAsk settings={settings} series={settings.physioSeries} today={today} />}
            {trial && logged && <TrialTodayCard trial={trial} settings={settings} entries={logged} today={today} still={!!messages?.quiet} />}
          </>
        }
      />
      {sharing && canShareWeather && entry && (
        <LazyShareSheet entry={entry} displayName={settings.displayName || undefined} notice={shareNotice} onClose={() => setSharing(false)} />
      )}
      {gradual && (
        <button type="button" onClick={() => setToolsOpen(true)} className="self-center min-h-11 px-2 text-caption underline underline-offset-4" style={{ color: 'var(--color-ink-muted)' }}>
          {t.tools.title}
        </button>
      )}
      {toolsOpen && <ToolsSheet onClose={() => setToolsOpen(false)} />}
      <Footer />
    </div>
  )
}

/** A tile of the "Share" row: something to show to someone else (the day's weather, the page for the children). */
function ShareTile({ icon: I, title, hint, onClick, tint, color }: { icon: Icon; title: string; hint: string; onClick: () => void; tint: string; color: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left rounded-[var(--radius-card)] p-3.5 flex flex-col gap-2 min-h-11"
      style={{ background: tint, border: 'var(--card-border, 1px solid var(--color-hairline))' }}
    >
      <span className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: 'var(--color-surface)', color }} aria-hidden>
        <I size={20} stroke={1.8} />
      </span>
      <span>
        <span className="block text-body font-semibold">{title}</span>
        <span className="block text-caption" style={{ color: 'var(--color-ink-muted)' }}>
          {hint}
        </span>
      </span>
    </button>
  )
}
