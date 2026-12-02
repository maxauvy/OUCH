import { createElement, lazy, type ComponentType } from 'react'

/**
 * A page whose code is loaded on demand, and fetched early once the app is idle. `lazy` alone waits at least once the
 * first time the page is drawn, even when its code is already there: the page that leaves is hidden for that moment,
 * and the tab first showed empty. Once `load` has run, the page is drawn at once.
 */
export function lazyPage<P extends object>(fetch: () => Promise<ComponentType<P>>): { Page: ComponentType<P>; load: () => Promise<unknown> } {
  let ready: ComponentType<P> | null = null
  let pending: Promise<ComponentType<P>> | null = null
  const load = () =>
    (pending ??= fetch().then((page) => {
      ready = page
      return page
    }))
  const Lazy = lazy(() => load().then((page) => ({ default: page })))
  const Page = (props: P) => createElement(ready ?? Lazy, props)
  return { Page, load }
}
