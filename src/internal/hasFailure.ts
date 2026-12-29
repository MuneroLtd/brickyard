import type { ReactNode } from 'react'

/** Whether a list was handed a failure: `error={failed && <LoadFailure />}` hands it false, `error={message}` an empty text. */
export const hasFailure = (error: ReactNode): boolean => error !== undefined && error !== null && error !== '' && typeof error !== 'boolean'
