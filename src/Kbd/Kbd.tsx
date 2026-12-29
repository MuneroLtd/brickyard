// Kbd: a keyboard key named in help text. A combination is a `kbd` of `kbd`s joined by
// "+", the HTML way to mark up a key combination. Only name keys that work on the screen where they are shown.
import { Fragment } from 'react'
import { hasLongWord } from '../internal/wholeWords'
import { cx, tid, type TestIdProps } from '../utils'
import styles from './Kbd.module.css'

export interface KbdProps extends TestIdProps {
  /** One key ("/", "Esc", "M") or a combination (["Ctrl", "K"]). */
  readonly keys: string | readonly string[]
}

/** A key's name stays on one line beside other content; one too long for a phone breaks. */
const keyClass = (name: string) => cx(styles.key, !hasLongWord(name) && styles.whole)

export function Kbd({ keys, testId }: KbdProps) {
  if (typeof keys === 'string') {
    return (
      <kbd className={keyClass(keys)} data-testid={tid(testId)} data-state="idle">
        {keys}
      </kbd>
    )
  }
  return (
    <kbd className={styles.combo} data-testid={tid(testId)} data-state="idle">
      {keys.map((k, i) => (
        <Fragment key={k}>
          {i > 0 ? <span className={styles.plus}>+</span> : null}
          <kbd className={keyClass(k)}>{k}</kbd>
        </Fragment>
      ))}
    </kbd>
  )
}
