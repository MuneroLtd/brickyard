'use client'
// EmptyState: a place with nothing to show, or whose content failed to load (an empty place and a
// failed load share one structure; NN/g empty states, P19a). A bold first sentence saying so, a sentence saying why and what will
// fill it (or what failed and what to do), and at most one action. `error` adds the alert icon, the trace id and Try again, and is
// announced once (role="alert"), again on each new failed attempt (`attempt`). `empty` is not announced, unless it
// replaces results the user just asked for (a search, a filter): `announce` then says its first sentence politely
// (role="status"), from the same kind of region. Never "No data"; never shown while the content is still loading
// (that is Skeleton).
import { type ReactNode, useLayoutEffect, useState } from 'react'
import { Button } from '../Button/Button'
import { AlertIcon } from '../internal/icons'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './EmptyState.module.css'

export type EmptyStateVariant = 'empty' | 'error'

/** A failed load, as Widget takes it (`error`). A list takes a LoadFailure. */
export interface LoadError {
  /** What failed, in words: "The orders could not be loaded." @default Couldn't load this */
  readonly title?: string
  /** Why, and what to do. */
  readonly reason?: string
  /** Shown in mono, so it can be quoted in a report. */
  readonly traceId?: string
  /** Shows Try again. */
  readonly onRetry?: () => void
  /** The retry is in flight. */
  readonly isRetrying?: boolean
}

export interface EmptyStateProps extends TestIdProps {
  /** empty: nothing yet. error: the load failed, in place of the content. @default empty */
  readonly variant?: EmptyStateVariant
  /** The bold first sentence: "No orders yet." / "The orders could not be loaded." */
  readonly title: string
  /** Why, and what will fill it (empty); the reason and what to do (error). */
  readonly children?: ReactNode
  /** At most one action (a Button or Link), e.g. "Create the first order". */
  readonly action?: ReactNode
  /** error: the trace id, shown in mono so it can be quoted in a report. */
  readonly traceId?: string
  /** error: shows a Try again button. */
  readonly onRetry?: () => void
  /** error: the retry is in flight (Try again pending). */
  readonly isRetrying?: boolean
  /** error: increase on each failed attempt so the failure is announced again; with `announce`, on each new search that came back empty. */
  readonly attempt?: number
  /** empty: it replaces results the user just asked for (a search, a filter), so its first sentence is said politely (role="status"). error is always announced (role="alert"). */
  readonly announce?: boolean
  /** error: the words on the retry button. @default Try again */
  readonly retryLabel?: string
  /** compact: inside a card or a list. page: in place of a whole page's content. @default compact */
  readonly size?: 'compact' | 'page'
}

/** How long the live region stays empty before its words: long enough to be drawn. */
const EMPTY_FOR_MS = 100

export function EmptyState({ variant = 'empty', title, children, action, traceId, onRetry, isRetrying = false, attempt = 0, announce = false, retryLabel = 'Try again', size = 'compact', testId }: EmptyStateProps) {
  const error = variant === 'error'
  const live = error || announce
  const state = dataStateFrom({ isPending: error && isRetrying, isInvalid: error, isEmpty: true })
  // The live region (alert for error, status for an announced empty) mounts empty and is filled after mount (and again
  // on each new attempt), so it is announced; the visible card itself has no live role, so "Trying again…" is not
  // read out. A layout effect, because React draws what it sets before anything else runs: set in an effect, the emptying
  // could be drawn together with the filling, and a region that never changed is not announced. The words come back
  // after a tenth of a second, not after a frame: a browser may hold frames back, and the failure is said all the same.
  const [announced, setAnnounced] = useState('')
  useLayoutEffect(() => {
    if (!live) return
    setAnnounced('')
    const timer = setTimeout(() => setAnnounced(title), EMPTY_FOR_MS)
    return () => clearTimeout(timer)
  }, [live, title, attempt])
  return (
    <div className={cx(styles.empty, styles[size], error && styles.error)} data-testid={tid(testId)} data-state={state}>
      {live ? (
        <span role={error ? 'alert' : 'status'} className="by-visually-hidden" data-testid={tid(testId, 'announce')}>
          {announced}
        </span>
      ) : null}
      <p className={styles.title} data-testid={tid(testId, 'title')}>
        {error ? <AlertIcon size={18} className={styles.icon} /> : null}
        {title}
      </p>
      {children ? (
        <div className={styles.body} data-testid={tid(testId, 'body')}>
          {children}
        </div>
      ) : null}
      {error && traceId ? (
        <p className={styles.trace} data-testid={tid(testId, 'trace')}>
          Trace id <code>{traceId}</code>
        </p>
      ) : null}
      {error && onRetry ? (
        <div className={styles.actions}>
          <Button onPress={onRetry} isPending={isRetrying} testId={tid(testId, 'retry')}>
            {isRetrying ? 'Trying again…' : retryLabel}
          </Button>
        </div>
      ) : action ? (
        <div className={styles.actions} data-testid={tid(testId, 'action')}>
          {action}
        </div>
      ) : null}
    </div>
  )
}
