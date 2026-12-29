'use client'
// Checkbox and CheckboxGroup: on/off choices inside a form or a filter (RAC CheckboxField, CheckboxButton,
// CheckboxGroup; APG Checkbox). The box is 18 px inside a 44 px target that includes the label; checked is a selected
// fill with an on-selected tick; indeterminate a bar. The description sits under the label and describes the checkbox
// (it is not part of its name), as does the error: invalid is said in words under it (`errorMessage`), never only a
// red border. The root carries data-state (idle, error, disabled) and React Aria's data-selected and
// data-indeterminate. A setting that acts at once is a Switch, not a Checkbox.
import { type ReactNode, useContext, useId } from 'react'
import {
  CheckboxButton,
  CheckboxField,
  type CheckboxFieldProps,
  CheckboxGroup as AriaCheckboxGroup,
  CheckboxGroupStateContext,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
  type CheckboxProps as AriaCheckboxProps,
  Text,
} from 'react-aria-components'
import { focusOnPress } from '../internal/focusOnPress'
import { CheckIcon, MinusIcon } from '../internal/icons'
import press from '../internal/pressInput.module.css'
import { ReadOnlyMark } from '../internal/ReadOnlyMark'
import { type ErrorMessage, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f } from '../internal/FieldParts'
import { wholeWords } from '../internal/wholeWords'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Checkbox.module.css'

export interface CheckboxProps
  extends Omit<CheckboxFieldProps, 'className' | 'style' | 'children' | 'render'>,
    Pick<AriaCheckboxProps, 'onHoverStart' | 'onHoverEnd' | 'onHoverChange'>,
    TestIdProps {
  /** The label: what being checked means ("Show resolved notes"). It alone names the checkbox. */
  readonly children: ReactNode
  /** A line under the label that describes the checkbox (read after its name, not as part of it). */
  readonly description?: ReactNode
  /** What is wrong, in words, under the checkbox while it is invalid. Without it, the browser's or the server's own words show. */
  readonly errorMessage?: string
}

export function Checkbox({ children, description, errorMessage, testId, onHoverStart, onHoverEnd, onHoverChange, ...props }: CheckboxProps) {
  // The root's id: Form's error summary links here and focuses the checkbox inside.
  const ownId = useId()
  const fieldId = props.id ?? ownId
  const inGroup = useContext(CheckboxGroupStateContext) !== null
  return (
    <CheckboxField
      {...props}
      onPress={focusOnPress(props.onPress)}
      id={fieldId}
      className={styles.field}
      data-testid={tid(testId)}
      data-key={props.value}
      render={(domProps, { isDisabled, isInvalid }) => <div {...domProps} data-state={dataStateFrom({ isDisabled, isInvalid })} />}
    >
      <CheckboxButton className={cx(press.press, styles.checkbox)} onHoverStart={onHoverStart} onHoverEnd={onHoverEnd} onHoverChange={onHoverChange}>
        {({ isSelected, isIndeterminate }) => (
          <span className={styles.inner}>
            <span className={cx(press.mark, styles.box, (isSelected || isIndeterminate) && styles.on)} aria-hidden="true">
              {isIndeterminate ? <MinusIcon size={14} /> : isSelected ? <CheckIcon size={14} /> : null}
            </span>
            <span className={cx(press.words, styles.label, wholeWords(children))}>
              {children}
              {/* In a read-only group the group's label carries the mark, once. */}
              {props.isReadOnly ? <ReadOnlyMark /> : null}
            </span>
          </span>
        )}
      </CheckboxButton>
      {description ? (
        <Text slot="description" className={styles.description} data-testid={tid(testId, 'description')}>
          {description}
        </Text>
      ) : null}
      {/* In a group the group says what is wrong, once. */}
      {errorMessage || !inGroup ? <FieldErrorText message={errorMessage} inputId={fieldId} name={props.name} testId={testId} /> : null}
    </CheckboxField>
  )
}

export interface CheckboxGroupOption {
  readonly value: string
  readonly label: string
  /** Describes the option, under its label (not part of its name). */
  readonly description?: ReactNode
  readonly isDisabled?: boolean
}

export interface CheckboxGroupProps extends Omit<AriaCheckboxGroupProps, 'className' | 'style' | 'children'>, TestIdProps {
  /** The group's label: "Show notes that are". */
  readonly label: string
  /** The checkboxes, in order: each one's value, its label and, if it needs one, a description. */
  readonly options: readonly CheckboxGroupOption[]
  /** Hint under the label. It describes the group. */
  readonly description?: string
  /** The error in words, shown under the group while it is invalid. */
  readonly errorMessage?: ErrorMessage
  /** One under another, or side by side. @default vertical */
  readonly orientation?: 'vertical' | 'horizontal'
}

export function CheckboxGroup({ label, options, description, errorMessage, orientation = 'vertical', testId, ...props }: CheckboxGroupProps) {
  // The group's id: Form's error summary links here and focuses the first checkbox inside.
  const groupId = useId()
  return (
    <AriaCheckboxGroup {...props} id={groupId} className={f.contents}>
      {({ isInvalid, isDisabled, isReadOnly }) => (
        <div className={f.field} data-testid={tid(testId)} data-state={dataStateFrom({ isDisabled, isInvalid })} data-readonly={isReadOnly || undefined}>
          <FieldLabel isReadOnly={isReadOnly}>{label}</FieldLabel>
          <FieldDescription testId={testId}>{description}</FieldDescription>
          <div className={cx(styles.options, orientation === 'horizontal' && styles.horizontal)}>
            {options.map((o) => (
              <Checkbox key={o.value} value={o.value} isDisabled={o.isDisabled} description={o.description} testId={tid(testId, 'option')}>
                {o.label}
              </Checkbox>
            ))}
          </div>
          <FieldErrorText message={errorMessage} inputId={groupId} name={props.name} testId={testId} />
        </div>
      )}
    </AriaCheckboxGroup>
  )
}
