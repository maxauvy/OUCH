import { useLockState } from './lib/appLock'
import { useLook } from './lib/look'
import { useIsDark } from './hooks/useIsDark'
import { AppLockGate } from './components/lock/AppLockGate'
import { handleProviderReturn } from './lib/autoBackupRuntime'
import { useAutoBackup } from './hooks/useAutoBackup'
import { useAudiencePing } from './hooks/useAudiencePing'
import { LazyWeatherShareSender } from './components/weather/LazyWeatherShareSender'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { TabBar, type Tab } from './components/layout/TabBar'
import { PageBack } from './components/layout/PageBack'
import { ReliefContext } from './components/relief/reliefContext'
import { BackupContext } from './components/settings/backupContext'
import { TreatmentsNavContext, type TreatmentsNav } from './components/treatments/treatmentsNav'
import type { Carer } from './lib/carers'
import type { SoulagerView } from './pages/SoulagerPage'
import { fromDoctor, launchTarget, simpleLink } from './lib/launchTarget'
import { simpleDoctorDot } from './lib/consultation'
import { SimpleToday } from './components/simple/SimpleToday'
import { SimpleDoctor } from './components/simple/SimpleDoctor'
import { SimpleOffer } from './components/simple/SimpleOffer'
import { simpleOnPatch } from './lib/simpleVersion'
import { reachedTools, toolsPace } from './lib/toolsPace'
import { DemoTag } from './components/demo/DemoTag'
import { UpdatedPill } from './components/layout/UpdatedPill'
import { IS_DEMO } from './lib/demoMode'
import { finishTour, tourPending } from './lib/demoSession'
import { TodayPage } from './pages/TodayPage'
import { JournalPage } from './pages/JournalPage'
import { loadJournalReading } from './pages/journalReadingLoader'
import type { Detail } from './pages/JournalReading'
import { useSettings, useSettingsLoaded } from './hooks/useSettings'
import { hasPain } from './lib/loggedEntries'
import { useAllEntries, useTodayEntry } from './hooks/useEntries'
import { oldZonesUsed } from './lib/bodyZones'
import { ZonesNotice } from './components/about/ZonesNotice'
import { NewsSheet } from './components/news/NewsSheet'
import { ThanksNote } from './components/news/ThanksNote'
import { SimplerNote } from './components/news/SimplerNote'
import { DuoNote } from './components/news/DuoNote'
import { daysWithOuch, DUO_CUTOFF, loggedBy, SIMPLER_CUTOFF, newsItems, newsToOpen, quietDay, thanksEligible, unreadNews, type NewsId, type NewsState } from './lib/news'
import { loggedEntries } from './lib/loggedEntries'
import { useLeadList } from './hooks/useLeadList'
import { useTodayMessages } from './hooks/useTodayMessages'
import { trendsDot } from './lib/leadHints'
import { updateSettings } from './db'
import { maybeShowReminder } from './lib/reminder'
import { clearWipedNotice, wipedNotice } from './lib/wipe'
import { requestStorageProtection } from './lib/storage'
import { firstLoadedLanguage, I18nProvider, useDictionary } from './i18n'
import type { Language } from './i18n'
import { todayISO } from './lib/dates'
import { withPageFade } from './lib/pageFade'
import { lazyPage } from './lib/lazyPage'

// The day's page and the journal open the app. The other screens, the first-run
// setup and the demo tour are loaded on demand, so the first paint does not wait
// for the charts and the report; once the app is idle they are fetched anyway
// (and kept offline by the service worker), so opening a tab is not slower.
const { Page: SettingsPage, load: loadSettings } = lazyPage(() => import('./pages/SettingsPage').then((m) => m.SettingsPage))
const { Page: ConsultationPage, load: loadConsultation } = lazyPage(() => import('./pages/ConsultationPage').then((m) => m.ConsultationPage))
const { Page: SoulagerPage, load: loadSoulager } = lazyPage(() => import('./pages/SoulagerPage').then((m) => m.SoulagerPage))
const ChildViewPage = lazy(() => import('./pages/ChildViewPage').then((m) => ({ default: m.ChildViewPage })))
const SetupWizard = lazy(() => import('./components/setup/SetupWizard').then((m) => ({ default: m.SetupWizard })))
const DemoTour = lazy(() => import('./components/demo/DemoTour').then((m) => ({ default: m.DemoTour })))

