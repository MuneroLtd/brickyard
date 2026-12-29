'use client'
// Button: runs an action, or goes somewhere when given `href` (the one sanctioned polymorphism, P8).
// Primary is the one main action in a panel,
// secondary everything else, danger destroys or risks something (outlined, never the primary), quiet a low-emphasis
// action in a toolbar or row. React Aria gives every state its data attribute, which Button.module.css styles. A
// pending button keeps its focus and ignores presses, so an action in flight cannot be sent twice; the caller's
// label says what is happening ("Deleting note…"). A disclosure trigger that shows the thing it opens (a workspace
// switcher) adds a `detail` (its kind, quieter, part of the name) and an `iconEnd` (the chevron).
import { type ReactNode, type Ref, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Button as AriaButton, type ButtonProps as AriaButtonProps, Link as AriaLink } from 'react-aria-components'
import { dropDanglingAnnouncements, watchAnnouncements } from '../internal/announcer'
import { WaitingRing } from '../internal/WaitingRing'
import { hasLongWord } from '../internal/wholeWords'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Button.module.css'

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'quiet'
export type ButtonSize = 'md' | 'sm'

export interface ButtonProps extends Omit<AriaButtonProps, 'className' | 'style' | 'children'>, TestIdProps {
  /**
   * primary: the one main action in a panel. secondary: everything else. danger: destroys or risks something
   * (outlined; never the primary; the safe choice sits beside it). quiet: low emphasis, in toolbars and rows.
   * @default secondary
   */
  readonly variant?: ButtonVariant
  /** Both sizes are 44 px tall (WCAG 2.5.5); sm has less padding and smaller type. @default md */
  readonly size?: ButtonSize
  /** The label: a verb that says what happens ("Save note", "Delete file"). While pending, what is happening. */
  readonly children: ReactNode
  /** An icon before the label (decorative; the label carries the meaning). An `img` here is sized like the AppBar logo. */
  readonly icon?: ReactNode
  /**
   * A qualifier after the label, in quieter type: what kind of thing the label names ("Project", "Channel"). Part of
   * the accessible name ("Harbour, Project"). Hidden visually when the nearest container is under 30rem (still in the
   * name), and the label gives way first when room is short.
   */
  readonly detail?: ReactNode
  /**
   * Holds the label, and the detail, to one line each and cuts what does not fit with an ellipsis. Every word stays in
   * the accessible name; what the button opens must show the whole text. Without it the label wraps.
   */
  readonly lineClamp?: 1
  /** An icon after the label and detail (decorative, aria-hidden): a chevron on a disclosure trigger, an arrow on a link. */
  readonly iconEnd?: ReactNode
  /** Makes it a link that looks like a button: it goes somewhere instead of doing something. */
  readonly href?: string
  /** With `href`: where the link opens, as on an anchor ("_blank" for a new tab). */
  readonly target?: string
  /** With `href`: how the link relates to this page, as on an anchor ("nofollow"). */
  readonly rel?: string
  /**
   * With `href`: save the linked file instead of opening it (the anchor's download attribute). `true` keeps the file's
   * own name; a string suggests one ("harbour-logo.png"). Browsers honour it for same-origin URLs and blob: or data:
   * URLs only; a cross-origin file opens as usual unless its server sends Content-Disposition: attachment.
   */
  readonly download?: boolean | string
  /** Fill the width of its container. */
  readonly fullWidth?: boolean
  /**
   * Why it cannot act yet, in one sentence ("Waits for Finance to approve: 2 of 3 approvals so far."). Given, the button
   * keeps its tab stop and refuses the press (aria-disabled), and the reason shows as a line of its own under the row
   * that describes it. Pass no `isDisabled` beside it. `isPending` wins: the reason is not shown while pending.
   */
  readonly disabledReason?: string
  /**
   * Called on each press `disabledReason` refuses. Given, it replaces Button's own answer ("Not yet:" on the reason and
   * its polite announcement): the caller owns the answer to a refused press and must still say why, visibly and to
   * assistive technology, as TypedConfirm does with its alert. Never use it to make a refusal silent.
   */
  readonly onRefusedPress?: () => void
  /** A ref to the button element. Not set when it is a link. */
  readonly ref?: Ref<HTMLButtonElement>
}

export function buttonClass(variant: ButtonVariant, size: ButtonSize, fullWidth = false): string {
  return cx(styles.button, styles[variant], size === 'sm' && styles.sm, fullWidth && styles.full)
}

// A refused press runs none of the caller's press handlers (React Aria drops them the same way while pending): every
// on* prop goes except focus, blur, hover and pointer or mouse enter and leave, which a tooltip or overlay still needs.
const KEPT_WHILE_REFUSED = /Focus|Blur|Hover|Pointer(Enter|Leave|Over|Out)|Mouse(Enter|Leave|Over|Out)/

function withoutPressHandlers<P extends object>(props: P): P {
  const kept: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on') && !KEPT_WHILE_REFUSED.test(key)) continue
    kept[key] = value
  }
  return kept as P
}

