'use client'
// TextField: a labelled text box with its hint and its error (RAC TextField; P13, P14, P15).
// The label is always visible above the box and placeholder is never the label; the hint sits between label and box;
// the error says what to type, with an icon, in words. `multiline` makes it a textarea, and `grows` lets its text size
// it (CSS field-sizing, no script; a browser without it keeps the box at `rows`); `mono` is for ids, codes and
// frequencies, which are not words, so the browser does not spell-check them; read-only is a quiet box with a
// padlock by the label, said on the root as data-readonly. React Aria's validation (isRequired, minLength, pattern,
// validate) and server errors from a Form (by `name`) both land in the same error slot, and the root's data-state
// follows them; in a Form the error shows and clears only on a submit attempt, never on blur (SubmittedValidation) (React Aria's root is display:contents; our inner wrapper carries the test ID and state).
import { type CSSProperties, type Ref, useId } from 'react'
import { Input, TextArea, TextField as AriaTextField, type TextFieldProps as AriaTextFieldProps } from 'react-aria-components'
import { type ErrorMessage, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation } from '../internal/FieldParts'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'

export type TextFieldVariant = 'text' | 'mono'
export type FieldWidth = 'full' | 'xs' | 's' | 'm' | 'l'

export interface TextFieldProps extends Omit<AriaTextFieldProps, 'className' | 'style' | 'children'>, TestIdProps {
  /** The visible label above the box. Required: placeholder is never the label. */
  readonly label: string
  /** The hint, under the label and before the box: the format, range or an example. Keep it short; no links. */
  readonly description?: string
  /** The error in words: what to type. A function gets React Aria's validation result. */
  readonly errorMessage?: ErrorMessage
  /** text: the body face. mono: ids, codes, frequencies (no spell check: they are not words). @default text */
  readonly variant?: TextFieldVariant
  /** A textarea for several lines (notes, descriptions). */
  readonly multiline?: boolean
  /** Visible rows when multiline: with `grows`, the rows it starts at. @default 4 */
  readonly rows?: number
  /** With `multiline`: the box grows with its text, from `rows` up to `maxRows`. For short answers in a long form. */
  readonly grows?: boolean
  /** With `grows`: the most rows the box shows, never fewer than `rows`. Longer text scrolls inside it. Without it the box has no limit. */
  readonly maxRows?: number
  /** How wide the box is, by what goes in it (P15): in the Munero theme xs shows 5 digits, s 11, m 25 and l 41. @default full */
  readonly width?: FieldWidth
  /** Adds "(optional)" to the label of a field that is not required (GOV.UK marks the optional ones). */
  readonly markOptional?: boolean
  /** An example inside the empty box. Never the label, never needed to understand the field. */
  readonly placeholder?: string
  /** A ref to the input, or to the textarea when it takes several lines. */
  readonly inputRef?: Ref<HTMLInputElement & HTMLTextAreaElement>
}

export function TextField({ label, description, errorMessage, variant = 'text', multiline = false, rows = 4, grows = false, maxRows, width = 'full', markOptional, placeholder, inputRef, testId, ...props }: TextFieldProps) {
  const inputId = useId()
  const mono = variant === 'mono'
  const box = cx(f.box, mono && f.mono, width !== 'full' && f[`w-${width}`])
  const growing = cx(box, f.grows, maxRows !== undefined && f.capped)
  const sizes = { '--field-rows': Math.max(1, rows), '--field-max-rows': maxRows === undefined ? undefined : Math.max(1, rows, maxRows) } as CSSProperties
  return (
    <AriaTextField {...props} className={f.contents}>
      {({ isDisabled, isReadOnly }) => (
        <SubmittedValidation>
          {({ isInvalid }, gate) => (
            <div className={f.field} {...gate.rootProps} data-testid={tid(testId)} data-state={dataStateFrom({ isDisabled, isInvalid })} data-readonly={isReadOnly || undefined}>
              <FieldLabel markOptional={markOptional && !props.isRequired} isReadOnly={isReadOnly}>{label}</FieldLabel>
              <FieldDescription testId={testId}>{description}</FieldDescription>
              {multiline ? (
                <TextArea {...gate.inputProps} id={inputId} ref={inputRef} rows={rows} placeholder={placeholder} spellCheck={mono ? false : undefined} className={grows ? growing : box} style={grows ? sizes : undefined} data-testid={tid(testId, 'input')} />
              ) : (
                <Input {...gate.inputProps} id={inputId} ref={inputRef} placeholder={placeholder} spellCheck={mono ? false : undefined} className={box} data-testid={tid(testId, 'input')} />
              )}
              <FieldErrorText message={errorMessage} inputId={inputId} name={props.name} testId={testId} />
            </div>
          )}
        </SubmittedValidation>
      )}
    </AriaTextField>
  )
}
