'use client'
// Select: one choice from a list too long for a segmented RadioGroup (RAC Select + Popover +
// ListBox, the listbox pattern). The button shows the choice or "Choose…"; the list opens below it, each option 44 px,
// the chosen one with a bar, a tint and a check. Read-only, there is no button and no list: the choice is a
// read-only text box, because a button that opens nothing would promise a list. Five or fewer short choices are a RadioGroup `segmented`.
import { type ReactNode, useId } from 'react'
import {
  Button as AriaButton,
  ButtonContext,
  LabelContext,
  Popover,
  Select as AriaSelect,
  type SelectProps as AriaSelectProps,
  SelectValue,
  useSlottedContext,
} from 'react-aria-components'
import { ChevronDownIcon } from '../internal/icons'
import { type ErrorMessage, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f } from '../internal/FieldParts'
import { OptionList, optionListStyles } from '../internal/OptionList'
import { wholeWords } from '../internal/wholeWords'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import { useThemeAttributes } from '../Theme/context'
import styles from './Select.module.css'

export interface SelectOption<K extends string = string> {
  readonly id: K
  readonly label: string
  /** A second line under the option. */
  readonly description?: ReactNode
  readonly isDisabled?: boolean
}

export interface SelectProps<K extends string = string>
  extends Omit<AriaSelectProps<SelectOption<K>, 'single'>, 'className' | 'style' | 'children' | 'items' | 'selectionMode' | 'value' | 'defaultValue' | 'onChange'>,
    TestIdProps {
  /** The visible label. */
  readonly label: string
  /** The choices, in order. */
  readonly options: readonly SelectOption<K>[]
  /** The chosen option's id (controlled). */
  readonly value?: K | null
  /** The id of the option chosen at first (uncontrolled). */
  readonly defaultValue?: K
  /** Called with the id of the option chosen. */
  readonly onChange?: (id: K) => void
  /** The hint, read with the button. */
  readonly description?: string
  /** The error in words: what to choose. A function gets React Aria's validation result. */
  readonly errorMessage?: ErrorMessage
  /** Shown before a choice is made. @default Choose… */
  readonly placeholder?: string
  /** Adds "(optional)" to the label of a field that is not required. */
  readonly markOptional?: boolean
  /** The choice can be read, reached and submitted, not changed: a read-only text box in place of the button. @default false */
  readonly isReadOnly?: boolean
  /** full: as wide as its container. m, l: a fixed width for short or longer options. @default full */
  readonly width?: 'full' | 'm' | 'l'
}

export function Select<K extends string = string>({ label, options, value, defaultValue, onChange, description, errorMessage, placeholder = 'Choose…', markOptional, isReadOnly = false, width = 'full', testId, ...props }: SelectProps<K>) {
  const buttonId = useId()
  const themeAttrs = useThemeAttributes()
  return (
    <AriaSelect
      {...props}
      {...(value !== undefined ? { value } : {})}
      {...(defaultValue !== undefined ? { defaultValue } : {})}
      onChange={(key) => {
        if (key !== null) onChange?.(String(key) as K)
      }}
      placeholder={placeholder}
      // A person cannot fill a read-only choice, so it never blocks a submit (as a native read-only input).
      isRequired={props.isRequired && !isReadOnly}
      className={f.contents}
    >
      {({ isInvalid, isDisabled }) => (
        <div className={cx(f.field, styles.field, wholeWords(label, placeholder, description, typeof errorMessage === 'function' ? undefined : errorMessage, ...options.map((o) => o.label)))} data-testid={tid(testId)} data-state={dataStateFrom({ isDisabled, isInvalid })} data-readonly={isReadOnly || undefined}>
          <FieldLabel markOptional={markOptional && !props.isRequired} isReadOnly={isReadOnly}>{label}</FieldLabel>
          <FieldDescription testId={testId}>{description}</FieldDescription>
          {isReadOnly ? (
            <ReadOnlyChoice id={buttonId} className={cx(f.box, styles.readOnly, width !== 'full' && f[`w-${width}`])} isInvalid={isInvalid} testId={tid(testId, 'value')} />
          ) : (
            <AriaButton id={buttonId} className={cx(f.box, styles.button, width !== 'full' && f[`w-${width}`])} data-invalid={isInvalid || undefined} data-testid={tid(testId, 'button')}>
              <Choice />
              <ChevronDownIcon size={18} className={styles.chevron} />
            </AriaButton>
          )}
          <FieldErrorText message={errorMessage} inputId={buttonId} name={props.name} testId={testId} />
          {/* Always here: React Aria reads the options from it. The key gives each mode its own open state. */}
          <Popover key={isReadOnly ? 'read-only' : 'editable'} {...(isReadOnly ? { isOpen: false } : {})} className={optionListStyles.popover} offset={4} {...themeAttrs}>
            <OptionList options={options} testId={testId} />
          </Popover>
        </div>
      )}
    </AriaSelect>
  )
}

/** The chosen option's label alone: by default React Aria repeats the option's whole content, its check slot and description too. */
function Choice() {
  return <SelectValue className={styles.value}>{({ isPlaceholder, selectedText, defaultChildren }) => (isPlaceholder ? defaultChildren : selectedText)}</SelectValue>
}

interface ReadOnlyChoiceProps {
  readonly id: string
  readonly className: string | undefined
  readonly isInvalid: boolean
  readonly testId: string | undefined
}

/**
 * A read-only choice: a box to read and focus, named by the label and described by the hint and the error. A div, not
 * an input, so a long label wraps.
 */
function ReadOnlyChoice({ id, className, isInvalid, testId }: ReadOnlyChoiceProps) {
  const label = useSlottedContext(LabelContext)
  const trigger = useSlottedContext(ButtonContext)
  return (
    <div
      id={id}
      role="textbox"
      aria-readonly="true"
      aria-labelledby={label?.id}
      aria-describedby={trigger?.['aria-describedby']}
      aria-invalid={isInvalid || undefined}
      tabIndex={0}
      className={className}
      data-readonly=""
      data-invalid={isInvalid || undefined}
      data-testid={testId}
    >
      <Choice />
    </div>
  )
}
