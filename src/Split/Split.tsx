'use client'
// Split: a sidebar beside the main content, side by side while the main part can stay at least half the width, and
// stacked below that (Every Layout's Sidebar; P56). No breakpoint: it switches on the space it has.
// With sideSticky the side sticks to the top of the window while side by side (measured), its sideAction kept on screen
// above the part that scrolls, and an enclosing AppShell is told when the side is pinned (its action bar then leaves).
import { type ReactNode, useCallback, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AppShellReportContext, useAppShell } from '../AppShell/context'
import gap from '../internal/gap.module.css'
import type { Space } from '../internal/layout'
import { ActionPlaceContext } from '../internal/actionPlace'
import { cx, tid, type TestIdProps } from '../utils'
import styles from './Split.module.css'

export interface SplitProps extends TestIdProps {
  /** The sidebar (it keeps its width while side by side). */
  readonly side: ReactNode
  /** Which end the sidebar sits at; when stacked, the start side comes first. @default end */
  readonly sidePosition?: 'start' | 'end'
  /** The sidebar's width while side by side (theme sizes grid-sm … grid-xl). @default md */
  readonly sideWidth?: 'sm' | 'md' | 'lg' | 'xl'
  /** The gap, a step of the space scale. @default gutter */
  readonly gap?: Space
  /** Accessible name for the side part when it is a complementary region (`sideAs` aside). */
  readonly sideLabel?: string
  /** The side part's element. @default div */
  readonly sideAs?: 'div' | 'aside' | 'section'
  /**
   * While side by side, the side sticks to the top of the window, held to its height; when it is taller, only the part
   * below `sideAction` scrolls, on its own. Stacked, it never sticks. Inside an AppShell it tells the shell when its
   * side is pinned, so the shell's action bar leaves while the side holds the action. @default false
   */
  readonly sideSticky?: boolean
  /**
   * The page's action, at the top of the side, outside the part that scrolls. Left out wherever the enclosing AppShell
   * renders its action bar (give the bar the same action), so it shows only while the side is pinned.
   */
  readonly sideAction?: ReactNode
  /** The name of the side's scrolling part, announced when it takes focus (a tab stop only while it overflows). @default sideLabel, else Side details */
  readonly sideBodyLabel?: string
  /** The main content. */
  readonly children: ReactNode
}

export function Split({ side, sidePosition = 'end', sideWidth = 'md', gap: g = 'gutter', sideLabel, sideAs: Side = 'div', sideSticky = false, sideAction, sideBodyLabel, testId, children }: SplitProps) {
  const sideRef = useRef<HTMLElement | null>(null)
  const setSide = useCallback((el: HTMLElement | null) => {
    sideRef.current = el
  }, [])
  const mainRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const shell = useAppShell()
  const report = useContext(AppShellReportContext)
  const key = useId()
  // Side by side, measured: Split wraps by flex alone (P56), so no breakpoint says so. The side and the main part sit
  // side by side when they do not overlap across the row; stacked, both take the full width. A sticky side moves only
  // down the page, so the test holds while it sticks. Measured in a layout effect, so the first paint is already right,
  // and again when the enclosing shell changes its layout (its size class, in its own layout effect). A later resize
  // comes from the ResizeObserver, which runs after layout and before paint: flushSync applies the change (and the
  // shell's action bar that follows it) in that same frame, so no frame is painted with the action in no place or two.
  const [pinned, setPinned] = useState(false)
  const shellBreakpoint = shell?.breakpoint
  useLayoutEffect(() => {
    const sideEl = sideRef.current
    const mainEl = mainRef.current
    if (!sideSticky || !sideEl || !mainEl) {
      setPinned(false)
      return undefined
    }
    const measure = () => {
      const s = sideEl.getBoundingClientRect()
      const m = mainEl.getBoundingClientRect()
      setPinned(s.width > 0 && m.width > 0 && (s.left >= m.right - 1 || s.right <= m.left + 1))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => flushSync(measure))
    ro.observe(sideEl)
    ro.observe(mainEl)
    return () => ro.disconnect()
  }, [sideSticky, shellBreakpoint])
  // Inside an AppShell: tell the shell, so its action bar leaves while this side holds the action (one place, never two).
  const sidePinned = sideSticky && pinned
  useLayoutEffect(() => {
    if (!report) return undefined
    report(key, sidePinned)
    return () => report(key, false)
  }, [report, key, sidePinned])
  // While pinned the part below the action scrolls on its own when the side is taller than the window; it is a named
  // tab stop only while it overflows, so a keyboard can scroll it (axe scrollable-region-focusable) and a side that fits
  // adds no stop.
  const [overflows, setOverflows] = useState(false)
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (!sidePinned || !body) {
      setOverflows(false)
      return undefined
    }
    const measure = () => setOverflows(body.scrollHeight - body.clientHeight > 1)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(body)
    for (const child of Array.from(body.children)) ro.observe(child)
    return () => ro.disconnect()
  }, [sidePinned])
  // The action is left out wherever the enclosing AppShell renders its action bar, which holds the same action.
  const showAction = sideAction !== undefined && sideAction !== null && !shell?.actionBarShown
  const parts = sideSticky || sideAction !== undefined
  const sidePart = (
    <Side ref={setSide} className={styles.side} aria-label={sideLabel} data-testid={tid(testId, 'side')}>
      {parts ? (
        <>
          {showAction ? (
            <div className={styles.sideAction} data-testid={tid(testId, 'side-action')}>
              <ActionPlaceContext.Provider value={true}>{sideAction}</ActionPlaceContext.Provider>
            </div>
          ) : null}
          <div ref={bodyRef} className={styles.sideBody} data-testid={tid(testId, 'side-body')} {...(overflows ? { role: 'group', 'aria-label': sideBodyLabel ?? sideLabel ?? 'Side details', tabIndex: 0 } : {})}>
            {side}
          </div>
        </>
      ) : (
        side
      )}
    </Side>
  )
  return (
    <div className={cx(styles.split, gap.gap)} data-gap={g} data-side-width={sideWidth} data-side-sticky={sideSticky || undefined} data-pinned={sidePinned || undefined} data-testid={tid(testId)} data-state="idle">
      {sidePosition === 'start' ? sidePart : null}
      <div ref={mainRef} className={styles.main} data-testid={tid(testId, 'main')}>
        {children}
      </div>
      {sidePosition === 'end' ? sidePart : null}
    </div>
  )
}
