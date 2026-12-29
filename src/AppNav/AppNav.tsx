'use client'
// AppNav: the app's main navigation: a rail on the left, a tab bar below it. Inside an AppShell the shell decides,
// from its own width: a rail from its medium size class (600 px in the shipped themes), a tab bar below. On its own,
// a rail from 1000 px of window. Icon plus label, always both. The current page has aria-current="page", the accent
// colour and a bar: on the tab's top edge in the tab bar, on the item's start edge in the rail and the More sheet
// (which also tint it). The rail is wide (icon beside label) or compact (railSize, a narrow column of icon over label).
// On a phone at most five tabs show: past that, the first four and a More tab that opens a sheet (Drawer, placement
// bottom) with the rest, each row with its optional detail line as the link's description; the app can hold that
// sheet's open state (isMoreOpen, onMoreOpenChange). One `nav` landmark; the layout switches with CSS, so nothing is
// duplicated for assistive tech.
import { type ReactNode, useId, useState } from 'react'
import { Button as AriaButton, Link as AriaLink } from 'react-aria-components'
import { useAppShell } from '../AppShell/context'
import { Drawer } from '../Drawer/Drawer'
import { cx, itemIds, type TestIdProps, tid } from '../utils'
import { revealFocus } from '../internal/revealFocus'
import styles from './AppNav.module.css'

export interface AppNavItem {
  /** Stable id (data-key). */
  readonly id: string
  readonly label: string
  readonly href: string
  /** The icon (decorative; the label carries the meaning). 20 px works best. */
  readonly icon: ReactNode
  /**
   * One line on what the page holds, shown under the label in the More sheet only (not in the rail or the tab bar).
   * It is the link's description (aria-describedby); its name stays the label.
   */
  readonly detail?: string
}

export type AppNavLayout = 'auto' | 'rail' | 'tabbar'

export type AppNavRailSize = 'wide' | 'compact'

export interface AppNavProps extends TestIdProps {
  /** The places it links to, in order. */
  readonly items: readonly AppNavItem[]
  /** The id of the current page's item. */
  readonly currentId?: string
  /** The landmark's name. @default Main */
  readonly label?: string
  /**
   * auto: inside an AppShell, whatever the shell says: a rail from its medium size class (600 px of the shell's own
   * width in the shipped themes), a tab bar below. Elsewhere a rail from 1000 px of window and a tab bar below. rail or tabbar: always that. @default auto
   */
  readonly layout?: AppNavLayout
  /**
   * The rail's width. wide: icon beside label, as wide as the labels. compact: a narrow column (the theme's
   * --size-rail-compact, about 96 px), each item an icon over a short label that wraps. No effect on the tab bar.
   * @default wide
   */
  readonly railSize?: AppNavRailSize
  /** Shown at the top of the rail (the app's mark). Hidden in the tab bar. */
  readonly header?: ReactNode
  /** The More tab's words. @default More */
  readonly moreLabel?: string
  /**
   * Whether the More sheet is open, when the app holds that state (to close it on a route change, or open it from a
   * shortcut). Leave it out and AppNav keeps it. Only acts when there is a More tab (more than five items).
   */
  readonly isMoreOpen?: boolean
  /** Called when the More sheet asks to open or close: the More tab, Esc, the scrim, Close, or a picked link. */
  readonly onMoreOpenChange?: (isOpen: boolean) => void
}

const PHONE_MAX = 5

function MoreIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  )
}

export function AppNav({ items, currentId, label = 'Main', layout = 'auto', railSize = 'wide', header, moreLabel = 'More', isMoreOpen, onMoreOpenChange, testId }: AppNavProps) {
  const detailIdBase = useId()
  const [ownMoreOpen, setOwnMoreOpen] = useState(false)
  const moreOpen = isMoreOpen ?? ownMoreOpen
  const setMoreOpen = (next: boolean) => {
    if (isMoreOpen === undefined) setOwnMoreOpen(next)
    onMoreOpenChange?.(next)
  }
  const shell = useAppShell()
  const effective: AppNavLayout = layout === 'auto' && shell ? shell.navLayout : layout
  const overflow = items.length > PHONE_MAX
  const shown = overflow ? items.slice(0, PHONE_MAX - 1) : items
  const rest = overflow ? items.slice(PHONE_MAX - 1) : []
  const currentInRest = rest.some((i) => i.id === currentId)

  const link = (item: AppNavItem, extra?: string) => (
    <li key={item.id} className={cx(styles.item, extra)} data-key={item.id}>
      <AriaLink href={item.href} className={styles.link} aria-current={item.id === currentId ? 'page' : undefined} {...itemIds(testId, 'item', item.id)}>
        <span className={styles.icon} aria-hidden="true">
          {item.icon}
        </span>
        <span className={styles.label}>{item.label}</span>
      </AriaLink>
    </li>
  )

  return (
    // Firefox makes a scrolling box a tab stop of its own, with nothing to say; a rail's links take the focus.
    <nav ref={revealFocus} tabIndex={-1} aria-label={label} className={cx(styles.nav, styles[effective], overflow && styles.overflow, shell && styles.inShell)} data-testid={tid(testId)} data-state="idle" data-layout={effective} data-rail-size={railSize}>
      {header ? <div className={styles.header}>{header}</div> : null}
      <ul className={styles.list}>
        {shown.map((i) => link(i))}
        {rest.map((i) => link(i, styles.railOnly))}
        {overflow ? (
          <li className={cx(styles.item, styles.moreItem)}>
            <AriaButton className={cx(styles.link, currentInRest && styles.current)} onPress={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen} data-testid={tid(testId, 'more')} data-current={currentInRest || undefined}>
              <span className={styles.icon} aria-hidden="true">
                <MoreIcon />
              </span>
              <span className={styles.label}>{moreLabel}</span>
              {currentInRest ? <span className="by-visually-hidden">{', includes the current page'}</span> : null}
            </AriaButton>
          </li>
        ) : null}
      </ul>
      {overflow ? (
        <Drawer title={moreLabel} placement="bottom" isOpen={moreOpen} onOpenChange={setMoreOpen} testId={tid(testId, 'more-sheet')}>
          <ul className={styles.sheetList}>
            {rest.map((item) => {
              const labelId = detailIdBase + '-label-' + item.id
              const detailId = item.detail ? detailIdBase + '-detail-' + item.id : undefined
              return (
                <li key={item.id}>
                  <AriaLink
                    href={item.href}
                    className={styles.sheetLink}
                    aria-current={item.id === currentId ? 'page' : undefined}
                    aria-labelledby={detailId ? labelId : undefined}
                    aria-describedby={detailId}
                    onPress={() => setMoreOpen(false)}
                    {...itemIds(testId, 'more-item', item.id)}
                  >
                    <span className={styles.icon} aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className={styles.sheetText}>
                      <span id={labelId} className={styles.sheetLabel}>
                        {item.label}
                      </span>
                      {detailId ? (
                        <span id={detailId} className={styles.sheetDetail} data-testid={tid(testId, 'more-item-detail')}>
                          {item.detail}
                        </span>
                      ) : null}
                    </span>
                  </AriaLink>
                </li>
              )
            })}
          </ul>
        </Drawer>
      ) : null}
    </nav>
  )
}
