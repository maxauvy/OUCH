import { useEffect, type ReactNode } from 'react'
import { IconChevronRight, IconHeart, IconMessageHeart, IconWind, IconX, type Icon } from '@tabler/icons-react'
import { RoundIcon } from '../ui/RoundIcon'
import { db, updateSettings } from '../../db'
import type { HardDaysCard as Card } from '../../lib/hardDays'
import { useLanguage, useTranslation } from '../../i18n'
import { useOpenRelief } from '../relief/reliefContext'
import { useSettings } from '../../hooks/useSettings'
import { hasPlan } from '../../lib/hardDaysPlan'
import { useRichLook } from '../../lib/look'
import { MARKER } from '../today/cardStyles'
import { FlareProof } from '../relief/GoodDayNote'

// What the person wrote down as helping reads in their own words ("Bain
// chaud"), so it goes in the middle of a sentence in lower case, unless it
// starts like an acronym ("TENS").
const lowerFirst = (s: string) => (s.length > 1 && s[1] === s[1]!.toLocaleUpperCase() && s[1] !== s[1]!.toLocaleLowerCase() ? s : s.charAt(0).toLocaleLowerCase() + s.slice(1))

/** A soft word at the top of the day's page, once, when a flare is under way.
 * The ideas are highlighted in the text rather than set as buttons: they
 * lead nowhere, they are only there to be remembered.
 *
 * `card` comes from `useHardDays`, which reads the settings in one go: with
 * the defaults standing in for them, "not seen yet" would be written back
 * over what is stored about this flare (a dismissal, for one). `light` says
 * the day's form is the lighter one, so the way back to the full form is
 * offered here, the one day this card is shown. `pain` is the day's pain,
 * set in a white box right under the soft word: on a small screen the
 * main thing to do comes up with the card that says it is enough. */
