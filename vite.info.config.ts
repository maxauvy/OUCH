import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// The public page that presents OUCH to a patient (/OUCH/info/), in French and
// English: a door that is neither a PDF nor the app's welcome. A plain page with
// a few lines of script, built on its own after OUCH and Duo (`npm run build`)
// into dist/info, so the app's bundle and service worker are untouched (the app's
// service worker leaves /info/ to the network, see vite.config.ts).
//
// Dev: `npm run dev:info` serves it at http://localhost:5175/info/ (its links to
// the app, `../`, then lead nowhere: they only work once deployed).

// What the page may load: its own files, nothing else.
const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

export default defineConfig(({ command }) => ({
  root: fileURLToPath(new URL('./info', import.meta.url)),
  base: command === 'build' ? '/OUCH/info/' : '/info/',
  server: { port: 5175, strictPort: true, host: true },
  build: {
    outDir: fileURLToPath(new URL('./dist/info', import.meta.url)),
    emptyOutDir: true,
    // Every file stays a file: the policy above allows no data: URL.
    assetsInlineLimit: 0,
  },
  plugins: [
    // Build only: the dev server injects inline scripts for hot reload.
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
      ],
    },
    // Dev only: the script lies outside the page's root (info/), in src/info, as Duo's does (see vite.duo.config.ts).
    {
      name: 'info-dev-entry',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) => html.replace('src="../src/info/main.ts"', `src="/@fs${fileURLToPath(new URL('./src/info/main.ts', import.meta.url))}"`),
      },
    },
  ],
}))
