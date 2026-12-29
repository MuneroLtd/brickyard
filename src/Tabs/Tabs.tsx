'use client'
// Tabs: views of one thing that share a page (RAC Tabs, the APG Tabs pattern). The selected tab is
// accent with its underline. Arrow keys move between tabs (selection follows focus), Tab moves into the panel. The list
// scrolls sideways on a phone and never wraps to two lines.
//
// Two ways to keep the selection. Button tabs: the component holds it (`defaultSelectedKey`), or the app does
// (`selectedKey` + `onSelectionChange`). Link tabs: every tab has an `href` the app gives (a path, or `?tab=<id>`;
// Brickyard imposes no convention), each tab is an `<a>`, and choosing one (a press, or an arrow key, which selects as it
// moves) navigates there through the BrickyardProvider's router; the router owns the selection, so `selectedKey` is
// required and the app passes the tab its URL names.
//
// `panelState` says what the selected tab's panel is doing: `data-state` on the root (loading, empty, error; idle by
// default) and `aria-busy` on the panel while it loads. The tab list is never busy: the tabs stay usable. What the
// panel shows meanwhile (Skeleton, EmptyState, an error card) is the app's `content`.
//
// followSelected (default on) keeps the selected tab in view: the row alone scrolls (never the page, never focus),
// instantly (P33: nothing for reduced motion to collapse), through src/internal/scrollIntoRow. On load, when the row
// first has a size, once its webfonts load and whenever its width changes, the selected tab is centred as far as the row
// allows, so the page's own tab has context on both sides; the size-driven follows stop once the user has scrolled the
// row. On a change in place (a press, an arrow key, the app's or the router's selectedKey) and on a press of the
// selected tab, the row moves only as far as needed, stopping a fade's width in from the edge, so nothing jumps under
// the finger. edgeFade (default on) fades each end of the
// row that hides tabs: data-more-start / data-more-end on the list part (src/internal/useHiddenEnds) switch a static mask
// on the scroller, whose scroll-padding-inline is the fade's width, so a tab brought into view or focused stops clear
// of it (WCAG 2.4.12).
import { type KeyboardEvent, type ReactNode, type RefObject, useCallback, useEffect, useRef } from 'react'
import { Tab, TabList, TabPanel, Tabs as AriaTabs } from 'react-aria-components'
import { isDevelopment } from '../internal/dev'
import { type RowAlign, scrollIntoRow } from '../internal/scrollIntoRow'
import { useHiddenEnds } from '../internal/useHiddenEnds'
import { cx, itemIds, type TestIdProps, tid } from '../utils'
import styles from './Tabs.module.css'

interface TabItemBase<K extends string> {
  readonly id: K
  /** The tab's words. */
  readonly label: string
  /** A count or short status after the label ("12"). Read as part of the tab's name. */
  readonly badge?: string | number
  /** The panel. */
  readonly content: ReactNode
  readonly isDisabled?: boolean
}

/** A button tab: choosing it selects it in place. */
export interface TabItem<K extends string = string> extends TabItemBase<K> {
  readonly href?: undefined
}

/** A link tab: choosing it navigates to `href` through the BrickyardProvider's router. */
export interface LinkTabItem<K extends string = string> extends TabItemBase<K> {
  /** Where the tab goes, given by the app: a path ("/projects/atlas/activity") or a query ("?tab=activity"). */
  readonly href: string
}

/** What the selected tab's panel is doing: `data-state` on the root, and `aria-busy` on the panel while loading. */
export type TabPanelState = 'idle' | 'loading' | 'empty' | 'error'

interface TabsSharedProps<K extends string> extends TestIdProps {
  /** What the tabs switch between: "Review views". Names the tab list for assistive tech. */
  readonly label: string
  /** What the selected tab's panel is doing; its `content` shows it (a Skeleton, an EmptyState). @default idle */
  readonly panelState?: TabPanelState
  /** Called with the key of the tab chosen. */
  readonly onSelectionChange?: (key: K) => void
  /**
   * Keep the selected tab in view: the row alone scrolls, instantly, never the page or focus. Centred on load and when
   * the row's width changes (until the user scrolls the row); moved only as far as needed when the selection changes
   * or the selected tab is pressed. `false` leaves the row where it is. @default true
   */
  readonly followSelected?: boolean
  /** Fade each end of the row that hides tabs (`data-more-start` / `data-more-end` on the list part). @default true */
  readonly edgeFade?: boolean
}