export function HardDaysCard({ date, card, light, pain }: { date: string; card: Card | null; light: boolean; pain?: ReactNode }) {
  const t = useTranslation().hardDays
  const tr = useTranslation().relief
  const openRelief = useOpenRelief()
  const tp = useTranslation().plan
  // The note written after an earlier flare is read inside « Mon plan »: the button says it is there.
  const tn = useTranslation().goodDayNote
  const settings = useSettings()
  const plan = settings.hardDaysPlan
  const note = settings.goodDayNote
  const language = useLanguage()
  // The weather look: no heart in a disc, a title in the titles' face, the two ways to feel better side by side.
  const rich = useRichLook()
  const start = card?.episode.start

  // Remember that it was shown, so it does not come back on the next days.
  useEffect(() => {
    if (!start) return
    void (async () => {
      const seen = (await db.settings.get(1))?.hardDaysSeen
      if (seen?.start !== start || seen.date !== date) await updateSettings({ hardDaysSeen: { start, date, dismissed: false } })
    })()
  }, [start, date])

  if (!card || !start) return null

  const [before, after] = t.helped.split('{{list}}')
  const ideas = new Intl.ListFormat(language, { style: 'long', type: 'disjunction' }).formatToParts(card.helped.map(lowerFirst))

  return (
    <section
      aria-label={t.label}
      className={`relative flex flex-col rounded-[var(--radius-card)] ${rich ? 'p-[18px]' : 'p-3.5'}`}
      style={{ background: 'var(--color-brand-soft)', boxShadow: rich ? undefined : 'var(--tint-edge, none)' }}
    >
      <div className="flex gap-3 pr-8">
        {!rich && (
          <span
            className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center"
            style={{ background: 'var(--color-surface)', color: 'var(--color-brand)' }}
            aria-hidden
          >
            <IconHeart size={20} stroke={1.8} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className={rich ? 'section-title text-heading font-bold leading-snug mb-1' : 'text-body font-semibold'}>{t.lead}</p>
          <p className="text-body">{t.body}</p>
        </div>
      </div>
      {/* A little wider than the text above it (the scale of eleven boxes needs the room at 200 % text). */}
      {pain && (
        <div data-tour="pain" className="mt-3 -mx-2 rounded-[18px] p-3" style={{ background: 'var(--color-surface)' }}>
          {pain}
        </div>
      )}
      {/* The demo visit's « jours plus durs » step points here, below the pain (its own step): the whole card, pain inside, is
          too tall to stay clear of the visit's panel on a phone. */}
      <div data-tour="hard-days" className={`min-w-0${rich ? '' : ' pl-12'}`}>
        {card.past.length > 1 && (
          <div className="mt-2.5">
            <FlareProof lengths={card.past} />
          </div>
        )}
        {card.helped.length > 0 && (
          <p className={rich ? 'text-body mt-2.5 leading-[1.7]' : 'text-heading font-medium mt-3 leading-[1.7]'}>
            {before}
            {ideas.map((part, i) =>
              part.type === 'element' ? (
                <mark key={i} className="font-bold px-0.5" style={{ color: 'inherit', background: MARKER }}>
                  {part.value}
                </mark>
              ) : (
                part.value
              )
            )}
            {after}
          </p>
        )}
        {openRelief &&
          (rich ? (
            <div className="flex gap-2 mt-3">
              {(hasPlan(plan) || note) && <ShortAction icon={IconMessageHeart} label={tp.shortTitle} hint={note ? tn.waitingShort : undefined} onClick={() => openRelief('plan')} />}
              <ShortAction icon={IconWind} label={tr.cardButtonShort} onClick={() => openRelief('breath')} />
            </div>
          ) : (
            <div className="flex flex-col gap-2 mt-3">
              {(hasPlan(plan) || note) && <Action icon={IconMessageHeart} label={tp.open} hint={note ? tn.waitingShort : undefined} onClick={() => openRelief('plan')} />}
              <Action icon={IconWind} label={tr.cardButton} onClick={() => openRelief('breath')} />
            </div>
          ))}
        {light && (
          <button
            type="button"
            onClick={() => void updateSettings({ fullFormDay: date })}
            className={`mt-1 min-h-11 text-control font-semibold text-left ${rich ? '' : 'underline underline-offset-2'}`}
            style={{ color: 'var(--color-brand)' }}
          >
            {t.fullForm}
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label={t.close}
        onClick={() => void updateSettings({ hardDaysSeen: { start, date, dismissed: true } })}
        className="absolute top-0.5 right-0.5 w-10 h-10 rounded-full flex items-center justify-center"
        style={{ color: 'var(--color-ink-muted)' }}
      >
        <IconX size={16} aria-hidden />
      </button>
    </section>
  )
}

/** A way to feel better, one tap away: a white row with a round icon, like the rows of the Consultation tab. */
function Action({ icon, label, hint, onClick }: { icon: Icon; label: string; hint?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 w-full min-h-12 py-1.5 pl-2 pr-3 rounded-[var(--radius-control)] text-left text-control font-semibold" style={{ background: 'var(--color-surface)' }}>
      <RoundIcon icon={icon} />
      <span className="flex-1 min-w-0">
        {label}
        {hint && (
          <span className="block text-caption font-normal" style={{ color: 'var(--color-ink-muted)' }}>
            {hint}
          </span>
        )}
      </span>
      <IconChevronRight size={20} aria-hidden style={{ color: 'var(--color-ink-muted)' }} />
    </button>
  )
}

/** The weather look's way to feel better: a white button, its icon and two words, sharing the row with the other one. */
function ShortAction({ icon: I, label, hint, onClick }: { icon: Icon; label: string; hint?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex-1 min-w-0 flex items-center justify-center gap-2 min-h-11 px-3 rounded-[14px] text-control font-semibold" style={{ background: 'var(--color-surface)' }}>
      <I size={18} stroke={1.8} aria-hidden style={{ color: 'var(--color-brand)' }} />
      {hint ? (
        <span className="flex flex-col items-start leading-tight">
          {label}
          <span className="text-caption font-normal" style={{ color: 'var(--color-ink-muted)' }}>
            {hint}
          </span>
        </span>
      ) : (
        label
      )}
    </button>
  )
}

