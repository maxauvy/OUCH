import { BookIcon, Fold } from './Understand'
import { strings as t } from './strings'

/** Words with the highlighter in the middle: [before, highlighted, after]. */
function Marked({ parts }: { parts: [string, string, string] }) {
  return (
    <>
      {parts[0]}
      <mark>{parts[1]}</mark>
      {parts[2]}
    </>
  )
}

const ICONS = [
  // Believe: a heart.
  <path key="b" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  // Ask: a speech bubble.
  <path key="a" d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 20 12z" />,
  // One specific thing: a hand held out.
  <path key="h" d="M4 13h3l3.5 3h3a1.5 1.5 0 0 0 0-3H11m-4 6h9l4.5-4a1.5 1.5 0 0 0-2-2.2L15 15.5M7 11V7a2 2 0 0 1 4 0v3" />,
  // A gentler pace: a soft sun.
  <g key="s">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </g>,
]
const TINTS = ['w1', 'w4', 'w2', 'w5']

/**
 * The « Être là » tab: what helps a relative be there for someone in chronic pain, what weighs, and what to do on a stormy day,
 * with its sources. The same words every day: Duo does not know the day's level outside the image.
 */
export function There({ name }: { name?: string }) {
  return (
    <div className="stack understand">
      <h1 className="title">{t.thereTitle(name)}</h1>
      <p className="small">
        <Marked parts={t.thereIntro} />
      </p>

      <section className="card">
        <h2 className="card-title small-title">{t.helpsTitle}</h2>
        <ul className="helps">
          {t.helps(name).map((parts, i) => (
            <li key={parts[1]}>
              <span className={`help-icon ${TINTS[i]}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {ICONS[i]}
                </svg>
              </span>
              <span>
                <Marked parts={parts} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="card-title small-title">{t.weighsTitle}</h2>
        <ul className="weighs">
          {t.weighs.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="card calm">
        <h2 className="card-title">{t.stormTitle}</h2>
        <p className="text">
          <Marked parts={t.storm} />
        </p>
      </section>

      <Fold icon={<BookIcon />} tint="w3" title={t.thereSourcesTitle} line={t.thereSourcesLine}>
        <ul className="refs">
          {t.thereRefs.map((ref) => (
            <li key={ref.title}>
              <strong>{ref.title}</strong> <span className="ref-source">· {ref.source}</span>
              <span className="ref-text">{ref.text}</span>
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  )
}
