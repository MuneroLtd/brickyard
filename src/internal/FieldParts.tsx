'use client'
// The label, hint and error every field shares, so they read and look the same everywhere (P13, P14).
import { createContext, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import { FieldError, FieldErrorContext, InputContext, Label, Text, useSlottedContext, type ValidationResult } from 'react-aria-components'
import { tid } from '../utils'
import styles from './field.module.css'
import { useFormAttempt, useFormErrorRegistry } from './formErrors'
import { AlertIcon } from './icons'
import { ReadOnlyMark } from './ReadOnlyMark'

export type ErrorMessage = string | ((validation: ValidationResult) => string)

/** The field's label. With a testId it is the field's `${testId}.label` part. A read-only field's carries the mark. */
export function FieldLabel({
  children,
  markOptional,
  hidden = false,
  isReadOnly = false,
  testId,
}: {
  readonly children: ReactNode
  readonly markOptional?: boolean | undefined
  readonly hidden?: boolean
  readonly isReadOnly?: boolean | undefined
  readonly testId?: string | undefined
}) {
  return (
    <Label className={hidden ? 'by-visually-hidden' : styles.label} data-testid={tid(testId, 'label')}>
      {children}
      {markOptional ? (
        <>
          {' '}
          <span className={styles.optional}>(optional)</span>
        </>
      ) : null}
      {isReadOnly ? <ReadOnlyMark /> : null}
    </Label>
  )
}

export function FieldDescription({ children, testId }: { readonly children?: ReactNode; readonly testId?: string | undefined }) {
  if (!children) return null
  return (
    <Text slot="description" className={styles.description} data-testid={tid(testId, 'description')}>
      {children}
    </Text>
  )
}

/** In a Form, the id SubmittedValidation gives the error it shows (it names it in the box's aria-describedby itself). */
const ShownErrorIdContext = createContext<string | null>(null)

/**
 * The error in words with an icon. While it shows, it registers with the Form around it, whose error summary lists it
 * as a link to its input (GOV.UK error summary pattern). `name` is the field's own: the Form says itself what the server
 * said about a name that no field has registered. `data-error-for` names that input for styles and tests.
 * Outside SubmittedValidation it is React Aria's FieldError, which React Aria names in the box's aria-describedby. Inside
 * it (a typed field in a Form) it shows what SubmittedValidation passes on, under the id SubmittedValidation names in
 * the box's aria-describedby: React Aria looks for its error element only when its own validation changes, and in a Form
 * the error shows at a submit attempt, which need not be one of those moments. An error with no words draws nothing: an
 * icon alone says neither what is wrong nor what to do, and the box already has its danger edge and aria-invalid.
 */
export function FieldErrorText({ message, inputId, name, testId }: { readonly message?: ErrorMessage | undefined; readonly inputId: string; readonly name?: string | undefined; readonly testId?: string | undefined }) {
  const ownId = useContext(ShownErrorIdContext)
  const shown = useContext(FieldErrorContext)
  if (!shown?.isInvalid || errorText(message, shown) === '') return null
  if (ownId === null) {
    return (
      <FieldError className={styles.error} data-testid={tid(testId, 'error')} data-error-for={inputId}>
        {(validation) => (
          <>
            <AlertIcon size={16} />
            <RegisteredError inputId={inputId} name={name} message={errorText(message, validation)} />
          </>
        )}
      </FieldError>
    )
  }
  return <ErrorWords id={ownId} message={errorText(message, shown)} inputId={inputId} name={name} testId={testId} />
}

/** An error in words with an icon, registered with the Form around it. Whoever draws it names its id in aria-describedby. */
export function ErrorWords({ id, message, inputId, name, testId }: { readonly id: string; readonly message: string; readonly inputId: string; readonly name?: string | undefined; readonly testId?: string | undefined }) {
  return (
    <span id={id} className={styles.error} data-testid={tid(testId, 'error')} data-error-for={inputId}>
      <AlertIcon size={16} />
      <RegisteredError inputId={inputId} name={name} message={message} />
    </span>
  )
}

const VALID: ValidationResult = {
  isInvalid: false,
  validationErrors: [],
  validationDetails: {
    badInput: false,
    customError: false,
    patternMismatch: false,
    rangeOverflow: false,
    rangeUnderflow: false,
    stepMismatch: false,
    tooLong: false,
    tooShort: false,
    typeMismatch: false,
    valueMissing: false,
    valid: true,
  },
}

const DETAILS = Object.keys(VALID.validationDetails) as (keyof ValidityState)[]

function sameValidation(a: ValidationResult, b: ValidationResult): boolean {
  if (a === b) return true
  return (
    a.isInvalid === b.isInvalid &&
    a.validationErrors.join('\n') === b.validationErrors.join('\n') &&
    DETAILS.every((key) => a.validationDetails[key] === b.validationDetails[key])
  )
}

export interface SubmittedValidationGate {
  /**
   * On the element around the box: once the person goes into the field after a submit attempt (focus, a pointer, a
   * key), what it shows is held until the next attempt. Not on input: a state update inside an input event makes
   * Chromium and WebKit drop the typed value (React restores the controlled box), and focus comes first anyway.
   */
  readonly rootProps: {
    readonly onPointerDownCapture?: (event: PointerEvent) => void
    readonly onKeyDownCapture?: (event: KeyboardEvent) => void
    readonly onFocusCapture?: (event: FocusEvent) => void
  }
  /**
   * On the box: aria-invalid as shown, where React Aria's own (its latest commit) says otherwise, and the shown error
   * added to what React Aria's aria-describedby names (the hint, a caller's own).
   */
  readonly inputProps: { readonly 'aria-invalid'?: boolean; readonly 'aria-describedby'?: string }
}

interface Showing {
  readonly attempt: number | null
  /** Following React Aria's validation: from a submit attempt until the person next goes into the field. */
  readonly following: boolean
  readonly validation: ValidationResult
}

/**
 * Errors on submit (GOV.UK validation pattern: validate when the user submits, not as they type or leave a
 * field). In a Brickyard Form a typed field shows or clears its error only on a submit attempt, never on blur, so
 * nothing below the field moves under a pointer between pressing on the field and pressing Save. React Aria commits a
 * field's validation when its value is committed (on blur) and when the form is submitted (its Forms guide); this
 * passes on React Aria's validation from each submit attempt (the Form's FormAttemptContext) until the person next
 * goes into the field (focus, a pointer, a key), then holds what it showed until the next attempt. A shown error does
 * not change while typing either. React Aria's validation still decides whether the form submits. Outside a Form it
 * passes React Aria's validation on unchanged. Its children get the validation to show and the props that apply it.
 */
export function SubmittedValidation({ children }: { readonly children: (shown: ValidationResult, gate: SubmittedValidationGate) => ReactNode }) {
  const live = useContext(FieldErrorContext) ?? VALID
  const box = useSlottedContext(InputContext)
  const errorId = useId()
  const attempt = useFormAttempt()
  const [showing, setShowing] = useState<Showing>(() => ({ attempt, following: true, validation: live }))
  let now = showing
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes"): a new attempt follows React Aria
  // again, and while following, what shows is what React Aria says.
  if (showing.attempt !== attempt) now = { attempt, following: true, validation: live }
  else if (showing.following && !sameValidation(showing.validation, live)) now = { ...showing, validation: live }
  if (now !== showing) setShowing(now)
  if (attempt === null) return <>{children(live, { rootProps: {}, inputProps: {} })}</>
  const shown = now.validation
  const hold = () => setShowing((current) => (current.following ? { ...current, following: false } : current))
  const describedBy = [box?.['aria-describedby'], errorId].filter(Boolean).join(' ')
  const gate: SubmittedValidationGate = {
    rootProps: { onFocusCapture: hold, onPointerDownCapture: hold, onKeyDownCapture: hold },
    inputProps: {
      ...(shown.isInvalid === live.isInvalid ? {} : { 'aria-invalid': shown.isInvalid }),
      ...(shown.isInvalid ? { 'aria-describedby': describedBy } : {}),
    },
  }
  return (
    <FieldErrorContext.Provider value={shown}>
      <ShownErrorIdContext.Provider value={errorId}>{children(shown, gate)}</ShownErrorIdContext.Provider>
    </FieldErrorContext.Provider>
  )
}

/** The error's words, registered with the Form while they are on screen. */
function RegisteredError({ inputId, name, message }: { readonly inputId: string; readonly name: string | undefined; readonly message: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const registry = useFormErrorRegistry()
  useLayoutEffect(() => {
    const node = ref.current
    if (!registry || !node || message === '') return
    return registry.register({ inputId, name, message, node })
  }, [registry, inputId, name, message])
  return <span ref={ref}>{message}</span>
}

/**
 * Which words to show: a function decides itself; a fixed message covers the browser's own checks (required, too
 * short, pattern) and a manual isInvalid, while a server error or a validate() message is specific, so it wins.
 */
export function errorText(message: ErrorMessage | undefined, validation: ValidationResult): string {
  if (typeof message === 'function') return message(validation)
  const specific = validation.validationErrors.join(' ')
  const native = validation.validationDetails && !validation.validationDetails.valid && !validation.validationDetails.customError
  if (message && (native || !specific)) return message
  return specific || message || ''
}

export const fieldStyles: Readonly<Record<string, string>> = styles
