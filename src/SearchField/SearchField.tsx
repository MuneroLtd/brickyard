'use client'
// SearchField: the one search field (RAC SearchField), inside a search landmark. Enter
// submits, Esc clears, the clear button is 44 px. `toolbar` hides the label visually (the search icon and the
// landmark carry it) and fits a top bar; `page` shows the label above it. One search landmark per page. The landmark is
// the root: it carries the test ID, and its data-state follows React Aria's validation. Read-only, it keeps its words
// and has no clear button.
import { type Ref, useId } from 'react'
import { Button as AriaButton, Input, SearchField as AriaSearchField, type SearchFieldProps as AriaSearchFieldProps } from 'react-aria-components'
import { CloseIcon, SearchIcon } from '../internal/icons'
import { type ErrorMessage, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation } from '../internal/FieldParts'
import { ReadOnlyMark } from '../internal/ReadOnlyMark'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './SearchField.module.css'

export type SearchFieldVariant = 'page' | 'toolbar'

export interface SearchFieldProps extends Omit<AriaSearchFieldProps, 'className' | 'style' | 'children'>, TestIdProps {
  /** The label: "Search articles". Visible on `page`, visually hidden on `toolbar`. */
  readonly label: string
  /** page: label above, full width. toolbar: label hidden, fits a top bar. @default page */
  readonly variant?: SearchFieldVariant
  /** The hint, read with the box. */
  readonly description?: string
  /** The error in words: what to type. A function gets React Aria's validation result. */
  readonly errorMessage?: ErrorMessage
  /** An example inside the empty box ("Title or author"). Never the label. */
  readonly placeholder?: string
  /** The clear button's name. @default Clear search */
  readonly clearLabel?: string
  /** The input element, for a caller that moves focus to it (an app-wide shortcut such as "/"). */
  readonly inputRef?: Ref<HTMLInputElement>
}

export function SearchField({ label, variant = 'page', description, errorMessage, placeholder, clearLabel = 'Clear search', inputRef, testId, ...props }: SearchFieldProps) {
  const inputId = useId()
  return (
    <AriaSearchField {...props} className={f.contents}>
      {({ isEmpty, isDisabled, isReadOnly }) => (
        <SubmittedValidation>
          {({ isInvalid }, gate) => (
            <div
              role="search"
              aria-label={label}
              className={cx(f.field, styles.landmark, styles[variant])}
              data-testid={tid(testId)}
              data-state={dataStateFrom({ isDisabled, isInvalid })}
              data-readonly={isReadOnly || undefined}
            >
              <FieldLabel hidden={variant === 'toolbar'} isReadOnly={isReadOnly && variant === 'page'} testId={testId}>
                {label}
              </FieldLabel>
              <FieldDescription testId={testId}>{description}</FieldDescription>
              <div
                className={cx(f.group, styles.group)}
                {...gate.rootProps}
                data-disabled={isDisabled || undefined}
                data-invalid={isInvalid || undefined}
                data-readonly={isReadOnly || undefined}
              >
                <SearchIcon size={18} className={styles.icon} />
                <Input {...gate.inputProps} id={inputId} ref={inputRef} placeholder={placeholder} enterKeyHint="search" data-testid={tid(testId, 'input')} />
                {/* The toolbar's label is hidden, so its read-only mark stands where the clear button would. */}
                {isReadOnly && variant === 'toolbar' ? (
                  <span className={styles.mark}>
                    <ReadOnlyMark />
                  </span>
                ) : null}
                {!isEmpty && !isReadOnly ? (
                  <AriaButton className={styles.clear} aria-label={clearLabel} data-testid={tid(testId, 'clear')}>
                    <CloseIcon size={16} />
                  </AriaButton>
                ) : null}
              </div>
              <FieldErrorText message={errorMessage} inputId={inputId} name={props.name} testId={testId} />
            </div>
          )}
        </SubmittedValidation>
      )}
    </AriaSearchField>
  )
}
