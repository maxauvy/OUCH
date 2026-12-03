// What makes Duo the relative's own: the name they use for the person (« Maman » rather than « Camille »), and a daily reminder
// in their calendar. Mockups 2026-12-01: the name asked once on the first visit, then in the menu; the reminder offered once
// under the image from the third visit, then in the menu.

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { cleanAlias, shownName, type DuoTarget } from '../lib/duoLink'
import { useLeave } from './leave'
import { ANDROID, clockOf, makeReminder, PRESETS } from './reminder'
import { loadReminder, type DuoReminder } from './store'
import { strings as t } from './strings'

/** The name field with a few names to tap; shared by the first-visit card and the menu's sheet. */
function NameField({ value, onChange, inputRef }: { value: string; onChange: (v: string) => void; inputRef?: React.Ref<HTMLInputElement> }) {
  const id = useId()
  return (
    <>
      <label className="small field-label" htmlFor={id}>
        {t.nameLabel}
      </label>
      <input id={id} ref={inputRef} className="input" type="text" autoComplete="off" autoCapitalize="words" maxLength={40} value={value} onChange={(e) => onChange(e.currentTarget.value)} />
      <div className="chips" role="group" aria-label={t.nameLabel}>
        {t.nameSuggestions.map((n) => (
          <button key={n} type="button" className="chip" aria-pressed={value.trim() === n} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
      </div>
    </>
  )
}

/** On the first visit, under the title: asked once. « C'est bon » with the name unchanged keeps the person's own. */
export function NameCard({ target, onName }: { target: DuoTarget; onName: (alias: string | undefined) => void }) {
  const [value, setValue] = useState(shownName(target) ?? '')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onName(cleanAlias(value, target.name))
  }
  return (
    <form className="card stack name-card" onSubmit={submit} aria-labelledby="duo-name-ask">
      <h2 id="duo-name-ask" className="card-title">
        {t.nameAskTitle}
      </h2>
      <p className="small">{t.nameAskText(target.name)}</p>
      <NameField value={value} onChange={setValue} />
      <button type="submit" className="btn soft">
        {t.nameOk}
      </button>
    </form>
  )
}

/** A sheet over the page, as « Ne plus suivre »: Escape, a tap beside it or the last button closes it; focus goes back to the menu. */
function Sheet({ labelledBy, onClose, children }: { labelledBy: string; onClose: () => void; children: (leave: () => void) => ReactNode }) {
  const [leaving, leave] = useLeave(onClose)
  const leaveRef = useRef(leave)
  useEffect(() => {
    leaveRef.current = leave
  })
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leaveRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      ;(before?.isConnected ? before : document.getElementById('duo-menu-button'))?.focus()
    }
  }, [])
  return (
    <div className={leaving ? 'confirm-layer is-leaving' : 'confirm-layer'}>
      <button type="button" className="confirm-backdrop" aria-label={t.close} tabIndex={-1} onClick={leave} />
      <section className="confirm" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children(leave)}
      </section>
    </div>
  )
}

/** From the menu: change the name, or go back to the person's own. */
export function NameSheet({ target, onName, onClose }: { target: DuoTarget; onName: (alias: string | undefined) => void; onClose: () => void }) {
  const [value, setValue] = useState(shownName(target) ?? '')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const alias = cleanAlias(value, target.name)
  return (
    <Sheet labelledBy="duo-name-title" onClose={onClose}>
      {(leave) => (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            onName(alias)
            leave()
          }}
        >
          <h2 id="duo-name-title" className="card-title">
            {t.nameAskTitle}
          </h2>
          <p className="small">{t.nameSheetText(target.name)}</p>
          <NameField value={value} onChange={setValue} inputRef={input} />
          <button type="submit" className="btn" disabled={!value.trim() && !target.name}>
            {alias ? t.nameKeep(alias) : t.nameOk}
          </button>
          {target.alias && target.name && (
            <button
              type="button"
              className="link-btn center"
              onClick={() => {
                onName(undefined)
                leave()
              }}
            >
              {t.nameBack(target.name)}
            </button>
          )}
        </form>
      )}
    </Sheet>
  )
}

