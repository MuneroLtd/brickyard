'use client'
// Disclosure: a section, a row or an answer that folds open and shut in place, on React Aria's Disclosure,
// DisclosurePanel and DisclosureGroup (P30: the APG disclosure pattern). The trigger is React Aria's Button in the
// `trigger` slot: in a heading for the section and row variants, in the text flow for the inline one. The summary
// sits beside the name, outside the button, and is read after it (aria-describedby); the button's hit area is
// stretched over the whole head. Open is React Aria's data-expanded and aria-expanded; data-state is idle or disabled.
// A closed panel is hidden="until-found", so find in page opens it where the browser supports that; a disabled one
// (given a `reason`) keeps its tab stop with aria-disabled, says why, and its closed panel is plain hidden, so find in
// page cannot open what a press may not. `foldBelow` closes it while its own width is under a size class and opens it
// from that class, until the reader presses; a 24 px dead band keeps its own scrollbar from toggling it back.
import { type ReactNode, type RefObject, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  Button as AriaButton,
  Disclosure as AriaDisclosure,
  DisclosureGroup as AriaDisclosureGroup,
  DisclosureGroupStateContext,
  DisclosurePanel,
  DisclosureStateContext,
  type Key,
  type PressEvent,
} from 'react-aria-components'
import { Icon } from '../Icon/Icon'
import { isDevelopment } from '../internal/dev'
import { BREAKPOINTS, useContainerBreakpoint } from '../internal/layout'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Disclosure.module.css'
import { NOT_AVAILABLE } from './notAvailable'

export type DisclosureVariant = 'section' | 'inline' | 'row'
export type DisclosureFoldBelow = 'medium' | 'expanded'

/** Px under its class's start before a wide Disclosure reads as narrow again (journey review J1: its own scrollbar). */
const FOLD_DEAD_BAND = 24

const NO_ELEMENT: RefObject<HTMLElement | null> = { current: null }

export interface DisclosureProps extends TestIdProps {
  /** The name: the trigger's words and its accessible name ("Advanced", "Main website", "Why these?"). */
  readonly title: ReactNode
  /**
   * A short summary of what the panel holds, shown open or closed beside the name (section), as the row's meta line
   * (row) or after the trigger (inline), and read after the name (aria-describedby). Text and Tags only, never a link
   * or button: the whole head is the trigger's target, so a control in it could not be pressed.
   */
  readonly summary?: ReactNode
  /**
   * section: a ruled part of a card or page, its name in the label role, the whole width one target. row: RowList's
   * row (48 px, the name bold, the summary as its meta line). inline: a link-sized answer under the line it answers,
   * a button in the text flow with no heading. @default section
   */
  readonly variant?: DisclosureVariant
  /** The heading level of the section and row variants, so the page outline stays right (inline has no heading). @default 3 */
  readonly headingLevel?: 2 | 3 | 4
  /**
   * Why it cannot open, in one sentence. Given, the Disclosure is disabled: the trigger keeps its tab stop
   * (aria-disabled), refuses a press, Enter and Space, and the reason shows after "Not available:", read after the
   * name and summary; a refused press puts the line in ink and says it politely. Its closed panel cannot be found.
   */
  readonly reason?: string
  /** Its key inside a DisclosureGroup (the group's expandedKeys name it). */
  readonly id?: Key
  /** Open at first (uncontrolled); with `foldBelow`, the state before the first measurement (a server render). Not inside a DisclosureGroup. */
  readonly defaultExpanded?: boolean
  /** Open or closed (controlled). Not inside a DisclosureGroup. */
  readonly isExpanded?: boolean
  /** Called with the new state on each press, on find in page, and at a `foldBelow` crossing. */
  readonly onExpandedChange?: (isExpanded: boolean) => void
  /**
   * Closed while the Disclosure's own width is under this size class (medium: under 600 px on Munero; expanded: under
   * 840 px) and open from it, measured on itself, not the window. Each crossing sets the real state until the reader
   * presses; from then on their choice holds. Controlled, a crossing calls onExpandedChange with the class's state.
   * Once wide, it reads as narrow again only 24 px under the class's start. Not inside a DisclosureGroup.
   */
  readonly foldBelow?: DisclosureFoldBelow
  /** The panel's content. */
  readonly children: ReactNode
}

/** The nearest ancestor that scrolls vertically, or the window. */
function scrollerOf(node: Element): Pick<Window, 'scrollBy'> {
  for (let el = node.parentElement; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el)
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) return el
  }
  return window
}

