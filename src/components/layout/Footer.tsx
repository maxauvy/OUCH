import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { isEarlyAccess, setEarlyAccess } from '../../lib/earlyAccess'
import { registerTap, type TapRun } from '../../lib/earlyAccessTaps'
import { reloadToLatest, useLatestCommit } from '../../hooks/useLatestCommit'
import { buildId } from '../../lib/buildId'
import { APP_BUILD_DATE, APP_COMMIT, APP_IS_TAGGED_RELEASE } from '../../lib/buildInfo'
import { ACTIVATION_WAIT_MS } from '../../lib/swUpdate'

const REPO_URL = 'https://github.com/maxauvy/OUCH'

export function Footer() {
  const t = useTranslation()
  const latest = useLatestCommit()
  const isRelease = APP_COMMIT !== 'dev' && APP_COMMIT !== 'unknown'
  const outdated = isRelease && latest !== null && latest !== buildId(APP_COMMIT, APP_IS_TAGGED_RELEASE)

  // After the tap on "reload": the new version can take a few seconds to take over (up to half a minute on a slow network), so the page
  // says it has heard, and that nothing is lost. The page reloads by itself once the new version is ready; if it is not ready yet, the
  // page says so and the link comes back. If it somehow never answers, the link comes back too.
  const [updating, setUpdating] = useState(false)
  const [notReady, setNotReady] = useState(false)
  useEffect(() => {
    if (!updating) return
    const timer = setTimeout(() => setUpdating(false), ACTIVATION_WAIT_MS + 10_000)
    return () => clearTimeout(timer)
  }, [updating])
  function onReload() {
    setUpdating(true)
    setNotReady(false)
    void reloadToLatest()
      .then((outcome) => {
        if (outcome === 'notReady') {
          setUpdating(false)
          setNotReady(true)
        }
      })
      .catch(() => setUpdating(false))
  }

  // Five quick taps on the credit line switch early access on or off for this
  // device (see lib/earlyAccess.ts). Nothing on screen invites it: it is for
  // trying a feature on a phone before it is offered to everyone.
  const taps = useRef<TapRun | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  useEffect(() => {
    if (said === null) return
    const timer = setTimeout(() => setSaid(null), 4000)
    return () => clearTimeout(timer)
  }, [said])
  function onCreditTap() {
    const { run, done } = registerTap(taps.current, Date.now())
    taps.current = run
    if (!done) return
    const next = !isEarlyAccess()
    setEarlyAccess(next)
    setSaid(next ? t.footer.earlyOn : t.footer.earlyOff)
  }

  return (
    // Muted ink without extra opacity: that is what keeps it at 4.5:1 or more. The links' vertical padding (inline, so the lines do not
    // move) makes them 44 px tall to the finger.
    <div className="text-center text-caption mt-2 pt-3" style={{ color: 'var(--color-ink-muted)' }}>
      <p>
        <span onClick={onCreditTap}>{t.footer.credit}</span> ·{' '}
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline py-[15px]">
          {t.footer.sourceCode}
        </a>
        {' · '}
        {isRelease ? (
          <a
            href={
              APP_IS_TAGGED_RELEASE
                ? `${REPO_URL}/releases/tag/v${__APP_VERSION__}`
                : `${REPO_URL}/commit/${APP_COMMIT}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="underline py-[15px]"
          >
            {APP_IS_TAGGED_RELEASE ? (
              <>v{__APP_VERSION__}</>
            ) : (
              <>
                {__APP_VERSION__}+<span className="font-mono">{APP_COMMIT}</span>
              </>
            )}{' '}
            · {APP_BUILD_DATE}
          </a>
        ) : (
          <span className="font-mono">{APP_COMMIT}</span>
        )}
      </p>
      <p role="status">
        {said}
        {!said && outdated && !updating && (
          <>
            {notReady ? t.footer.notReady : t.footer.updateAvailable} ·{' '}
            <button type="button" onClick={onReload} className="underline font-medium">
              {t.footer.reload}
            </button>
          </>
        )}
        {!said && outdated && updating && (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 mt-1 font-medium" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand)' }}>
              <span className="update-spin" aria-hidden />
              {t.footer.updating}
            </span>
            <br />
            {t.footer.updatingNote}
          </>
        )}
      </p>
    </div>
  )
}
