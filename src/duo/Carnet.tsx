// The « Carnet »: when Duo follows two people or more, it opens on them all, a card each with their last image, their day in a
// word and when it was sent; a tap opens their weather. With one person, Duo goes straight to their weather, as before. Mockups
// 2026-12-01, variant C.

import { useEffect, useState } from 'react'
import { shownName, type DuoTarget } from '../lib/duoLink'
import { fetchImage, keptImage, type ImageResult } from './image'
import { levelWord, sentWhen } from './weatherWords'
import { strings as t } from './strings'

const lang = () => (t.lang === 'fr' ? 'fr' : 'en')

/** One person's card: the image kept on the phone at once, then a newer one if Dropbox has it. */
function PersonCard({ target, round, onOpen }: { target: DuoTarget; round: number; onOpen: () => void }) {
  const [result, setResult] = useState<ImageResult | null>(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    let alive = true
    let shown: string | null = null
    const show = (next: ImageResult) => {
      if (!alive) {
        if ('url' in next) URL.revokeObjectURL(next.url)
        return
      }
      if (shown) URL.revokeObjectURL(shown)
      shown = 'url' in next ? next.url : null
      setResult(next)
      setNow(Date.now())
    }
    let fresh = false
    void keptImage(target.link, target.key).then((kept) => {
      if (kept && !fresh) show(kept)
      else if (kept) URL.revokeObjectURL(kept.url)
    })
    void fetchImage(target.link, target.key)
      .catch((): ImageResult => ({ kind: 'nothing' }))
      .then((next) => {
        fresh = true
        // Offline with nothing new: the kept one stays.
        if (next.kind === 'nothing') return
        show(next)
      })
    return () => {
      alive = false
      if (shown) URL.revokeObjectURL(shown)
    }
  }, [target.link, target.key, round])

  const name = shownName(target)
  const image = result && 'url' in result ? result : null
  const meta = image?.meta ?? null
  let line = t.loading
  if (result?.kind === 'gone' || result?.kind === 'wrongKey') line = result.kind === 'gone' ? t.goneTitle : t.newCodeTitle
  else if (meta) {
    const sent = sentWhen(lang(), meta.madeAt, now)
    line = `${sent.lead} ${sent.when}`
  } else if (image) line = t.lookedAtDay(new Date(image.at).toLocaleTimeString(t.lang === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }), new Date(image.at).toLocaleDateString(t.lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long' }))
  else if (result?.kind === 'nothing') line = t.offlineNothing

  return (
    <li>
      <button type="button" className={`person-card${meta ? ` l${meta.level}` : ''}`} onClick={onOpen}>
        <span className="person-thumb" aria-hidden="true">
          {image && <img src={image.url} alt="" />}
        </span>
        <span className="person-text">
          <span className="person-name">{name ?? t.who()}</span>
          {meta && <span className="person-level">{levelWord(lang(), meta.level)}</span>}
          <span className="person-when">{line}</span>
        </span>
        <svg className="person-go" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
    </li>
  )
}

export function Carnet({ targets, round, onOpen, onAdd }: { targets: DuoTarget[]; round: number; onOpen: (link: string) => void; onAdd: () => void }) {
  return (
    <div className="stack grow carnet">
      <div>
        <h1 className="title">{t.carnetTitle}</h1>
        <p className="when">{t.carnetCount(targets.length)}</p>
      </div>
      <ul className="people-list">
        {targets.map((target) => (
          <PersonCard key={target.link} target={target} round={round} onOpen={() => onOpen(target.link)} />
        ))}
      </ul>
      <button type="button" className="add-person" onClick={onAdd}>
        + {t.addSomeone}
      </button>
      <p className="small center-text">{t.carnetAddHint}</p>
    </div>
  )
}
