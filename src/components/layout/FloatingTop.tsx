import type { PropsWithChildren } from 'react'

/**
 * A glass bar at the top of the screen that stands in for something of the page once it has scrolled away (the period of Trends,
 * the day open in the Journal), in the glass of the tab bar. Out of sight, it is inert: not read, not reached, not touched.
 * `besideBack` leaves room for the round way back of a page (PageBack), at the top left. `column2`: on a wide screen, over the right-hand column it stands for.
 */
export function FloatingTop({ away, besideBack = false, column2 = false, label, children }: PropsWithChildren<{ away: boolean; besideBack?: boolean; column2?: boolean; label?: string }>) {
  return (
    <div
      role={label ? 'region' : undefined}
      aria-label={label}
      aria-hidden={!away}
      inert={!away}
      className={`glass-float float-in${away ? ' is-away' : ''} fixed z-40 rounded-[18px] p-[5px]`}
      style={{
        top: 'calc(var(--root-pad-top, 0px) + 8px)',
        left: besideBack ? 'calc(var(--float-left) + 52px)' : column2 ? 'var(--float-left-col2)' : 'var(--float-left)',
        right: 'var(--float-right)',
        maxWidth: 'var(--float-width)',
      }}
    >
      {children}
    </div>
  )
}
