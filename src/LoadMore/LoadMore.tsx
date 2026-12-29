'use client'
// LoadMore: the foot of a list or Table that comes in pages: a Button that loads the next one, and what became of it.
// It loads only when pressed. Loading on scroll changes the page unasked and keeps its foot out of reach. New rows are
// announced as a count, never read out. When the last page is in, the end words take the button's place and, if it had
// it, its focus (WCAG 2.4.3). A failure is an element the app passes in, so an app that shows none carries none.
import { type FocusEvent, type ReactNode, useLayoutEffect, useRef } from 'react'
import { Button } from '../Button/Button'
import { FailureSlot } from '../internal/FailureSlot'
import { hasFailure } from '../internal/hasFailure'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './LoadMore.module.css'

export interface LoadMoreProps extends TestIdProps {
  /** The button's words, saying what comes: "Load older", "Show more orders". */
  readonly label: string
  /** Called when the button is pressed. Give this or `href`. */
  readonly onPress?: () => void
  /** The address of the next page, for a list the server draws: the button is then a link. */
  readonly href?: string
  /** A load is running: the button says `busyText`, keeps focus and refuses presses. @default false */
  readonly isBusy?: boolean
  /** The button's words while a load runs: "Loading older orders…". @default Loading… */
  readonly busyText?: string
  /** Whether there is another page. Once there is none, `endText` takes the button's place. @default true */
  readonly hasMore?: boolean
  /** What the foot says once everything is loaded: "No older orders." @default Nothing more to load. */
  readonly endText?: string
  /**
   * The load failed: a `<LoadFailure>` (from EmptyState), shown above the button. Leave out its `onRetry`: pressing the
   * button is trying again.
   */
  readonly error?: ReactNode
  /** What the last load brought, as a count: "20 more loaded." Announced politely when the load ends, never shown. */
  readonly announcement?: string
}

export function LoadMore({ label, onPress, href, isBusy = false, busyText = 'Loading…', hasMore = true, endText = 'Nothing more to load.', error, announcement, testId }: LoadMoreProps) {
  const failed = hasFailure(error)
  const root = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLParagraphElement>(null)
  // Whether focus is in here. What React removes gets no blur, so this still says yes when the focused control has
  // gone, and the foot then gives focus to what is there now.
  const holdsFocus = useRef(false)
  useLayoutEffect(() => {
    if (!holdsFocus.current || root.current?.contains(document.activeElement)) return
    if (document.activeElement !== null && document.activeElement !== document.body) {
      holdsFocus.current = false
      return
    }
    const next = end.current ?? row.current?.querySelector<HTMLElement>('button, a')
    next?.focus()
  })
  return (
    <div
      ref={root}
      className={styles.foot}
      onFocus={() => {
        holdsFocus.current = true
      }}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        holdsFocus.current = event.currentTarget.contains(event.relatedTarget)
      }}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isPending: isBusy, isInvalid: failed, isEmpty: !hasMore })}
    >
      {failed ? (
        <FailureSlot isBusy={isBusy} testId={testId}>
          {error}
        </FailureSlot>
      ) : null}
      {hasMore ? (
        <div ref={row} className={styles.row}>
          <Button {...(href === undefined ? {} : { href })} {...(onPress ? { onPress } : {})} isPending={isBusy} testId={tid(testId, 'button')}>
            {isBusy ? busyText : label}
          </Button>
        </div>
      ) : (
        <p ref={end} className={styles.end} tabIndex={-1} data-testid={tid(testId, 'end')}>
          {endText}
        </p>
      )}
      <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'status')}>
        {isBusy || failed ? null : announcement}
      </span>
    </div>
  )
}