export function Disclosure({ title, summary, variant = 'section', headingLevel = 3, reason, id, defaultExpanded, isExpanded, onExpandedChange, foldBelow, testId, children }: DisclosureProps) {
  const group = useContext(DisclosureGroupStateContext)
  const inGroup = group !== null
  const disabled = reason !== undefined && reason !== ''
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (inGroup && isDevelopment() && (foldBelow !== undefined || defaultExpanded !== undefined || isExpanded !== undefined)) {
      const name = typeof title === 'string' ? `Disclosure "${title}"` : 'Disclosure'
      console.warn(`${name}: foldBelow, defaultExpanded and isExpanded have no effect inside a DisclosureGroup; the group's expandedKeys or defaultExpandedKeys decide which members are open.`)
    }
  }, [inGroup, foldBelow, defaultExpanded, isExpanded, title])

  // Its own open state when uncontrolled; a group member's state is the group's.
  const controlled = isExpanded !== undefined
  const [own, setOwn] = useState(defaultExpanded ?? false)
  const expanded = controlled ? isExpanded : own
  function change(next: boolean): void {
    // React Aria 1.22.1 toggles on beforematch with no disabled check (useDisclosure); a disabled one never changes.
    if (disabled) return
    if (!controlled) setOwn(next)
    onExpandedChange?.(next)
  }

  // foldBelow: the class of its own width (null until measured), with the dead band once wide.
  const folding = foldBelow !== undefined && !inGroup
  const bp = useContainerBreakpoint(folding ? rootRef : NO_ELEMENT, null, { deadBand: FOLD_DEAD_BAND })
  const wide = folding && bp !== null ? BREAKPOINTS.indexOf(bp) >= BREAKPOINTS.indexOf(foldBelow) : null
  const readerPressed = useRef(false)
  const lastWide = useRef<boolean | null>(null)
  useLayoutEffect(() => {
    if (wide === null || lastWide.current === wide) return
    lastWide.current = wide
    if (readerPressed.current || wide === expanded) return
    change(wide)
  })

  // A disabled Disclosure's closed panel is plain hidden, so find in page cannot open it. React Aria sets until-found
  // in its own layout effect (before this one) and, closing in a browser, once the panel's animations end; the
  // observer turns any such until-found back to plain hidden while disabled. Enabled again, it is until-found.
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const settle = () => {
      const hidden = panel.getAttribute('hidden')
      if (disabled && hidden !== null && hidden !== '') panel.setAttribute('hidden', '')
      else if (!disabled && hidden === '') panel.setAttribute('hidden', 'until-found')
    }
    settle()
    if (!disabled || typeof MutationObserver === 'undefined') return
    const watch = new MutationObserver(settle)
    watch.observe(panel, { attributes: true, attributeFilter: ['hidden'] })
    return () => watch.disconnect()
  })

  return (
    <AriaDisclosure
      ref={rootRef}
      id={id}
      isExpanded={inGroup ? undefined : expanded}
      onExpandedChange={inGroup ? onExpandedChange : change}
      isDisabled={disabled}
      className={styles.root}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isDisabled: disabled })}
      data-variant={variant}
    >
      <DisclosureParts
        title={title}
        summary={summary}
        variant={variant}
        headingLevel={headingLevel}
        reason={disabled ? reason : undefined}
        testId={testId}
        panelRef={panelRef}
        onReaderPress={() => {
          readerPressed.current = true
        }}
      >
        {children}
      </DisclosureParts>
    </AriaDisclosure>
  )
}

interface DisclosurePartsProps {
  readonly title: ReactNode
  readonly summary: ReactNode
  readonly variant: DisclosureVariant
  readonly headingLevel: 2 | 3 | 4
  readonly reason: string | undefined
  readonly testId: string | undefined
  readonly panelRef: RefObject<HTMLDivElement | null>
  readonly onReaderPress: () => void
  readonly children: ReactNode
}

