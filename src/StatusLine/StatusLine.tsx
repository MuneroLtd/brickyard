// StatusLine: what the last action did, in one line ("Note saved."), announced politely and kept until replaced
// (P17: no time limits, no interruptions; Toast is for work that ended after the person moved on). The role="status" region is
// always in the page, even when empty (visually hidden, never display:none), so the first message is announced. Each
// message is a new keyed child, so the same message again (`messageKey` changed) is read again.
import { CheckIcon } from '../internal/icons'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './StatusLine.module.css'

export type StatusLineVariant = 'plain' | 'card'
export type StatusLineTone = 'success' | 'neutral'

export interface StatusLineProps extends TestIdProps {
  /** What changed, in words: "Note saved." Never "Success". Null or empty clears it. */
  readonly message?: string | null
  /** Change it to announce the same message again (e.g. a counter or timestamp of the action). */
  readonly messageKey?: string | number
  /**
   * plain: a line of text. card: the line padded as a card's edge, for a card drawn without Card's `footer`. In Card's
   * `footer` use plain: the footer already pads its row. @default plain
   */
  readonly variant?: StatusLineVariant
  /** success shows a check in the success colour before the words. @default success */
  readonly tone?: StatusLineTone
}

export function StatusLine({ message, messageKey, variant = 'plain', tone = 'success', testId }: StatusLineProps) {
  const has = Boolean(message)
  return (
    <div role="status" className={cx(styles.status, styles[variant], !has && styles.empty)} data-testid={tid(testId)} data-state={dataStateFrom({ isSuccess: has, isEmpty: !has })}>
      {has ? (
        <span key={`${messageKey ?? ''}|${message}`} className={styles.message} data-testid={tid(testId, 'message')}>
          {tone === 'success' ? (
            <span className={styles.icon}>
              <CheckIcon size={16} />
            </span>
          ) : null}
          {message}
        </span>
      ) : null}
    </div>
  )
}
