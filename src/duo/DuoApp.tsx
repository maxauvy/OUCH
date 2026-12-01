import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { useLeave } from './leave'
import { duoUrl, findDuoAddress, readDuoHash, readDuoInput, shownName, type DuoTarget } from '../lib/duoLink'
import { fetchImage, keptImage, type ImageResult } from './image'
import { describeImage, sentWhen } from './weatherWords'
import { WeatherSky } from './WeatherSky'
import type { WeatherImageMeta } from '../lib/weatherImageMeta'
import { useDuoInstall, promptInstall } from './install'
import type { InstallKind as DuoInstallKind } from '../lib/installKind'
import { PULL_THRESHOLD, usePull } from './pull'
import { TabBar, type DuoTab } from './TabBar'
import { There } from './There'
import { Brand } from './Brand'
import { Scanner } from './Scanner'
import { Tour, Understand } from './Understand'
import { EXAMPLE_IMAGE } from './example'
import { Carnet } from './Carnet'
import { countVisit, forgetTarget, initialTarget, installLater, keepAlias, loadReminder, loadTargets, nameAsked, reminderOffered, saveTarget, setCurrent, setInstallLater, setNameAsked, setReminderOffered } from './store'
import { NameCard, NameSheet, ReminderCard, ReminderSheet } from './Personal'
import { clockOf } from './reminder'
import { chooseLanguage, intlLocale, strings as t } from './strings'

type Screen = 'welcome' | 'scan' | 'paste' | 'view' | 'list'

