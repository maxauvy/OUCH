import { useEffect, useRef } from 'react'

// What the screens of the « Version simple » share: the type sizes (in rem, so the phone's text size still applies), the card, and the
// focus moved to the title at each new screen.

export const SIMPLE_TEXT = { title: '2rem', lead: '1.1875rem', answer: '1.375rem', button: '1.3125rem' } as const

export const SIMPLE_CARD = { background: 'var(--color-surface)', boxShadow: 'var(--card-shadow)', border: 'var(--card-border, none)' } as const

/** The title takes the focus at each new screen, so a screen reader says where the person is. */
export function useFocusOnChange(key: unknown) {
  const ref = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    ref.current?.focus()
  }, [key])
  return ref
}
