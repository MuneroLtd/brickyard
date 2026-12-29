'use client'
// What a list tells the failure an app hands it (LoadFailure): whether a load is running, and the list's own test ID.
import { createContext } from 'react'

export interface LoadFailurePlaceValue {
  /** A load is running: Try again waits. */
  readonly isBusy: boolean
  /** The list's test ID; the failure is its `error` part. */
  readonly testId: string | undefined
}

export const LoadFailurePlace = createContext<LoadFailurePlaceValue>({ isBusy: false, testId: undefined })
