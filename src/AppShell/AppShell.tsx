'use client'
// AppShell: the page frame every app screen sits in (P60): a skip link, the header (banner), the navigation, the main
// content and an optional aside (complementary), as real landmarks. Its layout follows its own width against the
// theme's breakpoints: compact = header, main, aside, then the nav as a tab bar stuck to the bottom; medium and
// expanded = a nav rail at the start, under a full-width header (or beside it: headerSpan main); large and up = the rail, main and the aside beside it. AppNav (layout auto)
// plugs into the nav slot and takes rail or tab bar from the shell. Apps write no layout CSS for the frame.
// An optional action bar (the page's action) comes last, stuck to the bottom of the window, unless a sticky Split holds it.
import { type ReactNode, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ActionPlaceContext } from '../internal/actionPlace'
import { useContainerBreakpoint } from '../internal/layout'
import { themeAttributes } from '../Theme/attributes'
import { ThemeContext, ThemeListContext, type ThemeState, useKnownTheme } from '../Theme/context'
import type { ThemeId } from '../Theme/themes.gen'
import { tid, type TestIdProps } from '../utils'
import { AppShellContext, AppShellReportContext, type AppShellState } from './context'
import styles from './AppShell.module.css'

export interface AppShellProps extends TestIdProps {
  /** The top bar: the app's mark, the page or workspace switcher, the account. Rendered in a header (banner). */
  readonly header?: ReactNode
  /** The navigation, usually an AppNav (layout auto). */
  readonly nav?: ReactNode
  /** Secondary content beside main on large widths, below it otherwise. Rendered in an aside (complementary). */
  readonly aside?: ReactNode
  /** The aside's accessible name. @default More */
  readonly asideLabel?: string
  /**
   * A theme for the main area only (and everything opened from it), while the header, nav and aside keep the app's:
   * e.g. a client's or a section's own look inside a neutral app frame. The main area paints that theme's ground. A shipped theme, or one of
   * the provider's `themes`.
   */
  readonly mainTheme?: ThemeId
  /**
   * With a rail: `full` puts the header across the top, over the rail and main (an app bar whose mark and workspace
   * switcher scope everything below); `main` keeps it over main only, beside a full-height rail. @default full
   */
  readonly headerSpan?: 'full' | 'main'
  /** The skip link's words. @default Skip to main content */
  readonly skipLabel?: string
  /**
   * The page's action, kept on screen: one action and at most one short line, on one row (the bar is an inline-size
   * container, so the line can leave where it cannot share the row, e.g. a bar under 22rem). Rendered in a named
   * section after the aside, stuck to the bottom of the window (directly on the tab bar on a phone), in every layout
   * except while a Split with `sideSticky` in the shell has its side pinned side by side (put the same action in that
   * Split's `sideAction`). On a window under 30rem tall it is not sticky: it sits at the end of the page.
   */
  readonly actionBar?: ReactNode
  /** The action bar's accessible name. @default Page actions */
  readonly actionBarLabel?: string
  /** The main content. */
  readonly children: ReactNode
}

