/**
 * Which build this page is: its commit, the day it was built, and whether it is the tagged release. The build writes them into
 * index.html (a `<meta name="ouch-build">`, see vite.config.ts) rather than into the code: every screen's file imports the main one,
 * so a commit written in the code would give all of them a new name at each push, and the service worker would download them all
 * again (one by one, slow on a phone). Read from the page that loaded this code, so always the same build. The version number stays
 * in the code (`__APP_VERSION__`): it only moves with a release, which changes the code anyway. Without the tag (dev server, tests):
 * "dev", no date, not the release.
 */
function read(): { commit: string; date: string; tagged: boolean } {
  const meta = typeof document === 'undefined' ? null : document.querySelector<HTMLMetaElement>('meta[name="ouch-build"]')
  return {
    commit: meta?.dataset.commit || 'dev',
    date: meta?.dataset.date ?? '',
    tagged: meta?.dataset.tagged === 'true',
  }
}

const info = read()
export const APP_COMMIT = info.commit
export const APP_BUILD_DATE = info.date
export const APP_IS_TAGGED_RELEASE = info.tagged