function useAppliedTheme(theme: 'system' | 'light' | 'dark') {
  useEffect(() => {
    if (theme === 'system') {
      delete document.documentElement.dataset.theme
    } else {
      document.documentElement.dataset.theme = theme
    }
    // Kept for public/boot.js, which stamps it before the next start's first frame.
    try {
      if (theme === 'system') localStorage.removeItem('ouch:theme')
      else localStorage.setItem('ouch:theme', theme)
    } catch {
      // Storage refused: the next start waits for the settings, as before.
    }
  }, [theme])
}

/** The page background of each look, light then dark: mirrors --color-paper in index.css. */
const LOOK_PAPER = { meteo: ['#f8f3fa', '#14121d'], leger: ['#fbf8fa', '#16131b'] } as const

/** The look itself is stamped on the page by lib/look.ts; here, the status bar colour that goes with it. */
function useAppliedLook(theme: 'system' | 'light' | 'dark') {
  const look = useLook()
  const dark = useIsDark(theme)
  // The system tints the status bar area with this colour (the notch and the
  // dynamic island on a phone): the page's own background (--color-paper of
  // each look, in index.css).
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) return
    const usual = meta.getAttribute('content') ?? ''
    meta.setAttribute('content', LOOK_PAPER[look][dark ? 1 : 0])
    return () => meta.setAttribute('content', usual)
  }, [look, dark])
}

/** The page's language, title and description follow the screens: applied once the language's dictionary is there. */
function useAppliedLanguage(language: Language) {
  const t = useDictionary(language)
  useEffect(() => {
    if (!t) return
    document.documentElement.lang = language
    document.title = t.meta.htmlTitle
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.metaDescription)
  }, [language, t])
}