export function Button({ variant = 'secondary', size = 'md', icon, detail, lineClamp, iconEnd, children, href, target, rel, download, fullWidth, testId, ref, disabledReason, onRefusedPress, ...props }: ButtonProps) {
  // A pending Button that is announced and then goes away leaves React Aria's message naming nothing: drop it.
  useEffect(() => {
    watchAnnouncements()
    return dropDanglingAnnouncements
  }, [])
  const reasonId = useId()
  // Refused: a reason holds and nothing is in flight (pending wins, and its reason is not shown).
  const refused = Boolean(disabledReason) && !props.isPending
  // After a refused press the reason says "Not yet:" until it is met; `refusals` renews the polite announcement.
  const [refusals, setRefusals] = useState(0)
  if (!refused && refusals > 0) setRefusals(0)
  const answered = refused && refusals > 0 && onRefusedPress === undefined
  function refuse(): void {
    if (onRefusedPress) onRefusedPress()
    else setRefusals((n) => n + 1)
  }
  // A link swaps element when its reason comes or goes (a span role=link while refused, an <a href> once it can be
  // followed), so React replaces the node. If the old one held focus, the new one takes it (2.4.3): the old node is
  // still in the document when React detaches its ref, so focus is read there, and handed over after the commit.
  const linkNode = useRef<HTMLElement | null>(null)
  const handFocusOver = useRef(false)
  const linkRef = (node: HTMLAnchorElement | null): void => {
    const previous = linkNode.current
    if (node === null && previous !== null && previous.ownerDocument.activeElement === previous) handFocusOver.current = true
    linkNode.current = node
  }
  useLayoutEffect(() => {
    if (!handFocusOver.current) return
    handFocusOver.current = false
    const next = linkNode.current
    const active = next?.ownerDocument.activeElement
    if (next && (active === null || active === undefined || active === next.ownerDocument.body)) next.focus()
  })
  const describedBy = [props['aria-describedby'], refused ? reasonId : undefined].filter(Boolean).join(' ') || undefined
  const state = dataStateFrom({ isPending: props.isPending, isDisabled: props.isDisabled || refused })
  const className = cx(buttonClass(variant, size, fullWidth), lineClamp !== undefined ? styles.clamp : (hasLongWord(children) || hasLongWord(detail)) && styles.longWord)
  const hasDetail = detail !== undefined && detail !== null
  const ring = <WaitingRing className={styles.waiting} />
  const content = (
    <>
      {icon ? (
        <span className={cx(styles.icon, props.isPending && styles.iconWaiting)}>
          {icon}
          {props.isPending ? ring : null}
        </span>
      ) : props.isPending ? (
        ring
      ) : null}
      <span className={styles.label}>
        {children}
        {hasDetail ? <span className={styles.separator}>,</span> : null}
      </span>
      {hasDetail ? ' ' : null}
      {hasDetail ? (
        <span className={styles.detail} data-testid={tid(testId, 'detail')}>
          {detail}
        </span>
      ) : null}
      {iconEnd ? (
        <span className={styles.icon} aria-hidden="true" data-testid={tid(testId, 'icon-end')}>
          {iconEnd}
        </span>
      ) : null}
    </>
  )
  // A line of its own under the row (Button.module.css), right after its button in the DOM, so it is read there. The
  // live region sits beside the words, not in them, so the description does not say them twice.
  const reason = refused ? (
    <span className={styles.reasonLine}>
      <span id={reasonId} className={styles.reason} data-attention={answered || undefined} data-testid={tid(testId, 'reason')}>
        {answered ? 'Not yet: ' : null}
        {disabledReason}
      </span>
      <span role="status" aria-live="polite" className="by-visually-hidden">
        {answered ? <span key={refusals}>{`Not yet: ${disabledReason ?? ''}`}</span> : null}
      </span>
    </span>
  ) : null
  if (href !== undefined) {
    const blocked = Boolean(props.isDisabled || props.isPending)
    return (
      <>
        <AriaLink
          ref={linkRef}
          // Refused, it has no href (React Aria renders <span role="link">, kept in the tab order): it cannot be
          // followed, opened in a new tab or copied as a link until the reason is met.
          href={refused ? undefined : href}
          target={refused ? undefined : target}
          rel={refused ? undefined : rel}
          download={refused ? undefined : download}
          id={props.id}
          isDisabled={blocked}
          onPress={refused ? refuse : props.onPress}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={describedBy}
          aria-current={props['aria-current']}
          aria-disabled={props.isPending ? true : undefined}
          // React Aria's Link passes no aria-disabled through: a refused link says it on the span it renders.
          render={refused ? (domProps) => <span {...domProps} aria-disabled="true" /> : undefined}
          className={className}
          data-testid={tid(testId)}
          data-state={state}
          data-variant={variant} data-line-clamp={lineClamp}
        >
          {content}
        </AriaLink>
        {reason}
      </>
    )
  }
  // One tree whether refused or not, so the same button element (and its focus) stays when the reason is met. Refused,
  // aria-disabled keeps the tab stop (React Aria passes it through and still presses); Button refuses the press itself,
  // and a submit button becomes type=button so neither a press nor Enter in a field submits its form.
  const buttonProps = refused ? { ...withoutPressHandlers(props), onPress: refuse, type: 'button' as const, 'aria-disabled': true, 'aria-describedby': describedBy } : props
  return (
    <>
      <AriaButton {...buttonProps} ref={ref} className={className} data-testid={tid(testId)} data-state={state} data-variant={variant} data-line-clamp={lineClamp}>
        {content}
      </AriaButton>
      {reason}
    </>
  )
}
