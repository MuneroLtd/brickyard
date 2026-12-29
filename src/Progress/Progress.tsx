'use client'
// Progress: how far an operation has got (RAC ProgressBar). Its value in words beside it
// ("42 % · 120 of 286 files"). Not for loading a page (that is Skeleton). Indeterminate is drawn hatched and static:
// nothing moves on its own (P33; WCAG 2.2.2). `status` says whether it is running, done or stopped part-way.
// aria-valuetext keeps the number when there is one: React Aria's valueLabel replaces the percentage for assistive
// tech, so the words are composed around it ("Done, 100%", "Stopped at 62%: the disk is full", "42%: 120 of 286 files").
import { Label, ProgressBar } from 'react-aria-components'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Progress.module.css'

export type ProgressStatus = 'running' | 'done' | 'stopped'

export interface ProgressProps extends TestIdProps {
  /** What is progressing: "Exporting the report". */
  readonly label: string
  /** 0–100 (or between minValue and maxValue). Omit for indeterminate. */
  readonly value?: number
  /** The value at the start of the task. @default 0 */
  readonly minValue?: number
  /** The value when the task is done. @default 100 */
  readonly maxValue?: number
  /** The value in words, beside the bar: "120 of 286 files". The percentage is added before it. */
  readonly valueText?: string
  /**
   * running, done, or stopped part-way (with the words saying why in valueText). aria-valuetext keeps the percentage:
   * "Done, 100%", "Stopped at 62%: the disk is full". @default running
   */
  readonly status?: ProgressStatus
}

const STATUS_WORDS: Record<ProgressStatus, string | null> = { running: null, done: 'Done', stopped: 'Stopped' }

/** What assistive tech reads: the status and the percentage, then the caller's words. Undefined leaves React Aria's own. */
function valueTextFor(status: ProgressStatus, percent: number | undefined, valueText: string | undefined): string | undefined {
  const value = percent === undefined ? undefined : `${String(percent)}%`
  const head = status === 'done' ? (value === undefined ? 'Done' : `Done, ${value}`) : status === 'stopped' ? (value === undefined ? 'Stopped' : `Stopped at ${value}`) : valueText === undefined ? undefined : value
  const said = [head, valueText].filter(Boolean).join(': ')
  return said === '' ? undefined : said
}

/** How far value is from minValue to maxValue, as a whole percentage from 0 to 100. */
function percentOf(value: number, minValue: number, maxValue: number): number {
  if (maxValue <= minValue) return 0
  return Math.round(Math.min(1, Math.max(0, (value - minValue) / (maxValue - minValue))) * 100)
}

export function Progress({ label, value, minValue = 0, maxValue = 100, valueText, status = 'running', testId }: ProgressProps) {
  const indeterminate = value === undefined
  const statusWord = STATUS_WORDS[status]
  const aria = valueTextFor(status, indeterminate ? undefined : percentOf(value, minValue, maxValue), valueText)
  return (
    <ProgressBar
      className={cx(styles.progress, styles[status])}
      {...(indeterminate ? { isIndeterminate: true } : { value, minValue, maxValue })}
      {...(aria ? { valueLabel: aria } : {})}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isPending: status === 'running', isSuccess: status === 'done', isInvalid: status === 'stopped' })}
      data-status={status}
    >
      {({ percentage }) => (
        <>
          <span className={styles.head}>
            <Label className={styles.label} data-testid={tid(testId, 'label')}>
              {label}
            </Label>
            <span className={styles.value} data-testid={tid(testId, 'value')}>
              {statusWord ? `${statusWord} · ` : ''}
              {indeterminate ? (valueText ?? 'Working…') : `${Math.round(percentage ?? 0)} %${valueText ? ` · ${valueText}` : ''}`}
            </span>
          </span>
          <span className={cx(styles.track, indeterminate && styles.indeterminate)} aria-hidden="true">
            {indeterminate ? null : <span className={styles.fill} style={{ transform: `scaleX(${(percentage ?? 0) / 100})` }} data-testid={tid(testId, 'fill')} />}
          </span>
        </>
      )}
    </ProgressBar>
  )
}