function AppShell() {
  // Opened from a shortcut of the icon: the breathing screen, or the day's page (the default).
  const [launch] = useState(() => launchTarget(window.location.search))
  const [byDoctor] = useState(() => fromDoctor(window.location.search))
  const [bySimpleLink] = useState(() => simpleLink(window.location.search))
  const [tab, setTabOnly] = useState<Tab>(launch === 'souffler' ? 'soulager' : 'today')
  // Settings and the kids' page open from the day's page, as pages of their own: the tab bar stays, with Today lit.
  const [screen, setScreen] = useState<'settings' | 'kids' | null>(null)
  // A screen of the Soulager tab asked for from elsewhere (the soft word of a hard day); `key` makes each ask a fresh start.
  const [soulagerRequest, setSoulagerRequest] = useState<{ view: SoulagerView; key: number } | null>(launch === 'souffler' ? { view: 'breath', key: 0 } : null)
  const setTab = (next: Tab) => {
    setScreen(null)
    setTabOnly(next)
  }
  const [tourOpen, setTourOpen] = useState(() => IS_DEMO && tourPending())
  const settings = useSettings()
  const settingsLoaded = useSettingsLoaded()
  // « Version simple »: the day's page asks its questions one per screen, without the tab bar until they are answered; two tabs then.
  const simple = !!settings.simpleVersion
  // A journal begun « Doucement »: no « Nouveautés » (what is new in OUCH is news to someone who knew it before), its day's page calmer.
  const gradual = toolsPace(settings) === 'gradual'
  const [answering, setAnswering] = useState(false)
  // The `?version=simple` link opened in an app already set up asks before switching. Decided once, on the first render with the stored
  // settings (a setup done through the link afterwards is not asked again); never in the demo, nor when the simple version is already on.
  const [simpleOffer, setSimpleOffer] = useState<'pending' | 'open' | 'done'>(bySimpleLink ? 'pending' : 'done')
  if (simpleOffer === 'pending' && settingsLoaded) setSimpleOffer(settings.onboardingDone && !simple && !IS_DEMO ? 'open' : 'done')
  // The simple version has no Journal tab: turned on from the settings while it was open, the day's page takes its place.
  if (simple && tab === 'journal') setTabOnly('today')
  const todayEntry = useTodayEntry()
  const leadList = useLeadList()
  const messages = useTodayMessages()
  // The leads the day's list brings, or has had set aside, are not "new" on the Journal tab: the line says it already.
  const announced = [
    ...(messages?.items.flatMap((m) => (m.kind === 'lead' ? [m.lead.key] : [])) ?? []),
    ...Object.keys(settings.leadsSeen?.later ?? {}).flatMap((k) => (k.startsWith('lead:') ? [k.slice(5)] : [])),
  ]
  const allEntries = useAllEntries()
  // A journal that holds zones of the first versions is told about the new ones, once per device.
  const oldZones = useMemo(() => oldZonesUsed(allEntries ?? []), [allEntries])
  // « Nouveautés »: the button next to the settings, its sheet, and the item opened from it (or on its own, once per launch).
  const logged = useMemo(() => loggedEntries(allEntries ?? []), [allEntries])
  const today = todayISO()
  const newsState: NewsState = {
    hasOldZones: oldZones.length > 0,
    zonesNoticeSeen: !!settings.zonesNoticeSeen,
    thanksEligible: thanksEligible(logged),
    duoEligible: loggedBy(logged, DUO_CUTOFF),
    simplerEligible: loggedBy(logged, SIMPLER_CUTOFF),
    seen: settings.newsSeen ?? [],
  }
  // Detects the flares over the whole journal: only again when the journal or what the reading depends on changes.
  const quiet = useMemo(
    () => quietDay({ illnesses: settings.illnesses, logged, all: allEntries ?? [], markedFlares: settings.markedFlares, today }),
    [settings.illnesses, logged, allEntries, settings.markedFlares, today]
  )
  const unread = unreadNews(newsState)
  const [newsOpen, setNewsOpen] = useState(false)
  const [newsItem, setNewsItem] = useState<NewsId | null>(null)
  const [newsAutoDone, setNewsAutoDone] = useState(false)
  function markNewsSeen(id: NewsId) {
    const seen = settings.newsSeen ?? []
    void updateSettings({ newsSeen: seen.includes(id) ? seen : [...seen, id], ...(id === 'zones' ? { zonesNoticeSeen: true } : {}) })
  }
  useAppliedTheme(settings.theme)
  useEffect(() => {
    if (!settings.onboardingDone) return
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 2000))
    // All the tabs: a page left open across a release then already holds them (see main.tsx).
    idle(() => {
      void loadJournalReading()
      void loadSettings()
      void loadSoulager()
      void loadConsultation()
    })
  }, [settings.onboardingDone])
  useAppliedLook(settings.theme)
  useAutoBackup()
  useAudiencePing()
  // Set when the data was just deleted from Settings: said once at the start.
  const [wiped] = useState(wipedNotice)
  useEffect(() => {
    if (wiped) clearWipedNotice()
  }, [wiped])

  useEffect(() => {
    if (!settings.reminderEnabled) return
    const check = () => maybeShowReminder(settings.reminderTime, !!todayEntry && hasPain(todayEntry), todayISO(), settings.language)
    check()
    const id = setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [settings.reminderEnabled, settings.reminderTime, settings.language, todayEntry])

  // Once there is a first entry to lose, ask the browser to keep the data
  // (silent in most browsers; Firefox asks, which makes sense after a save).
  const hasEntry = !!todayEntry
  useEffect(() => {
    if (settings.onboardingDone && hasEntry) void requestStorageProtection()
  }, [settings.onboardingDone, hasEntry])

  // One unread item opens on its own, once per launch, after the setup and the tour, never on a quiet day nor in the demo.
  const autoNews = allEntries && settingsLoaded && settings.onboardingDone && !tourOpen && !IS_DEMO && !simple && !gradual && simpleOffer !== 'open' && simpleOffer !== 'pending' && !newsAutoDone ? newsToOpen(newsState, quiet) : null
  // Adjusted during render (React's pattern for state that follows other state): no effect, no extra paint without it.
  if (autoNews) {
    setNewsAutoDone(true)
    setNewsItem(autoNews)
  }

  // From the backup reminder: open the settings on the backup card.
  const [backupRequested, setBackupRequested] = useState(false)
  // A day the journal opens on when it is reached from the day's page.
  const [journalDate, setJournalDate] = useState<string | null>(null)
  // A page of the journal's reading it opens on (a lead announced on the day's page).
  const [journalDetail, setJournalDetail] = useState<Detail | null>(null)
  // « Mes traitements » asked for from elsewhere (the settings, the journal); `key` makes each ask a fresh start.
  const [treatmentsRequest, setTreatmentsRequest] = useState<number | null>(null)
  // A carer's page asked for: « Pour ton kiné » from the day's page (its line on a session day), or any of them from « Montrer à… » on
  // the journal's board; `at` makes each ask a fresh start.
  const [carerRequest, setCarerRequest] = useState<{ carer: Exclude<Carer, 'doctor'>; at: number } | null>(null)
  // The doctor's report asked for from the journal's board (« Préparer le rapport »); `key` makes each ask a fresh start.
  const [reportRequest, setReportRequest] = useState<number | null>(null)
  const treatmentsNav: TreatmentsNav = {
    openList: () => {
      setCarerRequest(null)
      setReportRequest(null)
      setTreatmentsRequest(Date.now())
      setTab('consultation')
    },
    openEffects: () => {
      setJournalDate(null)
      setJournalDetail('treatments')
      setTab('journal')
    },
    openReport: () => {
      setCarerRequest(null)
      setTreatmentsRequest(null)
      setReportRequest(Date.now())
      setTab('consultation')
      window.scrollTo(0, 0)
    },
    openCarer: (carer) => {
      setTreatmentsRequest(null)
      setReportRequest(null)
      setCarerRequest({ carer, at: Date.now() })
      setTab('consultation')
      window.scrollTo(0, 0)
    },
  }
  // Back from a provider's page (Dropbox): finish the link, then show the Settings, which say how it went.
  useEffect(() => {
    void handleProviderReturn().then((notice) => {
      if (notice) {
        setScreen('settings')
        setBackupRequested(true)
      }
    })
  }, [])
  function goToBackup() {
    setBackupRequested(true)
    setScreen('settings')
    requestAnimationFrame(() => document.getElementById('backup')?.scrollIntoView({ block: 'start' }))
  }

  // The word of the shortcut is spent: a reload or a bookmark opens the app as usual.
  useEffect(() => {
    if (launch || byDoctor || bySimpleLink) window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  }, [launch, byDoctor, bySimpleLink])

  // A page opened from Today starts at its top.
  useEffect(() => {
    if (screen) window.scrollTo(0, 0)
  }, [screen])

  // Wait for the stored settings, or the setup would flash on every launch.
  if (!settingsLoaded) return null

  // The setup covers the whole screen; the app behind it is not rendered, so
  // neither focus nor a screen reader can wander into it.
  if (!settings.onboardingDone) {
    return (
      <Suspense fallback={null}>
        <SetupWizard
          wiped={wiped}
          byDoctor={byDoctor}
          simpleLink={bySimpleLink}
          onDone={() => {
            setTab('today')
            updateSettings({ onboardingDone: true })
          }}
          onWebdav={() => {
            void updateSettings({ onboardingDone: true })
            goToBackup()
          }}
        />
      </Suspense>
    )
  }

  return (
    <>
      {!IS_DEMO && <LazyWeatherShareSender />}
      <main className="flex-1">
        <ReliefContext.Provider
          value={(view) => {
            setSoulagerRequest({ view, key: Date.now() })
            setTab('soulager')
          }}
        >
        <BackupContext.Provider value={goToBackup}>
        <TreatmentsNavContext.Provider value={treatmentsNav}>
        <Suspense fallback={null}>
        {screen === 'settings' && (
          <PageBack onBack={() => setScreen(null)}>
            <SettingsPage openBackup={backupRequested} onReplayTour={() => setTourOpen(true)} />
          </PageBack>
        )}
        {screen === 'kids' && settings.kidsTabEnabled && (
          <PageBack onBack={() => setScreen(null)}>
            <ChildViewPage />
          </PageBack>
        )}
        {screen === null && tab === 'today' && simple && (
          <SimpleToday
            onAnswering={setAnswering}
            onOpenSettings={() => {
              setBackupRequested(false)
              setScreen('settings')
            }}
          />
        )}
        {screen === null && tab === 'today' && !simple && (
          <TodayPage
            onGoToBackup={goToBackup}
            onOpenSettings={() => {
              setBackupRequested(false)
              setScreen('settings')
            }}
            news={gradual ? undefined : { unread: quiet ? 0 : unread.length, onOpen: () => setNewsOpen(true) }}
            messages={messages}
            onOpenPhysio={() => {
              setReportRequest(null)
              setCarerRequest({ carer: 'physio', at: Date.now() })
              setTab('consultation')
              window.scrollTo(0, 0)
            }}
            onOpenKids={settings.kidsTabEnabled ? () => setScreen('kids') : undefined}
            onGoToTab={(next, date, detail) => {
              setBackupRequested(false)
              setJournalDate(date ?? null)
              setJournalDetail(detail ?? null)
              setTab(next)
            }}
          />
        )}
        {screen === null && tab === 'journal' && !simple && <JournalPage key={`${journalDate ?? ''}|${journalDetail ?? ''}`} openDate={journalDate} openDetail={journalDetail} />}
        {screen === null && tab === 'soulager' && (
          <SoulagerPage
            key={soulagerRequest?.key ?? 'tab'}
            request={soulagerRequest?.view}
            onExit={() => {
              setSoulagerRequest(null)
              setTab('today')
            }}
          />
        )}
        {screen === null && tab === 'consultation' && simple && <SimpleDoctor />}
        {screen === null && tab === 'consultation' && !simple && <ConsultationPage key={`${treatmentsRequest ?? 'tab'}|${carerRequest?.at ?? ''}|${reportRequest ?? ''}`} openTreatments={treatmentsRequest !== null} openCarer={carerRequest?.carer} openReport={reportRequest !== null} />}
        </Suspense>
        </TreatmentsNavContext.Provider>
        </BackupContext.Provider>
        </ReliefContext.Provider>
      </main>
      {!(simple && answering && screen === null && tab === 'today') && <TabBar
        simple={simple}
        active={tab}
        tag={IS_DEMO && !tourOpen ? <DemoTag /> : undefined}
        // « Doucement »: no dot for a new lead until « Ce qui semble t'aider » was taken.
        badged={tab !== 'journal' && (!gradual || reachedTools(settings.leadsSeen?.later).includes('leads')) && trendsDot({ shown: leadList?.shown ?? [], seen: settings.leadsSeen, enabled: settings.suggestionsEnabled, announced }) ? ['journal'] : simple && tab !== 'consultation' && simpleDoctorDot(settings, today) ? ['consultation'] : []}
        onChange={(next) =>
          withPageFade(() => {
            setBackupRequested(false)
            setJournalDate(null)
            setJournalDetail(null)
            setSoulagerRequest(null)
            setTreatmentsRequest(null)
            setCarerRequest(null)
            setReportRequest(null)
            setTab(next)
          })
        }
      />}
      {simpleOffer === 'open' && (
        <SimpleOffer
          onYes={() => {
            setSimpleOffer('done')
            setTab('today')
            void updateSettings(simpleOnPatch(settings.enabledFactors))
          }}
          onNo={() => setSimpleOffer('done')}
        />
      )}
      {newsOpen && (
        <NewsSheet
          items={newsItems(newsState)}
          unread={unread}
          onClose={() => setNewsOpen(false)}
          onOpen={(id) => {
            setNewsOpen(false)
            setNewsItem(id)
          }}
        />
      )}
      {newsItem === 'zones' && (
        <ZonesNotice
          oldZones={oldZones}
          onClose={() => {
            markNewsSeen('zones')
            setNewsItem(null)
          }}
          onTry={
            oldZones.length > 0
              ? () => {
                  markNewsSeen('zones')
                  setNewsItem(null)
                  setBackupRequested(false)
                  setTab('today')
                }
              : undefined
          }
        />
      )}
      {newsItem === 'duo' && (
        <DuoNote
          backupReady={settings.autoBackup?.provider === 'dropbox'}
          onClose={() => {
            markNewsSeen('duo')
            setNewsItem(null)
          }}
          onSetUp={() => {
            markNewsSeen('duo')
            setNewsItem(null)
            goToBackup()
          }}
        />
      )}
      {newsItem === 'simpler' && (
        <SimplerNote
          paceOn={gradual}
          onSimple={() => {
            markNewsSeen('simpler')
            setNewsItem(null)
            setTab('today')
            void updateSettings(simpleOnPatch(settings.enabledFactors))
          }}
          onGradual={() => {
            markNewsSeen('simpler')
            setNewsItem(null)
            void updateSettings({ toolsPace: 'gradual' })
          }}
          onClose={() => {
            markNewsSeen('simpler')
            setNewsItem(null)
          }}
        />
      )}
      {newsItem === 'thanks' && (
        <ThanksNote
          days={daysWithOuch(logged, today)}
          onClose={() => {
            markNewsSeen('thanks')
            setNewsItem(null)
          }}
        />
      )}
      {IS_DEMO && tourOpen && (
        <Suspense fallback={null}>
          <DemoTour
            setTab={setTab}
            onClose={() => {
              finishTour()
              setTourOpen(false)
            }}
          />
        </Suspense>
      )}
      <UpdatedPill />
    </>
  )
}

export default function App() {
  const settings = useSettings()
  const loaded = useSettingsLoaded()
  const lock = useLockState()
  // The lock is drawn before the settings are read: until they are, the screens
  // speak the language main.tsx loaded for them (the stored one, else the
  // lock's), not the default one, which would also fetch its dictionary.
  const language = loaded ? settings.language : (firstLoadedLanguage() ?? lock.language ?? settings.language)
  useAppliedLanguage(language)

  return (
    <I18nProvider language={language}>
      <AppLockGate>
        <AppShell />
      </AppLockGate>
    </I18nProvider>
  )
}