export function AppShell({ header, nav, aside, asideLabel = 'More', mainTheme, headerSpan = 'full', skipLabel = 'Skip to main content', actionBar, actionBarLabel = 'Page actions', testId, children }: AppShellProps) {
  const ref = useRef<HTMLDivElement>(null)
  const outer = useContext(ThemeContext)
  useKnownTheme(mainTheme ?? null, useContext(ThemeListContext))
  const inner = useMemo<ThemeState | null>(() => (mainTheme ? { ...outer, theme: mainTheme } : null), [mainTheme, outer])
  const mainId = useId()
  const bp = useContainerBreakpoint(ref)
  const hasAside = aside !== undefined && aside !== null
  const layout = bp === 'compact' ? 'stacked' : (bp === 'large' || bp === 'xlarge') && hasAside ? 'rail-aside' : 'rail'
  // Sticky Splits in the shell report whether their side is pinned side by side (each under its own key). The bar is
  // in the first render and leaves once one reports pinned: the report comes from the Split's layout effect, so the
  // update lands before the browser's first paint (a phone never paints without the bar, a pinned desktop never with).
  const [pinned, setPinned] = useState<ReadonlySet<string>>(() => new Set())
  const reportSidePinned = useCallback((key: string, on: boolean) => {
    setPinned((prev) => {
      if (prev.has(key) === on) return prev
      const next = new Set(prev)
      if (on) next.add(key)
      else next.delete(key)
      return next
    })
  }, [])
  const sidePinned = pinned.size > 0
  const barShown = actionBar !== undefined && actionBar !== null && !sidePinned
  const state = useMemo<AppShellState>(() => ({ navLayout: bp === 'compact' ? 'tabbar' : 'rail', breakpoint: bp, sidePinned, actionBarShown: barShown }), [bp, sidePinned, barShown])
  const headerRef = useRef<HTMLElement>(null)
  const hasHeader = header !== undefined
  const headerOverRail = hasHeader && Boolean(nav) && headerSpan === 'full' && layout !== 'stacked'
  // A full-width header pushes the sticky rail down by its height until the page scrolls: the rail's CSS takes that
  // height off its own, so its last item is never below the window (--by-shell-header).
  useLayoutEffect(() => {
    const shell = ref.current
    const head = headerRef.current
    if (!shell) return undefined
    if (!headerOverRail || !head) {
      shell.style.removeProperty('--by-shell-header')
      return undefined
    }
    const measure = () => shell.style.setProperty('--by-shell-header', `${Math.ceil(head.getBoundingClientRect().height)}px`)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(head)
    return () => ro.disconnect()
  }, [headerOverRail])
  // The bottom bands: the tab bar (stacked with a nav) and the action bar, each sticky. The page keeps their measured
  // heights, plus the focus ring the shell's theme draws, clear when it scrolls a focused control into view
  // (scroll-padding on the root, AppShell.module.css), so neither the control nor its ring is ever under a band (2.4.11,
  // 2.4.12). Measured, because a band grows when its content needs more room (text spacing, zoom, a long label) and
  // with a phone's home-indicator inset. The action bar counts only while it is sticky: on a window under 30rem tall a
  // media query makes it static at the end of the page (AppShell.module.css), so it is read from its computed position,
  // again whenever the window resizes. The bar sits on the tab bar at the tab bar's exact height
  // (--by-shell-tabbar-height); only the scroll-padding is rounded up, as a rounded offset leaves a seam the page shows
  // through.
  const navRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLElement>(null)
  const tabBar = layout === 'stacked' && Boolean(nav)
  const bands = tabBar || barShown
  useLayoutEffect(() => {
    const shell = ref.current
    const root = document.documentElement
    if (!shell || !bands) return undefined
    const measure = () => {
      const tab = tabBar ? navRef.current : null
      const bar = barRef.current
      const tabHeight = tab ? tab.getBoundingClientRect().height : 0
      const barHeight = bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().height : 0
      const s = getComputedStyle(shell)
      const ring = (parseFloat(s.getPropertyValue('--focus-width')) || 0) + Math.max(0, parseFloat(s.getPropertyValue('--focus-offset')) || 0)
      if (tab) shell.style.setProperty('--by-shell-tabbar-height', `${tabHeight}px`)
      else shell.style.removeProperty('--by-shell-tabbar-height')
      root.style.setProperty('--by-shell-tabbar', `${Math.ceil(tabHeight + barHeight + ring)}px`)
    }
    measure()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    if (tabBar && navRef.current) ro?.observe(navRef.current)
    if (barRef.current) ro?.observe(barRef.current)
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      shell.style.removeProperty('--by-shell-tabbar-height')
      root.style.removeProperty('--by-shell-tabbar')
    }
  }, [bands, tabBar, barShown])
  // scroll-padding only acts when the browser scrolls to the focused control, and Firefox does not scroll to one that
  // is partly visible (a row half under a band). So when focus lands on a control under the highest sticky band (the
  // action bar while it sticks, else the tab bar), AppShell scrolls it into view itself, which honours the same
  // scroll-padding: the control and its ring end above both bands.
  useEffect(() => {
    if (!bands) return undefined
    const onFocus = (event: FocusEvent) => {
      const el = event.target
      const tab = tabBar ? navRef.current : null
      const bar = barRef.current
      if (!(el instanceof HTMLElement) || tab?.contains(el) || bar?.contains(el)) return
      requestAnimationFrame(() => {
        if (document.activeElement !== el) return
        const band = bar && getComputedStyle(bar).position === 'sticky' ? bar : tab
        if (!band) return
        const s = getComputedStyle(el)
        const ring = s.outlineStyle === 'none' ? 0 : (parseFloat(s.outlineWidth) || 0) + Math.max(0, parseFloat(s.outlineOffset) || 0)
        if (el.getBoundingClientRect().bottom + ring > band.getBoundingClientRect().top) el.scrollIntoView({ block: 'nearest' })
      })
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [bands, tabBar])
  return (
    <AppShellContext.Provider value={state}>
      <AppShellReportContext.Provider value={reportSidePinned}>
        <div ref={ref} className={styles.shell} data-layout={layout} data-header-span={headerSpan} data-has-nav={nav ? true : undefined} data-has-action-bar={barShown || undefined} data-bp={bp} data-testid={tid(testId)} data-state="idle">
          <a className={styles.skip} href={`#${mainId}`} data-testid={tid(testId, 'skip')}>
            {skipLabel}
          </a>
          {header !== undefined ? (
            <header ref={headerRef} className={styles.header} data-testid={tid(testId, 'header')}>
              {header}
            </header>
          ) : null}
          {nav ? (
            <div ref={navRef} className={styles.nav} data-testid={tid(testId, 'nav')}>
              {nav}
            </div>
          ) : null}
          <main id={mainId} className={styles.main} tabIndex={-1} data-testid={tid(testId, 'main')} {...(inner ? themeAttributes(inner) : {})}>
            {inner ? <ThemeContext.Provider value={inner}>{children}</ThemeContext.Provider> : children}
          </main>
          {hasAside ? (
            <aside className={styles.aside} aria-label={asideLabel} data-testid={tid(testId, 'aside')}>
              {aside}
            </aside>
          ) : null}
          {barShown ? (
            <section ref={barRef} className={styles.actionBar} aria-label={actionBarLabel} data-testid={tid(testId, 'action-bar')}>
              <ActionPlaceContext.Provider value={true}>{actionBar}</ActionPlaceContext.Provider>
            </section>
          ) : null}
        </div>
      </AppShellReportContext.Provider>
    </AppShellContext.Provider>
  )
}
