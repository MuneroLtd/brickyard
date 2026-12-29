'use client'
// AppBar: the bar across the top of an app or site, placed in AppShell's header slot (or a page's own header): the
// brand (a logo and the product's name, a link home), then the context (a workspace or project switcher, breadcrumbs,
// or a content site's section links), then the actions at the end (the account, a sign-in, one call to action). One
// row while it fits, wrapping rather than overflowing when it does not. A status sits before the actions, and on a
// compact bar takes a row of its own under them: it moves in the document too, so reading and Tab follow what is drawn.
// On a narrow bar with a logo the product's name is hidden visually (the logo stays, the link keeps its name) so the
// context keeps its room.
import { type ReactNode, useRef } from 'react'
import { Link as AriaLink } from 'react-aria-components'
import { useContainerBreakpoint } from '../internal/layout'
import { tid, type TestIdProps } from '../utils'
import styles from './AppBar.module.css'

/** full: the bar's row spans the window. text, page, wide: its row sits in the same column as a Container of that width. */
export type AppBarWidth = 'full' | 'text' | 'page' | 'wide'

export interface AppBarProps extends TestIdProps {
  /** The product's name ("Atlas", "Ledger"): the brand link's name. */
  readonly name: string
  /** The logo before the name, decorative (the name names the link). */
  readonly logo?: ReactNode
  /** Where the brand goes: the app's home. @default / */
  readonly homeHref?: string
  /** The context after the brand: a switcher (Popover), breadcrumbs, or section links (a Cluster of Links in a nav). */
  readonly children?: ReactNode
  /** What is going on, before the actions: a StatusLine, a Tag. On a compact bar (a phone) it takes a full row of its own, under the brand and the actions. */
  readonly status?: ReactNode
  /** At the end: the account, sign-in, one call to action. */
  readonly actions?: ReactNode
  /**
   * The column the row sits in: full spans the window (an app frame); text, page or wide line the brand and links up
   * with a Container of that width below (a content site). The bar's surface still spans its parent. @default full
   */
  readonly width?: AppBarWidth
}

export function AppBar({ name, logo, homeHref = '/', children, status, actions, width = 'full', testId }: AppBarProps) {
  const bar = useRef<HTMLDivElement>(null)
  // Null until measured (a server render): the stylesheet then draws the row by the bar's own width, so nothing jumps.
  const size = useContainerBreakpoint(bar, null)
  const isCompact = size === 'compact'
  const hasStatus = status !== undefined && status !== null && status !== false
  // Keyed, so the one that changes place keeps its state.
  const statusSlot = hasStatus ? (
    <div key="status" className={styles.status} data-testid={tid(testId, 'status')}>
      {status}
    </div>
  ) : null
  const actionsSlot =
    actions !== undefined ? (
      <div key="actions" className={styles.actions} data-testid={tid(testId, 'actions')}>
        {actions}
      </div>
    ) : null
  return (
    <div ref={bar} className={styles.bar} data-status-row={!hasStatus ? undefined : size === null ? 'auto' : isCompact || undefined} data-testid={tid(testId)} data-state="idle" data-width={width}>
      <AriaLink href={homeHref} className={styles.brand} data-testid={tid(testId, 'home')}>
        {logo !== undefined ? (
          <span className={styles.logo} aria-hidden="true">
            {logo}
          </span>
        ) : null}
        <span className={styles.name}>{name}</span>
      </AriaLink>
      {children !== undefined ? (
        <div className={styles.context} data-testid={tid(testId, 'context')}>
          {children}
        </div>
      ) : null}
      {isCompact ? [actionsSlot, statusSlot] : [statusSlot, actionsSlot]}
    </div>
  )
}
