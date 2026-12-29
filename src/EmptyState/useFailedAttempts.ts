'use client'
import { useState } from 'react'

/** Counts the retries that ended: while the failure still shows, each one failed again, so EmptyState says it again. */
export function useFailedAttempts(isRetrying: boolean): number {
  const [seen, setSeen] = useState({ isRetrying, attempt: 0 })
  if (seen.isRetrying !== isRetrying) setSeen({ isRetrying, attempt: isRetrying ? seen.attempt : seen.attempt + 1 })
  return seen.attempt
}
