'use client'
// NumberField: a number with its unit beside it (RAC NumberField, the spinbutton pattern).
// The unit is text beside the box, not inside it, so it is read with the label (it is part of the accessible name);
// the range is said in words in the hint ("From 1 to 365 days."), its numbers formatted as the box formats them (the
// field's locale and formatOptions). React Aria parses locale input and steps with the arrow keys. A value outside the
// range is clamped on blur by default (commitBehavior "snap"); with commitBehavior "validate" it is refused instead:
// the box keeps what was typed and the error says the range in words. The root's data-state follows React Aria's
// validation, and data-readonly says it is read-only.
import { type Ref, useId } from 'react'
import { Group, Input, NumberField as AriaNumberField, type NumberFieldProps as AriaNumberFieldProps, useLocale } from 'react-aria-components'
import { type ErrorMessage, errorText, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation } from '../internal/FieldParts'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './NumberField.module.css'

export interface NumberFieldProps extends Omit<AriaNumberFieldProps, 'className' | 'style' | 'children' | 'commitBehavior'>, TestIdProps {
  /** The visible label. */
  readonly label: string
  /** The unit, shown beside the box and read with the label: "days", "%", "MHz". */
  readonly unit?: string
  /** The hint. When minValue/maxValue are set, the range in words is added after it. */
  readonly description?: string
  /** The error in words: what to type. A function gets React Aria's validation result. */
  readonly errorMessage?: ErrorMessage
  /** Adds "(optional)" to the label of a field that is not required. */
  readonly markOptional?: boolean
  /**
   * What leaving the box does to a value outside minValue to maxValue. snap: clamps it into the range (and onto the
   * step). validate: refuses it instead: the box keeps what was typed, it is invalid, and the error says the range in
   * words ("Enter a number from 0 to 100 %."). Outside a Form, pair validate with validationBehavior="aria" to show the
   * refusal as the box is left; in a Form it shows on a submit attempt (never on blur), and the submit is refused. @default snap
   */
  readonly commitBehavior?: 'snap' | 'validate'
  /** The input element, for a caller that moves focus to it. */
  readonly inputRef?: Ref<HTMLInputElement>
}

interface RangeWords {
  /** Said in the hint: "From 1 to 365 days." */
  readonly hint: string
  /** Said when a value outside the range is refused: "Enter a number from 1 to 365 days." */
  readonly refusal: string
}

function rangeWords(format: Intl.NumberFormat, min: number | undefined, max: number | undefined, unit: string | undefined): RangeWords | null {
  const u = unit ? ` ${unit}` : ''
  const from = min === undefined ? undefined : format.format(min)
  const to = max === undefined ? undefined : format.format(max)
  if (from !== undefined && to !== undefined) return { hint: `From ${from} to ${to}${u}.`, refusal: `Enter a number from ${from} to ${to}${u}.` }
  if (from !== undefined) return { hint: `${from}${u} or more.`, refusal: `Enter ${from}${u} or more.` }
  if (to !== undefined) return { hint: `Up to ${to}${u}.`, refusal: `Enter up to ${to}${u}.` }
  return null
}

export function NumberField({ label, unit, description, errorMessage, markOptional, commitBehavior = 'snap', inputRef, testId, ...props }: NumberFieldProps) {
  const inputId = useId()
  const unitId = useId()
  const { locale } = useLocale()
  const range = rangeWords(new Intl.NumberFormat(locale, props.formatOptions), props.minValue, props.maxValue, unit)
  const hint = [description, range?.hint].filter(Boolean).join(' ')
  // Refusing: a value outside the range is said with the range in words; the caller's function still decides, and any
  // other error (required, step, a server error) reads as on every field.
  const refusal = commitBehavior === 'validate' ? range?.refusal : undefined
  const message: ErrorMessage | undefined =
    refusal === undefined || typeof errorMessage === 'function'
      ? errorMessage
      : (validation) => (validation.validationDetails?.rangeOverflow || validation.validationDetails?.rangeUnderflow ? refusal : errorText(errorMessage, validation))
  return (
    <AriaNumberField {...props} commitBehavior={commitBehavior} aria-labelledby={unit ? unitId : undefined} className={f.contents}>
      {({ isDisabled, isReadOnly }) => (
        <SubmittedValidation>
          {({ isInvalid }, gate) => (
            <div className={f.field} {...gate.rootProps} data-testid={tid(testId)} data-state={dataStateFrom({ isDisabled, isInvalid })} data-readonly={isReadOnly || undefined}>
              <FieldLabel markOptional={markOptional && !props.isRequired} isReadOnly={isReadOnly}>{label}</FieldLabel>
              <FieldDescription testId={testId}>{hint || undefined}</FieldDescription>
              <Group className={styles.row}>
                <Input {...gate.inputProps} {...(props.form === undefined ? {} : { form: props.form })} id={inputId} ref={inputRef} className={cx(f.box, f.mono, styles.input)} data-testid={tid(testId, 'input')} />
                {unit ? (
                  <span id={unitId} className={styles.unit} data-testid={tid(testId, 'unit')}>
                    {unit}
                  </span>
                ) : null}
              </Group>
              <FieldErrorText message={message} inputId={inputId} name={props.name} testId={testId} />
            </div>
          )}
        </SubmittedValidation>
      )}
    </AriaNumberField>
  )
}