/** The hour, as a few buttons and « Autre heure » for the clock's own picker. */
function TimeChoice({ value, onChange }: { value: string; onChange: (time: string) => void }) {
  const [other, setOther] = useState(!PRESETS.includes(value))
  return (
    <>
      <div className="chips" role="group" aria-label={t.reminderTimes}>
        {PRESETS.map((time) => (
          <button
            key={time}
            type="button"
            className="chip"
            aria-pressed={!other && value === time}
            onClick={() => {
              setOther(false)
              onChange(time)
            }}
          >
            {clockOf(time)}
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={other} onClick={() => setOther(true)}>
          {t.reminderOther}
        </button>
      </div>
      {other && <input className="input time-input" type="time" aria-label={t.reminderTimes} value={value} onChange={(e) => e.currentTarget.value && onChange(e.currentTarget.value)} />}
    </>
  )
}

/** Choosing the hour and adding the event; then, what to check in the calendar. */
function ReminderChoice({ title, onMade, after, before }: { title: string; onMade: (r: DuoReminder) => void; after: ReactNode; before?: ReactNode }) {
  const [time, setTime] = useState(() => loadReminder()?.time ?? '19:00')
  const [made, setMade] = useState(false)
  if (made) {
    return (
      <>
        <p className="small" role="status">
          {ANDROID ? t.reminderCheckGoogle : t.reminderCheck}
        </p>
        {after}
      </>
    )
  }
  return (
    <>
      <TimeChoice value={time} onChange={setTime} />
      <div className="event-preview" aria-hidden="true">
        <span className="event-day">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" />
            <path d="M10 20.5a2 2 0 0 0 4 0" />
          </svg>
        </span>
        <span>
          <b>{title}</b>
          <small>{t.reminderEvery(clockOf(time))}</small>
        </span>
      </div>
      <button
        type="button"
        className="btn"
        onClick={() => {
          onMade(makeReminder(time, title))
          setMade(true)
        }}
      >
        {ANDROID ? t.reminderAddGoogle : t.reminderAdd}
      </button>
      {before}
    </>
  )
}

/** Under the image, from the third visit, once. */
export function ReminderCard({ title, onMade, onClose }: { title: string; onMade: (r: DuoReminder) => void; onClose: () => void }) {
  return (
    <section className="card stack reminder-card" aria-labelledby="duo-reminder-offer">
      <h2 id="duo-reminder-offer" className="card-title">
        {t.reminderOfferTitle}
      </h2>
      <p className="small">{t.reminderOfferText}</p>
      <ReminderChoice
        title={title}
        onMade={onMade}
        after={
          <button type="button" className="btn soft" onClick={onClose}>
            {t.reminderDone}
          </button>
        }
        before={
          <button type="button" className="link-btn center" onClick={onClose}>
            {t.reminderNoThanks}
          </button>
        }
      />
    </section>
  )
}

/** From the menu: make the reminder, or make it again at another hour (the new event replaces the old one in most calendars). */
export function ReminderSheet({ title, onMade, onClose }: { title: string; onMade: (r: DuoReminder) => void; onClose: () => void }) {
  return (
    <Sheet labelledBy="duo-reminder-title" onClose={onClose}>
      {(leave) => (
        <div className="stack">
          <h2 id="duo-reminder-title" className="card-title">
            {t.reminderTitle}
          </h2>
          <p className="small">{t.reminderText}</p>
          <ReminderChoice
            title={title}
            onMade={onMade}
            after={
              <button type="button" className="btn soft" onClick={leave}>
                {t.reminderDone}
              </button>
            }
          />
        </div>
      )}
    </Sheet>
  )
}
