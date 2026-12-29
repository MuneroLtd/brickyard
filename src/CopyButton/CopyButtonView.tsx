'use client'
// What CopyButton draws for each result: the button, and beside it the status region that says what happened. The copying
// itself is in CopyButton.tsx.
import { Button } from '../Button/Button'
import { Icon } from '../Icon/Icon'
import { IconButton } from '../IconButton/IconButton'
import { dataStateFrom, tid } from '../utils'
import styles from './CopyButton.module.css'

/** What the last press came to. `n` counts the presses, so the same words are read again. */
export interface CopyResult {
  readonly n: number
  readonly ok: boolean
}

interface ViewOptions {
  readonly label: string
  readonly showLabel: boolean
  readonly variant: 'secondary' | 'quiet'
  readonly result: CopyResult | null
  readonly copiedText: string
  readonly failedText: string
  readonly onPress?: () => void
  /** Focus has left the button, or the pointer has left while the button has no focus. */
  readonly onLeave?: () => void
  readonly testId: string | undefined
}

export function CopyButtonView({ label, showLabel, variant, result, copiedText, failedText, onPress, onLeave, testId }: ViewOptions) {
  const icon = <Icon name={result === null ? 'copy' : result.ok ? 'check' : 'alert'} size={showLabel ? 'xs' : 'sm'} />
  const buttonProps = { variant, icon, onPress, testId: tid(testId, 'button') }
  const leaveUnlessFocused = (within: HTMLElement) => {
    if (!within.contains(within.ownerDocument.activeElement)) onLeave?.()
  }
  return (
    <span
      className={styles.copy}
      // A window that loses focus blurs the button too, and leaves it the active element: the result waits for the person.
      onBlur={(e) => leaveUnlessFocused(e.currentTarget)}
      onPointerLeave={(e) => leaveUnlessFocused(e.currentTarget)}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isSuccess: result?.ok === true, isInvalid: result?.ok === false })}
    >
      {showLabel ? <Button {...buttonProps}>{label}</Button> : <IconButton {...buttonProps} label={label} />}
      <span role="status" className={styles.status} data-testid={tid(testId, 'status')}>
        {result === null ? null : (
          <span key={result.n} className={styles.message}>
            {result.ok ? copiedText : failedText}
          </span>
        )}
      </span>
    </span>
  )
}
