'use client'
// Prose: long-form text written as plain HTML (an article, a docs page, a help text, Markdown or CMS output) set on
// the theme's type scale at a reading measure: headings, paragraphs, lists, quotes, code, rules, tables and figures,
// with the vertical rhythm between them. Components inside (Figure, Notice, Button, Table, RowList) keep their own
// styles: Prose's rules match plain HTML only (Prose.module.css).
//
// A code block or table wider than the measure scrolls sideways. Its content is text, so nothing in it can take focus
// and a keyboard user could not scroll it (WCAG 2.1.1; axe scrollable-region-focusable). The HTML often comes from a
// CMS that cannot add tabindex, so Prose makes each of its own code blocks focusable, and each of its own tables while,
// and only while, it overflows (a short one adds no tab stop), and draws the focus ring on them. A code block is always
// focusable because its text can widen with nothing to observe (a fallback font, a reader's own text spacing); a
// table is checked again when its box resizes, the content changes, or a web font finishes loading. A table keeps room
// inside its scroller for the focus ring of a link in a cell, and a link that takes focus while partly scrolled out of
// sight is scrolled in sideways with its ring.
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react'
import { tid, type TestIdProps } from '../utils'
import { scrollIntoRow } from '../internal/scrollIntoRow'
import styles from './Prose.module.css'

export interface ProseProps extends TestIdProps {
  /** md: body text. lg: a lede-sized article for reading at leisure. @default md */
  readonly size?: 'md' | 'lg'
  /** The element: div, or article for a self-contained piece. @default div */
  readonly as?: 'div' | 'article' | 'section'
  /** What assistive technology calls a code block, which is a tab stop. A `pre` with its own `aria-label` keeps it. @default Code */
  readonly codeLabel?: string
  /** HTML content: h2 to h4, p, ul, ol, blockquote, pre, code, hr, table, figure, a. */
  readonly children: ReactNode
}

/** Marks a tabindex Prose added, so it only ever removes its own. */
const ADDED = 'data-by-scrolls'
/** Marks a name Prose gave, so it only ever changes its own. */
const NAMED = 'data-by-named'
/** A Brickyard component's element: its classes are by-<Component>-<class>. */
const COMPONENT = '[class^="by-"], [class*=" by-"]'

function useFocusableScrollers(ref: RefObject<HTMLElement | null>, codeLabel: string): void {
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return undefined
    const update = (el: HTMLElement) => {
      // A code block always: its text can widen with nothing to observe (a fallback font shaping Arabic in WebKit, a
      // reader's own WCAG 1.4.12 text spacing), so whether it overflows cannot be known reliably. A table's cells wrap,
      // so it scrolls only when it truly overflows.
      // A tab stop says what it is: a code block is a group with a name.
      if (el.tagName === 'PRE') {
        if (!el.hasAttribute('role')) el.setAttribute('role', 'group')
        if (el.hasAttribute(NAMED) || !(el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby'))) {
          el.setAttribute('aria-label', codeLabel)
          el.setAttribute(NAMED, '')
        }
      }
      const overflows = el.tagName === 'PRE' || el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
      if (overflows && !el.hasAttribute('tabindex')) {
        el.tabIndex = 0
        el.setAttribute(ADDED, '')
      } else if (!overflows && el.hasAttribute(ADDED)) {
        el.removeAttribute('tabindex')
        el.removeAttribute(ADDED)
      }
    }
    const resize = new ResizeObserver((entries) => {
      for (const entry of entries) update(entry.target as HTMLElement)
    })
    // Prose's own scrollers: a pre or table that is not part of a component inside Prose.
    const scan = () => {
      resize.disconnect()
      for (const el of Array.from(root.querySelectorAll<HTMLElement>('pre, table'))) {
        if (el.parentElement?.closest(COMPONENT) !== root || el.matches(COMPONENT)) continue
        resize.observe(el)
        update(el)
      }
    }
    // A link in a scrolling table that Tab reaches while partly scrolled out of sight stays where it is in every
    // engine (measured 18/12/26 in Chromium, Firefox and WebKit: focus() does not scroll a partly visible element
    // sideways), so its focus ring would be cut at the scroller's edge (2.4.7, 2.4.11). Prose scrolls it in sideways,
    // as far as the scroller's scroll-padding asks, which is room for the ring (Prose.module.css).
    const reveal = (event: FocusEvent) => {
      const el = event.target
      if (!(el instanceof HTMLElement)) return
      const scroller = el.parentElement?.closest<HTMLElement>('pre, table')
      if (!scroller || !root.contains(scroller) || scroller.parentElement?.closest(COMPONENT) !== root || scroller.matches(COMPONENT)) return
      scrollIntoRow(scroller, el, { align: 'nearest', behavior: 'instant' })
    }
    root.addEventListener('focusin', reveal)
    // New content, or new text in a code block, can change what overflows without resizing the box.
    const mutation = new MutationObserver(scan)
    mutation.observe(root, { childList: true, subtree: true, characterData: true })
    // So can a web font arriving: wider glyphs than the fallback's widen the content, not the box.
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined
    fonts?.addEventListener('loadingdone', scan)
    scan()
    return () => {
      resize.disconnect()
      mutation.disconnect()
      root.removeEventListener('focusin', reveal)
      fonts?.removeEventListener('loadingdone', scan)
    }
  }, [ref, codeLabel])
}

export function Prose({ size = 'md', as: Tag = 'div', codeLabel = 'Code', testId, children }: ProseProps) {
  const ref = useRef<HTMLElement>(null)
  useFocusableScrollers(ref, codeLabel)
  return (
    <Tag ref={ref as RefObject<HTMLDivElement>} className={styles.prose} data-size={size} data-testid={tid(testId)} data-state="idle">
      {children}
    </Tag>
  )
}
