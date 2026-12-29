'use client'
// FieldGroup: several boxes that answer one question, under one legend (WCAG 1.3.1, 3.3.2): an address, a from and a to,
// a width and a height. A native fieldset and legend, so assistive technology says the question with the first box.
// Each box keeps its own label, hint and error. An error about the boxes together ("The end is before the start") is
// the group's: it shows under them, describes the group, and a Form's error summary links it to the first box.
//
// In a Form it takes its error from `validationErrors` by `name`, as a field does, and lets go of it as a field does: at
// the first submit attempt after something in the group has changed. A fieldset has no value, so `name` submits nothing.
//
// Disabled: the native attribute stops every control inside, plain HTML ones too; React Aria's contexts and
// GroupDisabledContext tell Brickyard's fields, so each one looks and reports disabled as if it were set on it. A group
// inside a disabled one is disabled with it, as the browser has it.
import { type Context, type ContextType, type ReactNode, type RefObject, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  CheckboxFieldContext,
  CheckboxGroupContext,
  FormValidationContext,
  NumberFieldContext,
  Provider,
  RadioGroupContext,
  SearchFieldContext,
  SelectContext,
  SwitchContext,
  TextFieldContext,
} from 'react-aria-components'
import { ErrorWords } from '../internal/FieldParts'
import { useFormAttempt } from '../internal/formErrors'
import { GroupDisabledContext, useGroupDisabled } from '../internal/groupDisabled'
import { useOnFormReset } from '../internal/useOnFormReset'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './FieldGroup.module.css'

export type FieldGroupLayout = 'stack' | 'row'

export interface FieldGroupProps extends TestIdProps {
  /** The question the boxes answer together, as the group's legend. Each box still has its own label. */
  readonly label: string
  /** The hint, under the legend: what is asked for, or an example. */
  readonly description?: ReactNode
  /** What is wrong with the boxes together, in words. Shown while it is set. An error about one box goes on that box. */
  readonly errorMessage?: string | undefined
  /** The group's key in a Form's `validationErrors`; that message replaces `errorMessage`. Nothing is submitted under it. */
  readonly name?: string
  /** No box in the group can be used, and none is submitted. */
  readonly isDisabled?: boolean
  /** stack: one box under another. row: side by side, wrapping where they do not fit. @default stack */
  readonly layout?: FieldGroupLayout
  /** The boxes: TextField, NumberField, Select and the other fields. */
  readonly children: ReactNode
}

interface Slotted {
  readonly slots?: Record<string | symbol, object>
}

/** What this context says around the group, with isDisabled added when the group is off; for each slot, where it has them. */
function usePassedOn<T extends object>(context: Context<T | null | undefined>, off: boolean): [Context<T | null | undefined>, T | null | undefined] {
  const inherited = useContext(context)
  if (!off) return [context, inherited]
  const slots = (inherited as Slotted | null | undefined)?.slots
  const value = slots
    ? { ...inherited, slots: Object.fromEntries(Reflect.ownKeys(slots).map((key) => [key, { ...slots[key], isDisabled: true }])) }
    : { ...inherited, isDisabled: true }
  return [context, value as T]
}

/** One tree whether the group is off or not, so turning it off and on keeps the boxes and what is in them. */
function Boxes({ off, children }: { readonly off: boolean; readonly children: ReactNode }) {
  return (
    <GroupDisabledContext.Provider value={off}>
      <Provider
        values={[
          usePassedOn(CheckboxFieldContext, off),
          usePassedOn(CheckboxGroupContext, off),
          usePassedOn(NumberFieldContext, off),
          usePassedOn(RadioGroupContext, off),
          usePassedOn(SearchFieldContext, off),
          usePassedOn(SelectContext, off),
          usePassedOn(SwitchContext, off),
          usePassedOn(TextFieldContext, off),
        ]}
      >
        {children}
      </Provider>
    </GroupDisabledContext.Provider>
  )
}

interface Heard {
  readonly errors: ContextType<typeof FormValidationContext>
  /** Answered: something in the group has changed since, or the form was reset. */
  readonly gone: boolean
}

/** What is in the group's controls, to tell whether any has changed. Read, not listened for: a stepper or a list changes its box with no input event. */
function contentOf(fieldset: HTMLFieldSetElement | null): string {
  const each = [...(fieldset?.elements ?? [])].map((el) => {
    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) return el.checked
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement ? el.value : null
  })
  return JSON.stringify(each)
}

/** What a Form's `validationErrors` says under this name, until the first submit attempt after a change in the group. */
function useServerError(name: string | undefined, fieldset: RefObject<HTMLFieldSetElement | null>): string {
  const errors = useContext(FormValidationContext)
  const attempt = useFormAttempt()
  const [heard, setHeard] = useState<Heard>({ errors, gone: false })
  let now = heard
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes").
  if (heard.errors !== errors) {
    now = { errors, gone: false }
    setHeard(now)
  }
  const arrivedWith = useRef('')
  useLayoutEffect(() => {
    arrivedWith.current = contentOf(fieldset.current)
  }, [errors, fieldset])
  useLayoutEffect(() => {
    if (contentOf(fieldset.current) !== arrivedWith.current) setHeard({ errors, gone: true })
  }, [attempt, errors, fieldset])
  useOnFormReset(fieldset, () => setHeard({ errors, gone: true }))
  if (name === undefined || now.gone) return ''
  return [errors[name] ?? []].flat().join(' ')
}

export function FieldGroup({ label, description, errorMessage, name, isDisabled = false, layout = 'stack', children, testId }: FieldGroupProps) {
  const off = useGroupDisabled() || isDisabled
  const id = useId()
  const descriptionId = `${id}-description`
  const errorId = `${id}-error`
  const fieldset = useRef<HTMLFieldSetElement>(null)
  const error = useServerError(name, fieldset) || (errorMessage ?? '')
  const describedBy = [description ? descriptionId : '', error ? errorId : ''].filter(Boolean).join(' ')
  return (
    <fieldset
      ref={fieldset}
      id={id}
      disabled={off}
      className={styles.group}
      aria-describedby={describedBy || undefined}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isDisabled: off, isInvalid: error !== '' })}
    >
      <legend className={styles.label} data-testid={tid(testId, 'label')}>
        {label}
      </legend>
      {description ? (
        <div id={descriptionId} className={styles.description} data-testid={tid(testId, 'description')}>
          {description}
        </div>
      ) : null}
      <div className={styles.boxes} data-layout={layout}>
        <Boxes off={off}>{children}</Boxes>
      </div>
      {error ? <ErrorWords id={errorId} message={error} inputId={id} name={name} testId={testId} /> : null}
    </fieldset>
  )
}
