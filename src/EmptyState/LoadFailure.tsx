'use client'
// LoadFailure: a failed load inside a list (the `error` of RowList, Table, ChapterList and StepList). EmptyState's error
// (the alert icon, what failed, why, Try again), told by the list round it whether a load is running and which test ID
// it has. The app passes it in, so a list whose app never shows a failure carries no Button. While a retry runs the
// failure stays put with its button waiting, so focus is not lost.
import { type ReactNode, useContext } from 'react'
import { LoadFailurePlace } from '../internal/loadFailurePlace'
import { tid } from '../utils'
import { EmptyState } from './EmptyState'
import { useFailedAttempts } from './useFailedAttempts'

export interface LoadFailureProps {
  /** What failed, in words: "The orders could not be loaded." @default Couldn't load this */
  readonly title?: string
  /** Why, and what to do. */
  readonly children?: ReactNode
  /** Shown in mono, so it can be quoted in a report. */
  readonly traceId?: string
  /** Shows Try again. It waits while the list's `isBusy` is set. */
  readonly onRetry?: () => void
  /** The words on the retry button. @default Try again */
  readonly retryLabel?: string
}

export function LoadFailure({ title = "Couldn't load this", children, traceId, onRetry, retryLabel }: LoadFailureProps) {
  const { isBusy, testId } = useContext(LoadFailurePlace)
  const attempt = useFailedAttempts(isBusy)
  return (
    <EmptyState variant="error" title={title} traceId={traceId} onRetry={onRetry} retryLabel={retryLabel} isRetrying={isBusy} attempt={attempt} testId={tid(testId, 'error')}>
      {children}
    </EmptyState>
  )
}
