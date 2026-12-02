// Runs before the app's code, which takes a moment to load on a phone: the first frame already wears the look, the theme
// and, when a code is set, the lock's sky, instead of a blank page that the lock then replaces (index.css, html[data-lock-start]).
// Read from localStorage, as the app keeps them (lib/look.ts, App.tsx useAppliedTheme, lib/pinLockStore.ts).
try {
  var root = document.documentElement
  var look = localStorage.getItem('ouch:look')
  root.dataset.look = look === 'leger' || look === 'classic' ? 'leger' : 'meteo'
  var theme = localStorage.getItem('ouch:theme')
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme
  if (localStorage.getItem('ouch:pin-lock')) root.dataset.lockStart = ''
} catch {
  // Storage refused: the page starts plain, as before.
}