const time = (at: number) => new Date(at).toLocaleTimeString(intlLocale, { hour: '2-digit', minute: '2-digit' })
const day = (at: number) => new Date(at).toLocaleDateString(intlLocale, { weekday: 'long', day: 'numeric', month: 'long' })

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function DuoApp() {
  const [target, setTarget] = useState<DuoTarget | null>(() => initialTarget(location.hash, isStandalone()))
  // Everyone followed (the « Carnet »): from two, Duo opens on the list of them.
  const [targets, setTargets] = useState(loadTargets)
  // Arrived from a code or a link, in the browser: the first visit, with the install hint.
  const [arrived, setArrived] = useState(() => !!target && !isStandalone() && location.hash.length > 1)
  const [screen, setScreen] = useState<Screen>(() => (!target ? 'welcome' : targets.length >= 2 && !arrived ? 'list' : 'view'))
  // Someone just added from Duo's scanner: their name is asked, as on a first visit.
  const [added, setAdded] = useState<string | null>(null)
  // Where « Annuler » goes back to from the scanner.
  const home: Screen = !target ? 'welcome' : targets.length >= 2 ? 'list' : 'view'
  // Looking again at everyone on the list.
  const [round, setRound] = useState(0)

  /** Shows someone's weather. The address keeps their link after #: on iPhone, the app added to the home screen from here opens
   * this very address, and finds the link in it. */
  const showTarget = useCallback((next: DuoTarget) => {
    history.replaceState(null, '', `${location.pathname}${location.search}${duoUrl('', next)}`)
    setTarget(next)
    setScreen('view')
  }, [])

  const follow = useCallback(
    (scanned: DuoTarget) => {
      // The same weather scanned again: the name the relative chose stays.
      const next = keepAlias(scanned, loadTargets().find((t) => t.link === scanned.link)) ?? scanned
      setTargets(saveTarget(next))
      setArrived(!isStandalone())
      setAdded(next.link)
      showTarget(next)
    },
    [showTarget],
  )

  const open = useCallback(
    (link: string) => {
      const next = loadTargets().find((t) => t.link === link)
      if (!next) return
      setCurrent(link)
      setArrived(false)
      showTarget(next)
      window.scrollTo(0, 0)
    },
    [showTarget],
  )

  // The name the relative uses for the person: kept with the target, and in the address, for the app on the home screen.
  const rename = useCallback((alias: string | undefined) => {
    setTarget((current) => {
      if (!current) return current
      const next: DuoTarget = { ...current }
      if (alias) next.alias = alias
      else delete next.alias
      setTargets(saveTarget(next))
      history.replaceState(null, '', `${location.pathname}${location.search}${duoUrl('', next)}`)
      return next
    })
  }, [])

  // "Stop following this weather", for the person shown: back to the others, or to the first screen when there is nobody left.
  const forget = useCallback(
    (link: string) => {
      void forgetTarget(link).then((left) => {
        setTargets(left)
        setArrived(false)
        const next = left[0]
        if (!next) {
          history.replaceState(null, '', `${location.pathname}${location.search}`)
          setTarget(null)
          setScreen('welcome')
          return
        }
        showTarget(next)
        if (left.length >= 2) setScreen('list')
      })
    },
    [showTarget],
  )

  // A new link opened while Duo is already open in the browser: only the part after # changes, the page does not reload.
  useEffect(() => {
    const onHash = () => {
      const next = readDuoHash(location.hash)
      if (next) follow(next)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [follow])

  if (screen === 'scan') return <Shell><Scanner onFound={follow} onCancel={() => setScreen(home)} onPaste={() => setScreen('paste')} /></Shell>
  if (screen === 'paste') return <Shell><Paste onDone={follow} onCancel={() => setScreen(home)} /></Shell>
  if (screen === 'list' && target && targets.length >= 2) {
    return (
      <Shell>
        <CarnetScreen targets={targets} round={round} onRefresh={() => setRound((n) => n + 1)} onOpen={open} onAdd={() => setScreen('scan')} />
      </Shell>
    )
  }
  if (screen === 'welcome' || !target) {
    return (
      <Shell>
        <div className="stack grow">
          <div className="top-row">
            <Brand />
          </div>
          <h1 className="title">{t.showcaseTitle}</h1>
          <p className="text muted-text">{t.showcaseText}</p>
          <Showcase />
          <ol className="how">
            {t.howSteps.map((step, i) => (
              <li key={step}>
                <span aria-hidden="true">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className="stack push-end">
            <button type="button" className="btn" onClick={() => setScreen('scan')}>
              {t.scan}
            </button>
            <button type="button" className="link-btn center" onClick={() => setScreen('paste')}>
              {t.paste}
            </button>
            <p className="small center-text">{t.privacy}</p>
            <div className="center-row">
              <LanguageChoice />
            </div>
          </div>
        </div>
      </Shell>
    )
  }
  return (
    <Shell>
      <Today
        key={target.link}
        target={target}
        arrived={arrived}
        added={added === target.link}
        several={targets.length >= 2}
        onList={() => {
          setScreen('list')
          window.scrollTo(0, 0)
        }}
        onScan={() => setScreen('scan')}
        onForget={() => forget(target.link)}
        onRename={rename}
      />
    </Shell>
  )
}

/** Before any code: the example image, half shown, and the tour that explains it, so a relative sees what Duo brings before scanning. */
function Showcase() {
  const [tour, setTour] = useState<number | null>(null)
  const [opener, setOpener] = useState<HTMLButtonElement | null>(null)
  return (
    <div className="showcase">
      <img src={EXAMPLE_IMAGE[t.lang === 'en' ? 'en' : 'fr']} alt={t.exampleAlt} />
      <span className="showcase-tag" aria-hidden="true">
        {t.exampleTag}
      </span>
      <span className="showcase-fade" aria-hidden="true" />
      <button
        type="button"
        className="showcase-go"
        onClick={(e) => {
          setOpener(e.currentTarget)
          setTour(0)
        }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01" />
        </svg>
        {t.understandThis}
      </button>
      {tour !== null && (
        <Tour
          step={tour}
          onStep={setTour}
          onClose={() => {
            setTour(null)
            opener?.focus()
          }}
        />
      )}
    </div>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="sky" aria-hidden="true" />
      <main className="page">{children}</main>
    </>
  )
}

/**
 * The day's weather. The image kept from last time shows at once; while Duo looks for a newer one, a dawn line crosses the top of
 * the image, and a newer one fades in over it. Under the title, when it was looked at. Pulling the page down looks again (and the
 * menu's « Actualiser », for a keyboard or a screen reader). OUCH's tab bar leads to « Comprendre » and « Être là ».
 */
/** From two people on: all of them, a card each (Carnet.tsx), with the same menu as their weather, minus what is about one person. */
function CarnetScreen({ targets, round, onRefresh, onOpen, onAdd }: { targets: DuoTarget[]; round: number; onRefresh: () => void; onOpen: (link: string) => void; onAdd: () => void }) {
  const [reminder, setReminder] = useState(loadReminder)
  const [sheet, setSheet] = useState(false)
  return (
    <>
      <div className="stack grow">
        <div className="top-row">
          <Brand />
          <Menu
            items={[
              [t.refresh, onRefresh],
              [t.reminderMenu(reminder ? clockOf(reminder.time) : undefined), () => setSheet(true)],
              [t.addSomeone, onAdd],
            ]}
          />
        </div>
        <Carnet targets={targets} round={round} onOpen={onOpen} onAdd={onAdd} />
      </div>
      {sheet && <ReminderSheet title={t.reminderAllTitle} onMade={setReminder} onClose={() => setSheet(false)} />}
    </>
  )
}

function Today({
  target,
  arrived,
  added,
  several,
  onList,
  onScan,
  onForget,
  onRename,
}: {
  target: DuoTarget
  arrived: boolean
  /** Just added from Duo's scanner. */
  added: boolean
  /** Duo follows two people or more: a way back to all of them. */
  several: boolean
  onList: () => void
  onScan: () => void
  onForget: () => void
  onRename: (alias: string | undefined) => void
}) {
  const [asking, setAsking] = useState(false)
  const name = shownName(target)
  // The name, asked once when someone is first followed; the reminder, offered once from the third visit, for everyone followed.
  const [askName, setAskName] = useState(() => (arrived || added) && !nameAsked(target.link))
  const reminderTitle = several ? t.reminderAllTitle : t.weatherOf(name)
  const [visits] = useState(countVisit)
  const [reminder, setReminder] = useState(loadReminder)
  const [offerReminder, setOfferReminder] = useState(() => !arrived && visits >= 3 && !reminderOffered() && !loadReminder())
  const [sheet, setSheet] = useState<'name' | 'reminder' | null>(null)
  const [result, setResult] = useState<ImageResult | null>(null)
  const [lookedAt, setLookedAt] = useState(0)
  // The clock the words go by (« ce matin », « hier soir »): read each time an image is shown.
  const [now, setNow] = useState(0)
  const [looking, setLooking] = useState(true)
  // A newly sent image comes in over the one shown, which leaves once covered (`leaving`); the first one rises in (`entrance`).
  const shown = useRef<ImageResult | null>(null)
  const [leaving, setLeaving] = useState<string | null>(null)
  const [entrance, setEntrance] = useState<'arrive' | 'fade'>('arrive')

  const show = useCallback((next: ImageResult) => {
    const previous = shown.current
    shown.current = next
    const before = sigOf(previous)
    const after = sigOf(next)
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (before && after && before !== after && !calm) {
      setEntrance('fade')
      setLeaving((old) => {
        if (old) URL.revokeObjectURL(old)
        return objectUrls(previous)[0] ?? null
      })
    } else {
      if (!before && after) setEntrance('arrive')
      for (const url of objectUrls(previous)) URL.revokeObjectURL(url)
    }
    setResult(next)
    setNow(Date.now())
    if (next.kind !== 'kept') setLookedAt(Date.now())
  }, [])
  const settled = () =>
    setLeaving((old) => {
      if (old) URL.revokeObjectURL(old)
      return null
    })

  const look = useCallback(() => fetchImage(target.link, target.key).catch((): ImageResult => ({ kind: 'nothing' })), [target.link, target.key])

  /** Looks again; done once the answer is on screen (the pulled page waits for it). */
  const refresh = useCallback(() => {
    setLooking(true)
    return look().then((next) => {
      show(next)
      setLooking(false)
    })
  }, [look, show])

  useEffect(() => {
    // The image kept from last time, at once, unless the newest one was quicker.
    void keptImage(target.link, target.key).then((kept) => {
      if (!kept) return
      if (shown.current) URL.revokeObjectURL(kept.url)
      else show(kept)
    })
    void look().then((next) => {
      show(next)
      setLooking(false)
    })
    // Back to the app after a while (it stays open in the background): look again.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [target.link, target.key, look, show, refresh])

  let image: { url: string; sig: string; meta: WeatherImageMeta | null } | null = null
  let note: ReactNode = ''
  if (result?.kind === 'fresh') {
    image = result
    note = t.lookedAtDay(time(lookedAt), day(lookedAt))
  } else if (result?.kind === 'kept') {
    image = result
    note = t.lookedAtDay(time(result.at), day(result.at))
  } else if (result?.kind === 'offline') {
    image = result
    note = t.offline(day(result.at))
  }
  // From OUCH 0.21 on, the image says when it was sent: that, rather than when it was looked at (offline, the line says so).
  const meta = image?.meta ?? null
  if (meta && result?.kind !== 'offline') {
    const sent = sentWhen(t.lang === 'fr' ? 'fr' : 'en', meta.madeAt, now)
    note = (
      <>
        {sent.lead} <strong>{sent.when}</strong>
      </>
    )
  }
  const gone = result?.kind === 'gone' || result?.kind === 'wrongKey'

  const [tab, setTab] = useState<DuoTab>('weather')
  // Once a tab has been chosen, the page shown comes in softly, from its top; not when the app opens.
  const [switched, setSwitched] = useState(false)
  const choose = (next: DuoTab) => {
    if (next === tab) return
    setSwitched(true)
    setTab(next)
    window.scrollTo(0, 0)
  }

  // The first visit, in the browser: the install hint takes the bottom of the screen, the tab bar comes once it is put aside.
  const installKind = useDuoInstall()
  const [installHidden, setInstallHidden] = useState(installLater)
  const installUp = arrived && !installHidden && installKind !== 'installed' && installKind !== 'other'
  const barUp = !gone && !installUp

  const pull = usePull(refresh, !gone && tab === 'weather' && !asking && !sheet)

  return (
    <>
      {meta && tab === 'weather' && !gone && <WeatherSky level={meta.level} />}
      {pull.distance > 0 && (
        <div
          className={pull.holding ? 'pull is-holding' : 'pull'}
          aria-hidden="true"
          style={{ '--pulled': Math.min(1, pull.distance / PULL_THRESHOLD), transform: `translateY(${pull.distance}px)` } as CSSProperties}
        >
          <span className="pull-ring" />
          <span className="pull-text">{pull.holding ? t.looking : pull.distance >= PULL_THRESHOLD ? t.pullRelease : t.pullHint}</span>
        </div>
      )}
      <div className="stack grow pull-moved" style={pull.distance ? { transform: `translateY(${pull.distance}px)` } : undefined}>
        <div className="top-row">
          <Brand />
          {!gone && (
            <Menu
              items={[
                [t.refresh, () => void refresh()],
                [t.nameMenu, () => setSheet('name')],
                [t.reminderMenu(reminder ? clockOf(reminder.time) : undefined), () => setSheet('reminder')],
                [t.addSomeone, onScan],
                [t.forget, () => setAsking(true)],
              ]}
            />
          )}
        </div>

        {tab === 'understand' && !gone ? (
          <div className={switched ? 'panel-in' : undefined}>
            <Understand name={name} />
          </div>
        ) : tab === 'there' && !gone ? (
          <div className={switched ? 'panel-in' : undefined}>
            <There name={name} />
          </div>
        ) : (
          <div className={switched ? 'stack grow panel-in' : 'stack grow'}>
            <div>
              {several && (
                <button type="button" className="back-link" onClick={onList}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="m15 6-6 6 6 6" />
                  </svg>
                  {t.carnetTitle}
                </button>
              )}
              <h1 className="title">{arrived ? t.firstTitle(name) : t.weatherOf(name)}</h1>
              {!gone && (
                <p className="when" role="status">
                  {note}
                </p>
              )}
            </div>

            {askName && !gone && (
              <NameCard
                target={target}
                onName={(alias) => {
                  setNameAsked(target.link)
                  setAskName(false)
                  if (alias !== target.alias) onRename(alias)
                }}
              />
            )}

            {gone ? (
              <div className="card stack">
                <h2 className="card-title">{result.kind === 'wrongKey' ? t.newCodeTitle : t.goneTitle}</h2>
                <p className="text">{result.kind === 'wrongKey' ? t.newCodeText(name) : t.goneText(name)}</p>
                {result.kind === 'gone' && (
                  <button type="button" className="btn soft" onClick={() => void refresh()}>
                    {t.tryAgain}
                  </button>
                )}
                <button type="button" className="btn soft" onClick={onScan}>
                  {t.scanNew}
                </button>
                <button type="button" className="link-btn center" onClick={() => setAsking(true)}>
                  {t.forget}
                </button>
              </div>
            ) : image ? (
              <div className={looking ? 'weather-frame is-looking' : 'weather-frame'}>
                {leaving && <img className="weather-image" src={leaving} alt="" aria-hidden="true" />}
                {/* One element per sent image: looking again at the same one changes nothing on screen. */}
                <img
                  key={image.sig}
                  className={`weather-image ${entrance === 'fade' ? 'image-fade-in' : 'image-arrive'}`}
                  src={image.url}
                  alt={meta ? describeImage(t.lang === 'fr' ? 'fr' : 'en', meta, now, name) : t.imageAlt(name)}
                  onAnimationEnd={leaving ? settled : undefined}
                />
                <span className="dawn-line" aria-hidden="true" />
              </div>
            ) : (
              <div className="weather-image placeholder" role="status">
                {result?.kind === 'nothing' ? t.offlineNothing : t.loading}
              </div>
            )}

            {offerReminder && image && !gone && (
              <ReminderCard
                title={reminderTitle}
                onMade={setReminder}
                onClose={() => {
                  setReminderOffered()
                  setOfferReminder(false)
                }}
              />
            )}

            {gone && (
              <div className="footer">
                <LanguageChoice />
              </div>
            )}
          </div>
        )}
      </div>

      {barUp && (
        <>
          <div className="tabbar-room" aria-hidden="true" />
          <TabBar tab={tab} onTab={choose} />
        </>
      )}
      {installUp && (
        <InstallSheet
          kind={installKind}
          onLater={() => {
            setInstallLater()
            setInstallHidden(true)
          }}
        />
      )}
      {asking && <ForgetConfirm name={name} onForget={onForget} onCancel={() => setAsking(false)} />}
      {sheet === 'name' && <NameSheet target={target} onName={onRename} onClose={() => setSheet(null)} />}
      {sheet === 'reminder' && <ReminderSheet title={reminderTitle} onMade={setReminder} onClose={() => setSheet(null)} />}
    </>
  )
}

/** The round button at the top: what is rarely needed (looking again without pulling, the name, the reminder, someone else, the
 * language), out of the way. */
function Menu({ items }: { items: [string, () => void][] }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
  const item = (label: string, act: () => void) => (
    <button
      key={label}
      type="button"
      className="link-btn"
      onClick={() => {
        setOpen(false)
        act()
      }}
    >
      {label}
    </button>
  )
  return (
    <div className="menu">
      <button type="button" className="round" id="duo-menu-button" aria-label={t.more} aria-expanded={open} aria-controls="duo-menu" onClick={() => setOpen((v) => !v)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>
      {open && (
        <>
          <button type="button" className="menu-backdrop" aria-label={t.close} onClick={() => setOpen(false)} />
          <div className="menu-panel" id="duo-menu">
            {items.map(([label, act]) => item(label, act))}
            <LanguageChoice />
          </div>
        </>
      )}
    </div>
  )
}

/** Asks before forgetting, since the code is needed to come back. Calm: no alert colour, and "Cancel" has the focus. */
function ForgetConfirm({ name, onForget, onCancel }: { name?: string; onForget: () => void; onCancel: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null)
  // « Annuler », Escape or a tap beside it: the sheet goes back down first.
  const [leaving, leave] = useLeave(onCancel)
  const leaveRef = useRef(leave)
  useEffect(() => {
    leaveRef.current = leave
  })
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    cancel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leaveRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      // The menu item that opened it is gone with the menu: back to the round button.
      ;(before?.isConnected ? before : document.getElementById('duo-menu-button'))?.focus()
    }
  }, [])
  return (
    <div className={leaving ? 'confirm-layer is-leaving' : 'confirm-layer'}>
      <button type="button" className="confirm-backdrop" aria-label={t.cancel} tabIndex={-1} onClick={leave} />
      <section className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="duo-forget-title" aria-describedby="duo-forget-text">
        <h2 id="duo-forget-title" className="card-title">
          {t.forgetTitle(name)}
        </h2>
        <p id="duo-forget-text" className="text">
          {t.forgetText(name)}
        </p>
        <button type="button" className="btn" onClick={onForget}>
          {t.forgetOk}
        </button>
        <button type="button" className="link-btn center" ref={cancel} onClick={leave}>
          {t.cancel}
        </button>
      </section>
    </div>
  )
}

function sigOf(result: ImageResult | null): string | undefined {
  return result?.kind === 'fresh' || result?.kind === 'kept' || result?.kind === 'offline' ? result.sig : undefined
}

function objectUrls(result: ImageResult | null): string[] {
  if (!result) return []
  return result.kind === 'fresh' || result.kind === 'kept' || result.kind === 'offline' ? [result.url] : []
}

/** How to keep Duo on the home screen, on the first visit only, until put aside (Today decides when it shows). */
function InstallSheet({ kind, onLater }: { kind: DuoInstallKind; onLater: () => void }) {
  // « Plus tard »: the sheet goes back down before it goes.
  const [leaving, leave] = useLeave(onLater)
  return (
    <section className={leaving ? 'sheet is-leaving' : 'sheet'} aria-label={t.installTitle}>
      <h2 className="card-title">{t.installTitle}</h2>
      {kind === 'ios-safari' && (
        <ol className="steps">
          <li>
            <span aria-hidden="true">1</span>
            {t.iosStep1}
          </li>
          <li>
            <span aria-hidden="true">2</span>
            {t.iosStep2}
          </li>
        </ol>
      )}
      {kind === 'ios-other' && <p className="text">{t.iosOther}</p>}
      {kind === 'prompt' && (
        <button type="button" className="btn" onClick={() => void promptInstall()}>
          {t.install}
        </button>
      )}
      <button type="button" className="link-btn" onClick={leave}>
        {t.later}
      </button>
    </section>
  )
}

function Paste({ onDone, onCancel }: { onDone: (target: DuoTarget) => void; onCancel: () => void }) {
  const [value, setValue] = useState('')
  const [wrong, setWrong] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const target = readDuoInput(value)
    if (target) onDone(target)
    else setWrong(true)
  }
  return (
    // No browser check of the field: a whole message, with the link in it, is welcome (the link is taken out of it).
    <form className="stack grow" onSubmit={submit} noValidate>
      <Brand />
      <h1 className="title">{t.pasteLabel}</h1>
      <input
        id="duo-link"
        className="input"
        type="text"
        inputMode="url"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder={t.pastePlaceholder}
        aria-label={t.pasteLabel}
        aria-describedby={wrong ? 'duo-link-wrong' : undefined}
        value={value}
        onChange={(e) => {
          // Pasted with the words around it (a phone's « Copy » of OUCH's message): only the link stays in the field.
          setValue(findDuoAddress(e.target.value) ?? e.target.value)
          setWrong(false)
        }}
      />
      {wrong && (
        <p id="duo-link-wrong" className="text" role="status">
          {t.pasteWrong}
        </p>
      )}
      <div className="stack">
        <button type="submit" className="btn" disabled={!value.trim()}>
          {t.pasteOk}
        </button>
        <button type="button" className="link-btn center" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </form>
  )
}

/** Français · English: the phone's language at first, then the one chosen here. */
function LanguageChoice() {
  return (
    <div className="lang" role="group" aria-label={t.language}>
      {(['fr', 'en'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          className="link-btn quiet"
          aria-pressed={t.lang === lang}
          onClick={() => {
            if (t.lang !== lang) chooseLanguage(lang)
          }}
        >
          {lang === 'fr' ? 'Français' : 'English'}
        </button>
      ))}
    </div>
  )
}
