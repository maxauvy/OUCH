import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
// Imported here so the browser's one-time install prompt is not missed
// before a screen that offers it is on show.
import './hooks/useInstall'
import { shouldReloadForChunk } from './lib/staleChunk'
import { refreshDemoIfStale, watchDemoDay } from './lib/demoSession'
import { db } from './db'
import { getLockSnapshot } from './lib/appLock'
import { DEFAULT_LANGUAGE, loadLanguage, type Language } from './i18n'

// A new release installs in the background and takes over straight away
// (skipWaiting + clientsClaim in vite.config.ts), but the page is not
// reloaded: a reload a second after launch flashes the screen and
// wipes whatever was being typed. The running page keeps its code, and the
// new release shows from the next launch or reload.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const base = import.meta.env.BASE_URL
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {})
}

// The screens loaded on first opening (see App.tsx) may be gone from an old
// release still on screen: reload once onto the new one rather than fall on
// the crash page (lib/staleChunk.ts). The short wait lets a pending save of
// the entry form (350 ms) go through first.
window.addEventListener('vite:preloadError', (event) => {
  let store: Storage | undefined
  try {
    store = sessionStorage
  } catch {
    store = undefined
  }
  if (!shouldReloadForChunk(Date.now(), store)) return
  event.preventDefault()
  window.setTimeout(() => window.location.reload(), 500)
})

// Only the dictionary of the language in use is loaded before the first
// paint (i18n/dictionaries.ts): the one stored in the settings, else the one
// kept with the lock, else the default. Read first so that a person who uses
// English never fetches the French one, nor sees a word of it.
async function loadStartLanguage(): Promise<void> {
  const stored = await db.settings
    .get(1)
    .then((s) => s?.language)
    .catch(() => undefined)
  const start: Language = stored ?? getLockSnapshot().language ?? DEFAULT_LANGUAGE
  await loadLanguage(start).catch(() => loadLanguage(start === 'fr' ? 'en' : 'fr'))
}

// The demo's ninety days end on the day it was filled: on another day, it is filled afresh before the app reads it.
watchDemoDay()
void refreshDemoIfStale()
  .catch(() => {})
  .then(loadStartLanguage)
  .catch(() => {})
  .finally(() =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    ),
  )
