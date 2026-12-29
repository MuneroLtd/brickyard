'use client'
// Slider: a value set along a track (RAC Slider, the APG slider pattern): a volume, a threshold, a gain. The visible
// label names it; the value, with its unit, is the slider's <output>, tied to its thumb (`for`) and describing it, so
// the unit is heard as well as seen: the thumb's own value text is the number alone, because Intl, which React Aria
// formats it with, has no unit for dB or Hz. fractionDigits fixes the digits after the point in both. The output
// writes a negative value with the minus sign (−52 dB), never a hyphen. The arrow keys,
// Page Up and Down, Home and End move it (the slider's own keys; it binds none of its own); a click on the track sets
// it without dragging (WCAG 2.5.7). onChange follows every step; onChangeEnd fires once a drag or a key press ends,
// which is when a caller sends the change. The thumb is the 44 px target around a smaller knob, which grows while it
// is dragged (React Aria's data-dragging; dragging is not a data-state). A slider sets a value, so a second change
// replaces the first: it has no pending lock. Read-only, the thumb keeps its tab stop and its value and nothing
// moves it. Disabled, the row dims and its group root is aria-disabled, so the label
// and value read as an inactive control's.
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Label, Slider as AriaSlider, SliderOutput, SliderThumb, SliderTrack, useLocale } from 'react-aria-components'
import { ReadOnlyMark } from '../internal/ReadOnlyMark'
import { useGroupDisabled } from '../internal/groupDisabled'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Slider.module.css'

export interface SliderProps extends TestIdProps {
  /** The visible label, which names the slider: "Threshold". */
  readonly label: string
  /** The unit written after the value and read with it: "dB", "kHz", "%". */
  readonly unit?: string
  /** The value now (controlled); it snaps to the nearest step from minValue. */
  readonly value?: number
  /** The value it starts at (uncontrolled). */
  readonly defaultValue?: number
  /** The lowest value (Home). @default 0 */
  readonly minValue?: number
  /** The highest value (End). @default 100 */
  readonly maxValue?: number
  /** The step the arrow keys move by. @default 1 */
  readonly step?: number
  /** The digits after the point, the same in the output and the thumb's value text. @default 0 */
  readonly fractionDigits?: number
  /** Called with every new value while it moves. */
  readonly onChange?: (value: number) => void
  /** Called once when a drag, a track click or a key press ends, with the value it ended on: send the change here. */
  readonly onChangeEnd?: (value: number) => void
  /** The value cannot be changed now. */
  readonly isDisabled?: boolean
  /** The value can be read, reached and submitted, not changed. @default false */
  readonly isReadOnly?: boolean
  /** The name the value is submitted under in a form. */
  readonly name?: string
}

/** The minus sign (U+2212), written before a negative value in place of the hyphen-minus Intl gives. */
const MINUS_SIGN = '−'

/** The output's words: the digits fixed, a minus sign for a negative, the unit after it ("−52 dB", "12.5 kHz"). */
function valueWords(value: number, locale: string, fractionDigits: number, unit: string | undefined): string {
  const format = new Intl.NumberFormat(locale, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })
  // A value that rounds to zero is written 0, never −0.
  const rounded = Number(value.toFixed(fractionDigits)) || 0
  const digits = format
    .formatToParts(rounded)
    .map((part) => (part.type === 'minusSign' ? MINUS_SIGN : part.value))
    .join('')
  return unit ? digits + ' ' + unit : digits
}

export function Slider({ label, unit, fractionDigits = 0, minValue = 0, maxValue = 100, step = 1, isDisabled = false, isReadOnly = false, value, defaultValue, onChange, onChangeEnd, name, testId }: SliderProps) {
  const outputId = useId()
  const groupDisabled = useGroupDisabled()
  const off = isDisabled || groupDisabled
  const inputRef = useRef<HTMLInputElement>(null)
  // React Aria's slider has no read-only: it is held still by giving it its value and dropping what would change it.
  // So the value of an uncontrolled slider is kept here, and becoming read-only does not lose it.
  const [own, setOwn] = useState(defaultValue ?? minValue)
  const change = (next: number) => {
    if (isReadOnly) return
    setOwn(next)
    onChange?.(next)
  }
  // Nor does its thumb pass aria-readonly on, which the slider role allows (ARIA 1.2).
  useLayoutEffect(() => {
    if (isReadOnly) inputRef.current?.setAttribute('aria-readonly', 'true')
    else inputRef.current?.removeAttribute('aria-readonly')
  }, [isReadOnly])
  const { locale } = useLocale()
  return (
    <AriaSlider
      value={value ?? own}
      onChange={change}
      onChangeEnd={isReadOnly ? undefined : onChangeEnd}
      minValue={minValue}
      maxValue={maxValue}
      step={step}
      isDisabled={off}
      formatOptions={{ minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }}
      className={styles.slider}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isDisabled: off })}
      // Disabled, the group root is aria-disabled too, so the dimmed label and value are an inactive component's text
      // to AT and axe (WCAG 1.4.3 exempts it; ARIA 1.2 aria-disabled on a group covers its descendants). React Aria
      // marks the root data-disabled only and its filterDOMProps drops a plain aria-disabled prop, so it goes on here.
      render={(domProps) => <div {...domProps} aria-disabled={off || undefined} data-readonly={isReadOnly || undefined} />}
    >
      {({ state }) => {
        const words = valueWords(state.getThumbValue(0), locale, fractionDigits, unit)
        return (
          <>
            <Label className={styles.label} data-testid={tid(testId, 'label')}>
              {label}
              {isReadOnly ? <ReadOnlyMark /> : null}
            </Label>
            <SliderTrack className={styles.track} data-testid={tid(testId, 'track')}>
                <span className={styles.rail} aria-hidden="true">
                  <span className={styles.fill} style={{ transform: `scaleX(${state.getThumbPercent(0)})` }} data-testid={tid(testId, 'fill')} />
                </span>
                <SliderThumb className={styles.thumb} inputRef={inputRef} name={name} aria-describedby={outputId} data-testid={tid(testId, 'thumb')}>
                  <span className={styles.knob} data-knob="" />
                </SliderThumb>
              </SliderTrack>
            <SliderOutput className={styles.value} data-testid={tid(testId, 'value')}>
              <span id={outputId}>{words}</span>
            </SliderOutput>
          </>
        )
      }}
    </AriaSlider>
  )
}