/** The head, panel and live region, inside React Aria's Disclosure, where its state is in context. */
function DisclosureParts({ title, summary, variant, headingLevel, reason, testId, panelRef, onReaderPress, children }: DisclosurePartsProps) {
  const state = useContext(DisclosureStateContext)
  const group = useContext(DisclosureGroupStateContext)
  const expanded = state?.isExpanded ?? false
  const disabled = reason !== undefined
  const summaryId = useId()
  const reasonId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLSpanElement>(null)

  // A refused press puts the reason line in ink and says it in the polite live region; `refusals` renews the words.
  const [refusals, setRefusals] = useState(0)
  const [spoken, setSpoken] = useState('')
  if (!disabled && refusals > 0) setRefusals(0)
  const refused = disabled && refusals > 0

  // A panel that closes while focus is inside it hands focus to its trigger (2.4.3), whatever closed it: a fold, the
  // app, or another member of a one-open group. This runs before React Aria hides the panel.
  const wasExpanded = useRef(expanded)
  useLayoutEffect(() => {
    if (wasExpanded.current && !expanded && panelRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
    wasExpanded.current = expanded
  }, [expanded, panelRef])

  // In a one-open group, the trigger just pressed keeps its place on screen when an open member above it closes: its
  // own scroll container (or the page) scrolls by what moved it, before the next paint.
  const pressedTop = useRef<number | null>(null)
  const oneOpen = group !== null && !group.allowsMultipleExpanded
  function keepPlace(): void {
    const node = triggerRef.current
    const before = pressedTop.current
    pressedTop.current = null
    if (!node || before === null) return
    requestAnimationFrame(() => {
      const moved = node.getBoundingClientRect().top - before
      if (Math.abs(moved) > 1) scrollerOf(node).scrollBy({ top: moved, behavior: 'instant' })
    })
  }
  function onPressStart(e: PressEvent): void {
    if (disabled || !oneOpen || !triggerRef.current) return
    pressedTop.current = triggerRef.current.getBoundingClientRect().top
    // React Aria toggles on press start for the keyboard, on press for a pointer.
    if (e.pointerType === 'keyboard') keepPlace()
  }
  function onPress(e: PressEvent): void {
    if (disabled) {
      setSpoken(`${titleRef.current?.textContent ?? ''}: ${NOT_AVAILABLE} ${reason}`)
      setRefusals((n) => n + 1)
      return
    }
    onReaderPress()
    if (oneOpen && e.pointerType !== 'keyboard') keepPlace()
  }

  const describedBy = [summary !== undefined && summary !== null ? summaryId : undefined, disabled ? reasonId : undefined].filter(Boolean).join(' ') || undefined
  const inline = variant === 'inline'
  const chevron = (
    <span className={styles.chevron} aria-hidden="true">
      <Icon name={inline ? 'chevron-down' : 'chevron-right'} size="xs" />
    </span>
  )
  const button = (
    <AriaButton
      ref={triggerRef}
      slot="trigger"
      className={styles.trigger}
      data-testid={tid(testId, 'trigger')}
      aria-describedby={describedBy}
      // Disabled, React Aria's Disclosure is told (it toggles nothing, and marks the root data-disabled), but the
      // button itself stays enabled with aria-disabled, so it keeps its tab stop and this component refuses the press.
      isDisabled={disabled ? false : undefined}
      aria-disabled={disabled ? true : undefined}
      onPressStart={onPressStart}
      onPress={onPress}
    >
      {inline ? null : chevron}
      <span ref={titleRef} className={styles.title}>
        {title}
      </span>
      {inline ? chevron : null}
    </AriaButton>
  )
  const H = `h${headingLevel}` as const
  const summaryPart =
    summary !== undefined && summary !== null ? (
      <div id={summaryId} className={styles.summary} data-testid={tid(testId, 'summary')}>
        {summary}
      </div>
    ) : null
  const reasonPart = disabled ? (
    <p id={reasonId} className={styles.reason} data-refused={refused || undefined} data-testid={tid(testId, 'reason')}>
      <span className={styles.reasonMark}>{NOT_AVAILABLE}</span> {reason}
    </p>
  ) : null
  return (
    <>
      <div className={cx(styles.head, inline && styles.line)}>
        {inline ? button : <H className={styles.heading}>{button}</H>}
        {summaryPart}
        {reasonPart}
      </div>
      <DisclosurePanel ref={panelRef} className={styles.panel} data-testid={tid(testId, 'panel')}>
        <div className={styles.inner}>{children}</div>
      </DisclosurePanel>
      {disabled ? (
        <span role="status" aria-live="polite" className="by-visually-hidden">
          {refused ? <span key={refusals}>{spoken}</span> : null}
        </span>
      ) : null}
    </>
  )
}

export interface DisclosureGroupProps extends TestIdProps {
  /**
   * Several members open at once (the default), or one: opening one closes the one that was open, and the trigger
   * just pressed keeps its place on screen. One open is the app's opt-in, for short panels read one at a time.
   * @default true
   */
  readonly allowsMultipleExpanded?: boolean
  /** The ids of the open members (controlled). */
  readonly expandedKeys?: Iterable<Key>
  /** The ids of the members open at first (uncontrolled). */
  readonly defaultExpandedKeys?: Iterable<Key>
  /** Called with the ids of the open members after each change. */
  readonly onExpandedChange?: (keys: Set<Key>) => void
  /** Disclosures (each with an `id` when the group names it in expandedKeys). */
  readonly children: ReactNode
}

/**
 * Disclosures that belong together: rows that open (row variant, on RowList's metrics) or the sections of a card. A
 * div with no role of its own. Its members' open state is the group's: foldBelow, defaultExpanded and isExpanded on a
 * member have no effect (a development warning says so).
 */
export function DisclosureGroup({ allowsMultipleExpanded = true, expandedKeys, defaultExpandedKeys, onExpandedChange, testId, children }: DisclosureGroupProps) {
  return (
    <AriaDisclosureGroup
      allowsMultipleExpanded={allowsMultipleExpanded}
      expandedKeys={expandedKeys}
      defaultExpandedKeys={defaultExpandedKeys}
      onExpandedChange={onExpandedChange}
      className={styles.group}
      data-testid={tid(testId)}
      data-state={dataStateFrom({})}
    >
      {children}
    </AriaDisclosureGroup>
  )
}
