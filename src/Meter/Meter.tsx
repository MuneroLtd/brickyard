'use client'
// Meter: a level within a known range (RAC Meter, the APG meter pattern): storage used, a duty
// share against its cap, an audio level. The number is shown in mono beside the bar; an unknown level is said in
// words. Thresholds turn it warning or danger, and the words say so too (P32).
import { Label, Meter as AriaMeter } from 'react-aria-components'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Meter.module.css'

export interface MeterProps extends TestIdProps {
  /** What is measured: "Storage used". */
  readonly label: string
  /** The level, or null when unknown. */
  readonly value: number | null
  /** The value at the empty end of the bar. @default 0 */
  readonly minValue?: number
  /** The value at the full end of the bar. @default 100 */
  readonly maxValue?: number
  /** The level in words beside the bar: "18.2 of 40 GB". Defaults to the percentage. */
  readonly valueText?: string
  /**
   * From `warning` the meter is warning, from `danger` danger; the words for each level are added to the value so the
   * level is never colour alone (defaults "high" and "very high").
   */
  readonly thresholds?: { readonly warning?: number; readonly danger?: number; readonly warningText?: string; readonly dangerText?: string }
  /** Words for an unknown level. @default Unknown */
  readonly unknownText?: string
  /**
   * The fill moves to each new level at once, with no transition: for a level that updates many times a second (an
   * audio level), where easing would trail behind the value. @default false
   */
  readonly instant?: boolean
}

export function Meter({ label, value, minValue = 0, maxValue = 100, valueText, thresholds, unknownText = 'Unknown', instant = false, testId }: MeterProps) {
  const unknown = value === null
  const v = unknown ? minValue : value
  const tone = unknown ? 'unknown' : thresholds?.danger !== undefined && v >= thresholds.danger ? 'danger' : thresholds?.warning !== undefined && v >= thresholds.warning ? 'warning' : 'info'
  const level = tone === 'danger' ? (thresholds?.dangerText ?? 'very high') : tone === 'warning' ? (thresholds?.warningText ?? 'high') : null
  const words = (base: string) => (level ? `${base}, ${level}` : base)
  return (
    <AriaMeter
      className={cx(styles.meter, styles[tone], instant && styles.instant)}
      value={v}
      minValue={minValue}
      maxValue={maxValue}
      {...(unknown ? { valueLabel: unknownText } : valueText || level ? { valueLabel: words(valueText ?? `${Math.round(((v - minValue) / (maxValue - minValue)) * 100)} %`) } : {})}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isEmpty: unknown })}
      data-tone={tone}
      data-instant={instant ? 'true' : undefined}
    >
      {({ percentage }) => (
        <>
          <span className={styles.head}>
            <Label className={styles.label} data-testid={tid(testId, 'label')}>
              {label}
            </Label>
            <span className={styles.value} data-testid={tid(testId, 'value')}>
              {unknown ? unknownText : words(valueText ?? `${Math.round(percentage)} %`)}
            </span>
          </span>
          <span className={styles.track} aria-hidden="true">
            {unknown ? null : <span className={styles.fill} style={{ transform: `scaleX(${percentage / 100})` }} data-testid={tid(testId, 'fill')} />}
          </span>
        </>
      )}
    </AriaMeter>
  )
}