/** Button tabs: the component keeps the selection (`defaultSelectedKey`), or the app does (`selectedKey`). */
export interface TabsProps<K extends string = string> extends TabsSharedProps<K> {
  /** The tabs, in order: a key, a label and the content of the panel. */
  readonly tabs: readonly TabItem<K>[]
  /** The key of the selected tab (controlled). */
  readonly selectedKey?: K
  /** The key of the tab selected at first (uncontrolled). */
  readonly defaultSelectedKey?: K
}

/** Link tabs: every tab has an `href`, and the router owns the selection, so `selectedKey` (the tab the URL names) is required. */
export interface LinkTabsProps<K extends string = string> extends TabsSharedProps<K> {
  /** The tabs, in order, each with the address it goes to. */
  readonly tabs: readonly LinkTabItem<K>[]
  /** The tab the current URL names. */
  readonly selectedKey: K
}

const TAB = '[role="tab"]'

/**
 * Rendered inside the selected tab: its effect runs once that tab is in the document, which React Aria's collection
 * does a render after the list's own, so the first selection is followed too; a newly selected tab mounts its own.
 */
function FollowSelected({ id, onSelected }: { readonly id: string; readonly onSelected: (id: string) => void }) {
  useEffect(() => {
    onSelected(id)
  }, [id, onSelected])
  return null
}

/** The follow: when it moves the row, how far, and when a user's own scroll makes it stand back. */
function useFollowSelected(scroller: RefObject<HTMLDivElement | null>, enabled: boolean, moved: () => void) {
  // followed: the first follow (centred) is done. placed: the scrollLeft the follow left, so a scroll that is not its
  // own is the user's. align: how the last follow placed the tab. width, content: the row's last width (0 while it has
  // none) and the width of what it holds. None of it renders anything.
  const state = useRef({ followed: false, placed: null as number | null, userScrolled: false, align: 'centre' as RowAlign, width: 0, content: 0 })

  const place = useCallback(
    (tab: Element | null | undefined, align: RowAlign) => {
      const box = scroller.current
      if (!box || !(tab instanceof HTMLElement)) return
      scrollIntoRow(box, tab, { align, behavior: 'instant' })
      state.current.placed = box.scrollLeft
      state.current.userScrolled = false
      state.current.align = align
      moved()
    },
    [scroller, moved],
  )

  const onSelected = useCallback(
    (id: string) => {
      const box = scroller.current
      if (!enabled || !box) return
      const align: RowAlign = state.current.followed ? 'nearest' : 'centre'
      state.current.followed = true
      place(box.querySelector(`${TAB}[data-key="${CSS.escape(id)}"]`), align)
    },
    [enabled, place, scroller],
  )

  useEffect(() => {
    const box = scroller.current
    if (!enabled || !box) return undefined
    const s = state.current
    const selected = () => box.querySelector(`${TAB}[aria-selected="true"]`)
    const onScroll = () => {
      if (s.placed !== null && Math.abs(box.scrollLeft - s.placed) > 1) s.userScrolled = true
    }
    // A press of the tab that is already selected brings it back into view (one the user scrolled under a fade).
    const onPress = (event: Event) => {
      const tab = event.target instanceof Element ? event.target.closest(TAB) : null
      if (tab?.getAttribute('aria-selected') === 'true') place(tab, 'nearest')
    }
    box.addEventListener('scroll', onScroll, { passive: true })
    box.addEventListener('click', onPress)
    let live = true
    const resize =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            const width = box.clientWidth
            if (width === 0) {
              s.width = 0
              return
            }
            const content = box.scrollWidth
            if (width === s.width && content === s.content) return
            const first = s.width === 0
            const newWidth = width !== s.width
            s.width = width
            s.content = content
            // A row shown again (or sized for the first time) follows afresh; a resize leaves a row the user scrolled.
            if (!first && s.userScrolled) return
            // A new row width (a resize, a phone turning, text zoom) centres again; what the row holds changing size
            // under the same width (a webfont swapping in late, a badge) repeats the last follow, so a row moved only as
            // far as needed is not re-centred.
            const align: RowAlign = newWidth ? (box.contains(document.activeElement) ? 'nearest' : 'centre') : s.align
            place(selected(), align)
            // A tab's width depends on its webfont: follow again once the fonts have loaded, unless the user scrolled.
            // fonts.ready can settle before a late font even starts loading, so the content-size branch above is the
            // one that catches a swap after it.
            const fonts = 'fonts' in document ? document.fonts : undefined
            if (first && fonts) {
              void fonts.ready.then(() => {
                if (live && !s.userScrolled) place(selected(), s.align)
              })
            }
          })
    resize?.observe(box)
    // The list (the row's content) too: its width changes when a webfont swaps in, though the row's own does not.
    if (box.firstElementChild) resize?.observe(box.firstElementChild)
    return () => {
      live = false
      box.removeEventListener('scroll', onScroll)
      box.removeEventListener('click', onPress)
      resize?.disconnect()
    }
  }, [enabled, place, scroller])

  return { onSelected, place }
}

