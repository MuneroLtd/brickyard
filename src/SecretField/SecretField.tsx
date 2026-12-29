'use client'
// SecretField: a masked box for a password or a key (RAC TextField), with a button that shows the value. The purpose
// sets autocomplete, so a password manager fills and saves the right thing. The value stays out of the markup: React
// writes a controlled input's value to its value attribute, where a stylesheet, a page snapshot or a session recorder
// can read it, so this one sets the box's value itself and React is never given it. There is no button to copy it.
import { type Ref, useEffect, useId, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { Button as AriaButton, Input, InputContext, TextField as AriaTextField, type TextFieldProps as AriaTextFieldProps, useSlottedContext } from 'react-aria-components'
import { type ErrorMessage, FieldDescription, FieldErrorText, FieldLabel, fieldStyles as f, SubmittedValidation, type SubmittedValidationGate } from '../internal/FieldParts'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './SecretField.module.css'

export type SecretPurpose = 'current-password' | 'new-password' | 'secret'

export interface SecretFieldProps
  extends Omit<AriaTextFieldProps, 'className' | 'style' | 'children' | 'type' | 'autoComplete' | 'autoCorrect' | 'spellCheck'>,
    TestIdProps {
  /** The visible label above the box: "Password", "API key". */
  readonly label: string
  /**
   * What the box takes. current-password: signing in. new-password: choosing one. secret: a key or a token. It sets
   * `autocomplete`, so a password manager fills and saves the right one; it is off for a secret.
   */
  readonly purpose: SecretPurpose
  /** The hint, under the label and before the box: the rules a new password must meet, or where to find the key. */
  readonly description?: string
  /** The error in words: what to type. A function gets React Aria's validation result. Never repeat the value in it. */
  readonly errorMessage?: ErrorMessage
  /** Offer the button that shows the value. By default a password has it and a `secret` does not. */
  readonly canReveal?: boolean
  /** The button's words while the value is hidden. By default "Show password", or "Show value" for a `secret`. */
  readonly revealLabel?: string
  /** The button's words while the value is shown. By default "Hide password", or "Hide value" for a `secret`. */
  readonly hideLabel?: string
  /** full: as wide as its container. m, l: a fixed width, to match the fields beside it. @default full */
  readonly width?: 'full' | 'm' | 'l'
  /** Adds "(optional)" to the label of a field that is not required. */
  readonly markOptional?: boolean
  /** A ref to the input. */
  readonly inputRef?: Ref<HTMLInputElement>
}

export function SecretField({
  label,
  purpose,
  description,
  errorMessage,
  canReveal = purpose !== 'secret',
  revealLabel = purpose === 'secret' ? 'Show value' : 'Show password',
  hideLabel = purpose === 'secret' ? 'Hide value' : 'Hide password',
  width = 'full',
  markOptional,
  inputRef,
  testId,
  value: controlled,
  defaultValue = '',
  onChange,
  ...props
}: SecretFieldProps) {
  const inputId = useId()
  const [own, setOwn] = useState(defaultValue)
  // Counts each change and each reset, so the box is set again when the value did not move: an app that refuses what
  // was typed keeps its value, and a reset empties the box.
  const [, settle] = useReducer((n: number) => n + 1, 0)
  const [isShown, setShown] = useState(false)
  const isRevealed = isShown && canReveal
  const change = (next: string) => {
    setOwn(next)
    settle()
    onChange?.(next)
  }
  return (
    <AriaTextField
      {...props}
      type={isRevealed ? 'text' : 'password'}
      autoComplete={purpose === 'secret' ? 'off' : purpose}
      autoCorrect="off"
      spellCheck="false"
      value={controlled ?? own}
      defaultValue={defaultValue}
      onChange={change}
      className={f.contents}
    >
      {({ isDisabled, isReadOnly }) => (
        <SubmittedValidation>
          {({ isInvalid }, gate) => (
            <div
              className={f.field}
              {...gate.rootProps}
              data-testid={tid(testId)}
              data-state={dataStateFrom({ isDisabled, isInvalid })}
              data-readonly={isReadOnly || undefined}
              data-revealed={isRevealed || undefined}
            >
              <FieldLabel markOptional={markOptional && !props.isRequired} isReadOnly={isReadOnly} testId={testId}>
                {label}
              </FieldLabel>
              <FieldDescription testId={testId}>{description}</FieldDescription>
              <div
                className={cx(f.group, styles.group, width !== 'full' && f[`w-${width}`])}
                data-disabled={isDisabled || undefined}
                data-invalid={isInvalid || undefined}
                data-readonly={isReadOnly || undefined}
              >
                <SecretInput
                  id={inputId}
                  inputProps={gate.inputProps}
                  inputRef={inputRef}
                  onEarlyValue={change}
                  onSubmitted={() => setShown(false)}
                  onReset={() => {
                    setShown(false)
                    settle()
                  }}
                  testId={tid(testId, 'input')}
                />
                {canReveal ? (
                  <AriaButton className={styles.reveal} isDisabled={isDisabled} onPress={() => setShown(!isRevealed)} data-testid={tid(testId, 'reveal')}>
                    {isRevealed ? hideLabel : revealLabel}
                  </AriaButton>
                ) : null}
              </div>
              <FieldErrorText message={errorMessage} inputId={inputId} name={props.name} testId={testId} />
            </div>
          )}
        </SubmittedValidation>
      )}
    </AriaTextField>
  )
}

interface SecretInputProps {
  readonly id: string
  readonly inputProps: SubmittedValidationGate['inputProps']
  readonly inputRef: Ref<HTMLInputElement> | undefined
  /** What was in the box before the page ran. */
  readonly onEarlyValue: (value: string) => void
  readonly onSubmitted: () => void
  readonly onReset: () => void
  readonly testId: string | undefined
}

/**
 * The box. React Aria hands it the value through InputContext; it is passed on without, and set on the element after
 * each render. The server's HTML has none either, so what a person or a password manager typed before the page ran is
 * taken as a change rather than written over.
 */
function SecretInput({ id, inputProps, inputRef, onEarlyValue, onSubmitted, onReset, testId }: SecretInputProps) {
  const { value: given, ...box } = useSlottedContext(InputContext) ?? {}
  const value = typeof given === 'string' ? given : ''
  const ref = useRef<HTMLInputElement>(null)
  useImperativeHandle(inputRef, () => ref.current as HTMLInputElement, [])

  const isEarly = useRef(true)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const typedEarly = isEarly.current && node.value !== ''
    isEarly.current = false
    if (node.value === value) return
    if (typedEarly) onEarlyValue(node.value)
    else node.value = value
  })

  // Submitted, it hides again: a browser offers what was typed in a plain text box to the next person. The browser
  // empties the box after the reset event, so it is filled again once that is done.
  const events = useRef({ onSubmitted, onReset })
  useLayoutEffect(() => {
    events.current = { onSubmitted, onReset }
  })
  useEffect(() => {
    const form = ref.current?.form
    if (!form) return undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const submitted = () => events.current.onSubmitted()
    const reset = () => {
      timer = setTimeout(() => events.current.onReset())
    }
    form.addEventListener('submit', submitted)
    form.addEventListener('reset', reset)
    return () => {
      clearTimeout(timer)
      form.removeEventListener('submit', submitted)
      form.removeEventListener('reset', reset)
    }
  }, [])

  return (
    <InputContext.Provider value={box}>
      <Input {...inputProps} id={id} ref={ref} autoCapitalize="none" data-testid={testId} />
    </InputContext.Provider>
  )
}
