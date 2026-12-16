import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Short commit of the build, so the footer tells which release a browser runs.
function commitSha(): string {
  const fromCi = process.env.GITHUB_SHA
  if (fromCi) return fromCi.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return 'unknown'
  }
}

// True when the build is exactly the commit tagged for the package version
// (v0.2.0 for 0.2.0): the footer then shows the plain version, otherwise
// version + commit, since main can move on between two releases.
function isTaggedRelease(version: string): boolean {
  try {
    return execSync('git tag --points-at HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .split('\n')
      .includes(`v${version}`)
  } catch {
    return false
  }
}

// Tiny file next to the app that says which release is deployed. The running
// page compares it with its own commit (see useLatestCommit). Not precached
// (globPatterns has no json), so the service worker never serves a stale copy.
function versionFile(commit: string, date: string, tagged: boolean): Plugin {
  return {
    name: 'version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ commit, date, tagged }),
      })
    },
  }
}

// Content-Security-Policy, as a <meta> because GitHub Pages sets no headers.
// Everything is same-origin except the Open-Meteo calls, the Nominatim
// (OpenStreetMap) place-name lookup, for the optional encrypted backup Dropbox
// and, in the official deployment only, the anonymous weekly audience signal
// (its host is added when VITE_AUDIENCE_URL is set). `data:` and `blob:`
// are for the weather card and report images (html-to-image), which are
// built in the page and re-read with fetch(). Inline styles are React
// `style` attributes. `frame-ancestors` cannot be set from a <meta>.
function contentSecurityPolicy(audienceUrl: string | undefined): string {
  // Only the origin of the audience endpoint: a fork or a local build, which
  // has none, keeps a policy without it.
  let audienceOrigin = ''
  try {
    if (audienceUrl) audienceOrigin = ` ${new URL(audienceUrl).origin}`
  } catch {
    // An unusable address disables the measurement (see lib/audience.ts) and opens nothing.
  }
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' data: blob: https://api.open-meteo.com https://archive-api.open-meteo.com https://nominatim.openstreetmap.org https://api.dropboxapi.com https://content.dropboxapi.com${audienceOrigin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ')
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const base = command === 'build' ? '/OUCH/' : '/'

  const commit = command === 'build' ? commitSha() : 'dev'
  const date = new Date().toISOString().slice(0, 10)
  const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }
  const tagged = command === 'build' && isTaggedRelease(version)
  const policy = contentSecurityPolicy(loadEnv(mode, process.cwd(), 'VITE_').VITE_AUDIENCE_URL)

  return {
    base,
    define: {
      // Only the version: the commit, date and release flag go in index.html (see build-info below), so a push that only moves the
      // commit leaves the code, and the names of its files, as they were.
      __APP_VERSION__: JSON.stringify(version),
    },
    build: {
      // Screens are split and loaded on first opening (App.tsx), all precached
      // for offline use; a page left open across a release reloads once if a
      // file it asks for is gone (lib/staleChunk.ts). The biggest chunks are
      // charts and pdf-lib, loaded on demand: the size warning is not a to-do.
      chunkSizeWarningLimit: 1500,
    },
    plugins: [
      versionFile(commit, date, tagged),
      // Which build this is, read by lib/buildInfo.ts. In the page rather than in the code: every screen's file imports the main
      // one, so a commit in the code renamed nearly all of them at each push, and an update downloaded them all again.
      {
        name: 'build-info',
        transformIndexHtml: () => [
          {
            tag: 'meta',
            attrs: { name: 'ouch-build', 'data-commit': commit, 'data-date': command === 'build' ? date : '', 'data-tagged': String(tagged) },
            injectTo: 'head',
          },
        ],
      },
      // Build only: the dev server injects inline scripts for hot reload.
      {
        name: 'content-security-policy',
        apply: 'build',
        transformIndexHtml: () => [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
            injectTo: 'head-prepend',
          },
        ],
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // Registered by hand in main.tsx, without the plugin's reload on update.
        injectRegister: false,
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: base,
          name: 'OUCH — Journal de douleur',
          short_name: 'OUCH',
          description:
            "Un journal quotidien simple pour suivre la douleur, comprendre ce qui l'influence et partager sa météo du jour avec ses proches.",
          // The paper of the app and of the new logo (the plum it replaces was the old logo's).
          theme_color: '#f8f3fa',
          background_color: '#f8f3fa',
          display: 'standalone',
          orientation: 'portrait',
          start_url: base,
          scope: base,
          lang: 'fr',
          // A long press on the icon (Android, some browsers): straight to the breathing screen, or to the day's page.
          shortcuts: [
            { name: 'Souffler', short_name: 'Souffler', url: `${base}?go=souffler`, icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Noter ma douleur', short_name: 'Ma douleur', url: `${base}?go=douleur`, icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          ],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          // The PDFs for professionals are not cached: opening one must reach the file, not the app shell.
          // OUCH Duo (/duo/, built after OUCH by vite.duo.config.ts) is another app with its own service worker.
          // The presentation page (/info/, vite.info.config.ts) is a page of its own: opening it must reach it, not the app.
          navigateFallbackDenylist: [/\.pdf$/, /\/duo\//, /\/info\//],
          // The launch screens (public/launch) are read by iOS once, when the app is added to the Home Screen: not worth keeping offline.
          globIgnores: ['duo/**', 'info/**', 'launch/**'],
          // A new release takes over as soon as it is installed; the open page
          // is left alone (see main.tsx).
          skipWaiting: true,
          clientsClaim: true,
        },
      }),
    ],
  }
})
