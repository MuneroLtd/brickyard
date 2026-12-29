'use client'
// Where a list puts the failure its app hands it: with nothing on screen in place of the content; when a refresh fails,
// over what is there (`over`), in a danger strip.
import { type ReactNode, useMemo } from 'react'
import { LoadFailurePlace } from './loadFailurePlace'
import styles from './loading.module.css'

export interface FailureSlotProps {
  readonly isBusy: boolean
  readonly testId: string | undefined
  readonly over?: boolean
  readonly children: ReactNode
}

export function FailureSlot({ isBusy, testId, over = false, children }: FailureSlotProps) {
  const place = useMemo(() => ({ isBusy, testId }), [isBusy, testId])
  const failure = <LoadFailurePlace value={place}>{children}</LoadFailurePlace>
  return over ? <div className={styles.failedOver}>{failure}</div> : failure
}