/**
 * Home and End on link tabs. React Aria opens a link tab from the arrow keys, but from Home and End it only moves focus
 * (react-aria 3.54, useSelectableCollection), so they are taken here, before it sees them: focus the tab, then press it.
 */
function openEndTab(event: KeyboardEvent<HTMLElement>) {
  if ((event.key !== 'Home' && event.key !== 'End') || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  const all = event.currentTarget.querySelectorAll<HTMLElement>(`${TAB}:not([aria-disabled="true"])`)
  const tab = event.key === 'Home' ? all[0] : all[all.length - 1]
  if (!tab) return
  event.preventDefault()
  event.stopPropagation()
  tab.focus()
  if (tab.getAttribute('aria-selected') !== 'true') tab.click()
}

export function Tabs<K extends string = string>(props: TabsProps<K> | LinkTabsProps<K>) {
  const { label, tabs, selectedKey, onSelectionChange, panelState = 'idle', followSelected = true, edgeFade = true, testId } = props
  const defaultSelectedKey = 'defaultSelectedKey' in props ? props.defaultSelectedKey : undefined
  if (isDevelopment() && selectedKey === undefined && tabs.some((t) => t.href !== undefined)) {
    throw new Error('Tabs: link tabs (a tab with an href) need selectedKey: the router owns the selection, so pass the tab the URL names.')
  }
  const scroller = useRef<HTMLDivElement | null>(null)
  const ends = useHiddenEnds(scroller, TAB, edgeFade)
  const { onSelected, place } = useFollowSelected(scroller, followSelected, ends.remeasure)
  return (
    <AriaTabs
      className={styles.tabs}
      {...(selectedKey !== undefined ? { selectedKey } : {})}
      {...(defaultSelectedKey !== undefined ? { defaultSelectedKey } : {})}
      onSelectionChange={(key) => onSelectionChange?.(String(key) as K)}
      disabledKeys={tabs.filter((t) => t.isDisabled).map((t) => t.id)}
      data-testid={tid(testId)}
      data-state={panelState}
    >
      <div
        ref={scroller}
        // Firefox makes a scrolling box a tab stop of its own, with nothing to say; its tabs take the focus.
        tabIndex={-1}
        className={cx(styles.scroller, edgeFade && styles.fade)}
        onKeyDownCapture={tabs.some((t) => t.href !== undefined) ? openEndTab : undefined}
        // As a tab takes focus, Firefox cuts the start of one too wide to fit between the fades, and its ring with it.
        onFocus={(event) => place(event.target.closest(TAB), 'nearest')}
      >
        <TabList
          aria-label={label}
          className={styles.list}
          data-testid={tid(testId, 'list')}
          data-more-start={ends.start || undefined}
          data-more-end={ends.end || undefined}
        >
          {tabs.map((t) => (
            <Tab key={t.id} id={t.id} {...(t.href !== undefined ? { href: t.href } : {})} className={styles.tab} {...itemIds(testId, 'tab', t.id)}>
              {({ isSelected }) => (
                <>
                  {t.label}
                  {t.badge !== undefined ? (
                    <>
                      {' '}
                      <span className={styles.badge}>{t.badge}</span>
                    </>
                  ) : null}
                  {isSelected && followSelected ? <FollowSelected id={t.id} onSelected={onSelected} /> : null}
                </>
              )}
            </Tab>
          ))}
        </TabList>
      </div>
      {tabs.map((t) => (
        <TabPanel
          key={t.id}
          id={t.id}
          className={styles.panel}
          {...itemIds(testId, 'panel', t.id)}
          // React Aria passes no aria-busy through its own props, so the panel element is rendered here.
          render={(domProps) => <div {...domProps} aria-busy={panelState === 'loading' ? true : undefined} />}
        >
          {t.content}
        </TabPanel>
      ))}
    </AriaTabs>
  )
}
