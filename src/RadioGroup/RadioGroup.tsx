'use client'
// RadioGroup: one of several options, in two shapes (APG Radio Group).
// - list: options one per line, each with an optional explanation: AI provider, purge scope. An option is named by
//   its label; its explanation sits under the label and describes it (RAC RadioField, RadioButton).
// - segmented: a few short options drawn as one segmented control:
//   theme, a source filter. Five or fewer short choices; more is a Select.
// React Aria gives the roles, arrow-key movement and aria-checked; the checked option carries its state in ARIA and
// in words, never only in colour. The group's description describes the group; React Aria's other group props
// (isReadOnly, validate, aria-describedby, …) pass through.
import { type ReactNode, useId } from 'react'
import { Label, Radio, RadioButton, RadioField, RadioGroup as AriaRadioGroup, type RadioGroupProps as AriaRadioGroupProps, Text } from 'react-aria-components'
import { FieldErrorText } from '../internal/FieldParts'
import { focusOnPress } from '../internal/focusOnPress'
import press from '../internal/pressInput.module.css'
import { ReadOnlyMark } from '../internal/ReadOnlyMark'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './RadioGroup.module.css'

const focusInput = focusOnPress()

export type RadioGroupVariant = 'list' | 'segmented'

export interface RadioOption<T extends string = string> {
  readonly value: T
  /** Words on the option (segmented: short). They alone name it. */
  readonly label: string
  /** list only: the explanation under the label, which describes the option (not part of its name). */
  readonly description?: ReactNode
  readonly isDisabled?: boolean
}

export interface RadioGroupProps<T extends string = string>
  extends Omit<
      AriaRadioGroupProps,
      'className' | 'style' | 'children' | 'render' | 'value' | 'defaultValue' | 'onChange' | 'orientation' | 'isDisabled' | 'isRequired' | 'isInvalid' | 'name'
    >,
    TestIdProps {
  /** The group's name: "Theme", "What to delete". Always given; hide it visually with labelVisibility="hidden". */
  readonly label: string
  /** hidden: the label is kept for assistive technology only. @default visible */
  readonly labelVisibility?: 'visible' | 'hidden'
  /** The choices, in order: each one's value, its label and, in a list, its explanation. */
  readonly options: readonly RadioOption<T>[]
  /** list: options with explanations. segmented: up to five short options as one control. @default list */
  readonly variant?: RadioGroupVariant
  /** The chosen option's value, when the app holds it. null: none is chosen. */
  readonly value?: T | null
  /** The option chosen at first, when the group holds its own value. */
  readonly defaultValue?: T
  /** Called with the new value when a person chooses an option. */
  readonly onChange?: (value: T) => void
  /** No option can be chosen. */
  readonly isDisabled?: boolean
  /** An option must be chosen: assistive technology announces it, and a form refuses a submit until one is. validationBehavior="aria" lets the submit through. */
  readonly isRequired?: boolean
  /** Hint under the label: what the choice affects. It describes the group. */
  readonly description?: ReactNode
  /** The error in words (shown when isInvalid, or when validate returns nothing of its own). */
  readonly errorMessage?: string
  /** The choice is not accepted: shows errorMessage and sets data-state to error. */
  readonly isInvalid?: boolean
  /** list only: one under another, or side by side. @default vertical */
  readonly orientation?: 'vertical' | 'horizontal'
  /** The name the value is submitted under in a form. */
  readonly name?: string
}

export function RadioGroup<T extends string = string>({
  label,
  labelVisibility = 'visible',
  options,
  variant = 'list',
  value,
  defaultValue,
  onChange,
  isDisabled,
  isRequired,
  description,
  errorMessage,
  isInvalid,
  orientation,
  name,
  testId,
  ...props
}: RadioGroupProps<T>) {
  const groupId = useId()
  return (
    <AriaRadioGroup
      {...props}
      id={props.id ?? groupId}
      className={cx(styles.group, styles[variant])}
      {...(value !== undefined ? { value } : {})}
      {...(defaultValue !== undefined ? { defaultValue } : {})}
      onChange={(next) => onChange?.(next as T)}
      isDisabled={isDisabled}
      isRequired={isRequired}
      isInvalid={isInvalid}
      orientation={variant === 'segmented' ? 'horizontal' : orientation}
      name={name}
      data-testid={tid(testId)}
      render={(domProps, state) => <div {...domProps} data-state={dataStateFrom({ isDisabled: state.isDisabled, isInvalid: state.isInvalid })} />}
    >
      <Label className={cx(styles.label, labelVisibility === 'hidden' && 'by-visually-hidden')}>
        {label}
        {props.isReadOnly ? <ReadOnlyMark /> : null}
      </Label>
      {description ? (
        <Text slot="description" className={styles.description} data-testid={tid(testId, 'description')}>
          {description}
        </Text>
      ) : null}
      <div className={styles.options}>
        {options.map((o) =>
          variant === 'segmented' ? (
            <Radio key={o.value} value={o.value} isDisabled={o.isDisabled} onPress={focusInput} className={cx(press.press, styles.option)} {...itemIds(testId, 'option', o.value)}>
              {o.label}
            </Radio>
          ) : (
            <RadioField key={o.value} value={o.value} isDisabled={o.isDisabled} onPress={focusInput} className={styles.option} {...itemIds(testId, 'option', o.value)}>
              <RadioButton className={cx(press.press, styles.radio)}>
                <span className={cx(press.mark, styles.circle)} aria-hidden="true" />
                <span className={cx(press.words, styles.optionLabel)}>{o.label}</span>
              </RadioButton>
              {o.description ? (
                <Text slot="description" className={styles.optionDescription}>
                  {o.description}
                </Text>
              ) : null}
            </RadioField>
          ),
        )}
      </div>
      <FieldErrorText message={errorMessage} inputId={props.id ?? groupId} name={name} testId={testId} />
    </AriaRadioGroup>
  )
}
