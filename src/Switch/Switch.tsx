'use client'
// Switch: a setting that acts at once (RAC Switch, the APG Switch pattern). The label says what
// is on. While the change is in flight it is pending: no second press, and "Saving…" is said in a polite status
// region that describes the switch. If it failed, the caller puts it back to its old state and passes `errorMessage`,
// which is announced from an alert region that is always in the page (and again when `errorKey` changes). Disabled
// comes with its reason in words. The thumb travels with motion-state; nothing else moves.
import { type ReactNode, useId } from 'react'
import { Switch as AriaSwitch, type SwitchProps as AriaSwitchProps } from 'react-aria-components'
import { focusOnPress } from '../internal/focusOnPress'
import { AlertIcon } from '../internal/icons'
import press from '../internal/pressInput.module.css'
import { ReadOnlyMark } from '../internal/ReadOnlyMark'
import { useGroupDisabled } from '../internal/groupDisabled'
import { wholeWords } from '../internal/wholeWords'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Switch.module.css'

export interface SwitchProps extends Omit<AriaSwitchProps, 'className' | 'style' | 'children'>, TestIdProps {
  /** What is on when it is on: "Send me a summary each morning". */
  readonly children: ReactNode
  /** A line under the label. */
  readonly description?: ReactNode
  /** The change is in flight: no second press, `pendingLabel` announced, data-state="pending". */
  readonly isPending?: boolean
  /** Said while pending. @default Saving… */
  readonly pendingLabel?: string
  /** Why the last change failed (the caller has put the switch back). Announced. */
  readonly errorMessage?: string
  /** Change it to announce the same error again after another failed attempt. */
  readonly errorKey?: string | number
  /** Why it is disabled, shown under it. */
  readonly disabledReason?: string
}

export function Switch({ children, description, isPending = false, pendingLabel = 'Saving…', errorMessage, errorKey, disabledReason, testId, ...props }: SwitchProps) {
  const noteId = useId()
  const groupDisabled = useGroupDisabled()
  const isDisabled = props.isDisabled || groupDisabled
  const state = dataStateFrom({ isPending, isDisabled, isInvalid: Boolean(errorMessage) })
  return (
    <div className={styles.wrap} data-testid={tid(testId)} data-state={state} data-readonly={props.isReadOnly || undefined}>
      <AriaSwitch {...props} isDisabled={isDisabled} onPress={focusOnPress(props.onPress)} isReadOnly={props.isReadOnly || isPending} aria-describedby={[noteId, props['aria-describedby']].filter(Boolean).join(' ')} className={cx(press.press, styles.switch)} data-testid={tid(testId, 'control')}>
        {({ isSelected }) => (
          <>
            <span className={cx(press.mark, styles.track, isSelected && styles.on)} aria-hidden="true">
              <span className={styles.thumb} />
            </span>
            <span className={cx(press.words, styles.label, wholeWords(children))}>
              {children}
              {props.isReadOnly ? <ReadOnlyMark /> : null}
            </span>
          </>
        )}
      </AriaSwitch>
      <span id={noteId} className={styles.notes}>
        {description && !errorMessage ? <span className={styles.description}>{description}</span> : null}
        {props.isDisabled && disabledReason ? (
          <span className={styles.description} data-testid={tid(testId, 'reason')}>
            {disabledReason}
          </span>
        ) : null}
        <span role="status" className={styles.description} data-testid={tid(testId, 'status')}>
          {isPending ? pendingLabel : null}
        </span>
        <span role="alert" className={styles.error} data-testid={tid(testId, 'error')}>
          {errorMessage ? (
            <span key={`${errorKey ?? ''}|${errorMessage}`} className={styles.errorText}>
              <AlertIcon size={16} />
              <span>{errorMessage}</span>
            </span>
          ) : null}
        </span>
      </span>
    </div>
  )
}
