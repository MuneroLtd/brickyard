'use client'
// Widget: one panel of a user-designable page (P61). Not a new family of components: a Card frame (title, sub-line,
// actions) around existing components, with the states every data panel needs: loading (skeleton, aria-busy),
// empty (EmptyState) and error (EmptyState error, with Try again). Inside a WidgetGrid it takes its test id from the
// cell and, while the page is edited, shows the grid's move/arrange/remove controls in its header.
import type { ReactNode } from 'react'
import { Card } from '../Card/Card'
import { EmptyState, type LoadError } from '../EmptyState/EmptyState'
import { useFailedAttempts } from '../EmptyState/useFailedAttempts'
import { Skeleton } from '../Skeleton/Skeleton'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import { useWidgetFrame } from './context'
import styles from './Widget.module.css'

export type WidgetState = 'ready' | 'loading' | 'empty' | 'error'

/** What the error state says: the same shape as a list's `error`. */
export type WidgetError = LoadError

export interface WidgetProps extends TestIdProps {
  /** The widget's name, its heading ("Orders"). */
  readonly title: string
  /** The mono sub-line: scope or count ("3 waiting"). */
  readonly sub?: ReactNode
  /** Header actions (quiet Buttons, a Link). Replaced by the edit controls while the page is edited. */
  readonly actions?: ReactNode
  /** What the body shows: its children, or its loading, empty or error state. @default ready */
  readonly state?: WidgetState
  /** Empty state: its bold line. @default Nothing here yet */
  readonly emptyTitle?: string
  /** Empty state: why, and what fills it. */
  readonly emptyText?: ReactNode
  /** Error state details. */
  readonly error?: WidgetError
  /** Body runs to the edges (a RowList or Table inside). @default false */
  readonly flush?: boolean
  /** The level of its heading. @default 2 */
  readonly headingLevel?: 2 | 3
  /** The body, shown when `state` is ready. */
  readonly children?: ReactNode
}

export function Widget({ title, sub, actions, state = 'ready', emptyTitle = 'Nothing here yet', emptyText, error, flush = false, headingLevel = 2, testId, children }: WidgetProps) {
  const frame = useWidgetFrame()
  const attempt = useFailedAttempts(error?.isRetrying ?? false)
  const cardTestId = testId ?? tid(frame?.testId, 'card')
  const headerActions = frame?.isEditing ? frame.editControls : actions
  let body: ReactNode
  if (state === 'loading') body = <Skeleton variant="text" lines={3} label={`Loading ${title}`} testId={tid(cardTestId, 'skeleton')} />
  else if (state === 'empty') body = <EmptyState title={emptyTitle} testId={tid(cardTestId, 'empty')}>{emptyText}</EmptyState>
  else if (state === 'error') {
    body = (
      <EmptyState variant="error" title={error?.title ?? "Couldn't load this"} traceId={error?.traceId} onRetry={error?.onRetry} isRetrying={error?.isRetrying} attempt={attempt} testId={tid(cardTestId, 'error')}>
        {error?.reason}
      </EmptyState>
    )
  } else body = children
  const flushBody = flush && state === 'ready'
  return (
    <div className={styles.widget} data-state={dataStateFrom({ isLoading: state === 'loading', isInvalid: state === 'error', isEmpty: state === 'empty' })} data-editing={frame?.isEditing || undefined}>
      <Card title={title} sub={sub} actions={headerActions} headingLevel={headingLevel} padding={flushBody ? 'none' : 'md'} isBusy={state === 'loading'} testId={cardTestId}>
        {body}
      </Card>
    </div>
  )
}
