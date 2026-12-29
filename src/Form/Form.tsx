'use client'
// Form: wraps fields (RAC Form). Two jobs (P14):
// 1. Server errors land on the right fields: pass `validationErrors` ({ fieldName: message }) and each Brickyard field
//    with that `name` shows it, in words, under itself. One that no field shows in words is a line of the summary.
//    Every submit lets go of them first: an error on one field that was put right in another does not hold the form.
// 2. An error summary on submit (GOV.UK error summary pattern): when a submit fails validation (in the browser, or the
//    server returned errors), a box at the top says "There is a problem", lists each error as a link to its field, and
//    takes focus, so keyboard and screen-reader users hear every problem at once and can jump to each.
// A schema (`formSchema()`, src/formSchema) checks the whole form once the browser's checks pass; what it finds reaches the
// fields the way a server's errors do.
// Fields still show their own inline errors; the summary is never the only indicator (NN/g).
import { type FormEvent, type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Form as AriaForm, type FormProps as AriaFormProps } from 'react-aria-components'
import { type FieldErrorEntry, FormAttemptContext, FormErrorContext, type FormErrorRegistry, inPageOrder } from '../internal/formErrors'
import type { FormSchema } from '../formSchema'
import { AlertIcon } from '../internal/icons'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Form.module.css'

/** What the summary lists: the errors of the last submit, held until the next one. */
export interface SummaryAttempt {
  /** How many errors are listed. */
  readonly count: number
  /** Their words, in the order listed. */
  readonly errors: readonly string[]
}

export interface FormProps<Output = undefined> extends Omit<AriaFormProps, 'className' | 'style' | 'children' | 'onSubmit' | 'onInvalid'>, TestIdProps {
  /** The fields and the submit button. */
  readonly children: ReactNode
  /** Called with the form's data when the browser's checks pass, and the schema's if there is one: `value` is what the schema made of it. */
  readonly onSubmit?: (data: FormData, event: FormEvent<HTMLFormElement>, value: Output) => void
  /** Checks the whole form once the browser's checks pass: `formSchema()` round a Zod, Valibot or ArkType schema. The server must check every value again. */
  readonly schema?: FormSchema<Output>
  /** Called with true when a schema that takes time starts a check, and with false when the check ends. For the submit Button's `isPending`. */
  readonly onCheckingChange?: (isChecking: boolean) => void
  /** The server's errors, by field `name`. Pass a new object for each answer, and none once the form is saved. */
  readonly validationErrors?: Readonly<Record<string, string | string[]>>
  /** Show the error summary on a failed submit. Off, it still appears for a server error that no field shows. @default true */
  readonly errorSummary?: boolean
  /** The summary's heading, or a function that makes it from the errors listed under it. @default There is a problem */
  readonly summaryTitle?: string | ((attempt: SummaryAttempt) => string)
  /** The submission is in flight: aria-busy and data-state="pending". Make the submit Button isPending too. */
  readonly isPending?: boolean
}

/** What a summary's link may focus in a group: a control that can be used, not a hidden input or a disabled one; in a date, its first part. */
const CONTROL = ':is(input:not([type="hidden"], [hidden]), textarea, select, button):enabled, [contenteditable="true"]'

/** Whether a refused control is one of React Aria's (its own element or its root carries data-rac) inside this form. */
function managedByReactAria(target: EventTarget, form: HTMLFormElement | null): boolean {
  const owner = target instanceof Element ? target.closest('[data-rac]') : null
  return owner !== null && form !== null && form.contains(owner)
}

type ServerErrors = NonNullable<FormProps['validationErrors']>

const NONE: ServerErrors = {}

/** The last answer: the server's, or the schema's. */
interface Heard {
  /** The server's last answer, and its content; '' when it has no errors. */
  readonly server: ServerErrors | undefined
  readonly key: string
  /** What the fields are told: the server's answer, or what the schema found. */
  readonly errors: ServerErrors | undefined
  /** Let go: a submit or a reset came after it. The fields are told `none`. */
  readonly isOver: boolean
  readonly none: ServerErrors
  /**
   * A submit has reached the app since, so the same errors can be a new answer: 'new' in a new object; 'same' also in this
   * one, because what was sent had not changed either.
   */
  readonly awaited?: 'new' | 'same' | undefined
}

/** Whether two submits send the same. A file is the same one only when it was not chosen again. */
function isSame(a: FormData, b: FormData): boolean {
  const [before, now] = [[...a], [...b]]
  return before.length === now.length && before.every(([name, value], i) => name === now[i]?.[0] && value === now[i][1])
}

const messagesOf = (error: string | string[] | undefined) => [error ?? []].flat().filter(Boolean)

export function Form<Output = undefined>({ children, onSubmit, onReset, schema, onCheckingChange, errorSummary = true, summaryTitle = 'There is a problem', isPending = false, validationErrors, testId, ...props }: FormProps<Output>) {
  const formRef = useRef<HTMLFormElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // Every error a field shows, as the field registered it (src/internal/formErrors.ts). The summary lists these, so it
  // never depends on when the browser paints relative to React Aria committing each field's error.
  const shown = useRef(new Map<symbol, FieldErrorEntry>())
  const [errors, setErrors] = useState<readonly FieldErrorEntry[]>([])
  // The names of the server's errors that no field shows: nobody has the name, or the control has no place for words.
  const [unsaid, setUnsaid] = useState<readonly string[]>([])
  const registry = useMemo<FormErrorRegistry>(
    () => ({
      register: (entry) => {
        const key = Symbol(entry.inputId)
        const update = () => setErrors([...shown.current.values()])
        shown.current.set(key, entry)
        update()
        setUnsaid((names) => (names.some((name) => name === entry.name) ? names.filter((name) => name !== entry.name) : names))
        return () => {
          shown.current.delete(key)
          update()
        }
      },
    }),
    [],
  )
  // A submit was refused (by the browser's checks or the server): the summary shows the fields' errors from then until
  // a submit passes. Each refusal is a new attempt, and each attempt moves focus to the summary once. Every attempt,
  // refused or passing, and a reset, is when the fields show what their validation says (FormAttemptContext): errors
  // appear and clear on submit, never on blur.
  const [attempt, setAttempt] = useState(0)
  const [refused, setRefused] = useState(false)

  // Server errors are a refusal too. Compared by content, so a parent re-render that passes an equal object is not a new
  // attempt and does not pull focus back to the summary; but once a submit has reached the app, and is no longer
  // pending, an equal object is the same answer given again, and so is the same object when the same was sent. Adjusted
  // while rendering (react.dev, "Adjusting some state when a prop changes"), not in an effect.
  const [heard, setHeard] = useState<Heard>({ server: undefined, key: '', errors: NONE, isOver: true, none: NONE })
  const sent = useRef<FormData | null>(null)
  const { errors: answer, isOver } = heard
  const isServers = answer === heard.server
  if (validationErrors !== heard.server || heard.awaited === 'same') {
    const json = validationErrors ? JSON.stringify(validationErrors) : ''
    const key = json === '{}' ? '' : json
    if (key !== heard.key || (key !== '' && heard.awaited && !isPending)) {
      const said = { ...heard, server: validationErrors, key }
      if (key !== '') {
        setHeard({ ...said, errors: validationErrors, isOver: false, awaited: undefined })
        setRefused(true)
        setAttempt((n) => n + 1)
      } else setHeard(isServers ? { ...said, errors: NONE, isOver: true } : said)
    }
  }
  useLayoutEffect(() => {
    const said = new Set([...shown.current.values()].map((entry) => entry.name))
    setUnsaid(isOver ? [] : Object.keys(answer ?? NONE).filter((name) => !said.has(name) && messagesOf(answer?.[name]).length > 0))
  }, [answer, isOver])

  /** The check under way: only the latest is heard. */
  const latest = useRef<object | undefined>(undefined)
  const wasChecking = useRef(false)
  const [isChecking, setIsChecking] = useState(false)
  const setChecking = (on: boolean) => {
    if (on === wasChecking.current) return
    wasChecking.current = on
    setIsChecking(on)
    onCheckingChange?.(on)
  }
  const tellChecking = useRef(onCheckingChange)
  useEffect(() => {
    tellChecking.current = onCheckingChange
  })
  // A Form that goes while its check runs says that the check is over: the app may hold a button by it.
  useEffect(
    () => () => {
      latest.current = undefined
      if (!wasChecking.current) return
      wasChecking.current = false
      tellChecking.current?.(false)
    },
    [],
  )
  const isBusy = isPending || isChecking

  const items = useMemo(() => inPageOrder(errors).map((entry) => ({ href: `#${entry.inputId}`, message: entry.message })), [errors])
  const listed = [...unsaid.flatMap((name) => messagesOf(answer?.[name])), ...(errorSummary ? items : []).map((item) => item.message)]
  const showSummary = refused && (unsaid.length > 0 || (errorSummary && items.length > 0))

  // Focus the summary when it first shows for an attempt. Fields can report their errors over several renders; the
  // ones that come later join the list without moving focus again.
  const focusedAttempt = useRef(0)
  useEffect(() => {
    if (!showSummary || attempt === focusedAttempt.current) return
    focusedAttempt.current = attempt
    summaryRef.current?.focus()
  }, [showSummary, attempt])

  return (
    <AriaForm
      {...props}
      // React Aria holds a server's error in the browser's own validity until its field changes, and the browser would
      // refuse the submit without a word to the Form. So while there is one, the Form asks the browser itself, below.
      {...(schema || !isOver ? { noValidate: true } : {})}
      validationErrors={isOver ? heard.none : ((isServers ? validationErrors : answer) ?? NONE)}
      ref={formRef}
      className={styles.form}
      aria-busy={isBusy || undefined}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isPending: isBusy, isInvalid: showSummary })}
      onInvalid={(event) => {
        // One call per refused field; each counts the attempt on, and the summary takes focus once for all of them.
        setRefused(true)
        setAttempt((n) => n + 1)
        setHeard((last) => ({ ...last, awaited: undefined }))
        // The summary is where focus goes, so React Aria must not also move it to the first refused field (its Form
        // docs: "call preventDefault() in the onInvalid event"). In a browser React renders between this listener and
        // React Aria's on the same input, so when a field already shows its error the summary takes focus first and
        // React Aria's focus then took it away (0.7.0). A plain control React Aria does not manage keeps the browser's
        // own refusal.
        if (errorSummary && managedByReactAria(event.target, formRef.current)) event.preventDefault()
      }}
      onSubmit={(event) => {
        event.preventDefault()
        if (isPending) return
        const form = event.currentTarget
        const data = new FormData(form)
        const check = schema?.start()
        latest.current = check
        setChecking(false)
        if (check || !isOver) {
          flushSync(() => setHeard((last) => ({ ...last, isOver: true, none: check?.none ?? NONE })))
          const { submitter } = event.nativeEvent as SubmitEvent
          const asksBrowser = props.validationBehavior !== 'aria' && !(submitter as HTMLButtonElement | null)?.formNoValidate
          if (asksBrowser && !form.reportValidity()) {
            event.stopPropagation()
            return
          }
        }
        const pass = (value?: Output) => {
          setRefused(false)
          setAttempt((n) => n + 1)
          const awaited = sent.current && isSame(sent.current, data) ? 'same' : 'new'
          sent.current = data
          setHeard((last) => ({ ...last, awaited }))
          onSubmit?.(data, event, value as Output)
        }
        if (!check) return pass()
        const ifLatest =
          <T,>(then: (value: T) => void) =>
          (value: T) => {
            if (check !== latest.current) return
            setChecking(false)
            then(value)
          }
        check.check(data, {
          wait: () => setChecking(true),
          pass: ifLatest(pass),
          refuse: ifLatest((errors) => {
            setHeard((last) => ({ ...last, errors, isOver: false, awaited: undefined }))
            setRefused(true)
            setAttempt((n) => n + 1)
          }),
        })
      }}
      onReset={(event) => {
        latest.current = undefined
        setChecking(false)
        setRefused(false)
        setAttempt((n) => n + 1)
        setHeard((last) => ({ ...last, isOver: true, awaited: undefined }))
        onReset?.(event)
      }}
    >
      {showSummary ? (
        <div ref={summaryRef} className={styles.summary} tabIndex={-1} aria-labelledby={titleId} data-testid={tid(testId, 'summary')}>
          <h2 id={titleId} className={styles.title}>
            <AlertIcon size={18} />
            {typeof summaryTitle === 'function' ? summaryTitle({ count: listed.length, errors: listed }) : summaryTitle}
          </h2>
          <ul className={styles.list}>
            {unsaid.flatMap((name) =>
              messagesOf(answer?.[name]).map((message, i) => (
                <li key={name + ' ' + i} data-testid={tid(testId, 'summary-item')}>
                  {message}
                </li>
              )),
            )}
            {(errorSummary ? items : []).map((item) => (
              <li key={item.href + item.message}>
                <a
                  href={item.href}
                  className={styles.link}
                  onClick={(event) => {
                    // Focus the field itself, not just scroll to it; for a group, its first control.
                    const found = formRef.current?.querySelector<HTMLElement>(item.href.replace(/:/g, '\\:'))
                    const target = found?.matches('input, textarea, select, button') ? found : found?.querySelector<HTMLElement>(CONTROL)
                    if (target) {
                      event.preventDefault()
                      target.focus()
                      target.scrollIntoView?.({ block: 'center' })
                    }
                  }}
                >
                  {item.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <FormAttemptContext.Provider value={attempt}>
        <FormErrorContext.Provider value={registry}>{children}</FormErrorContext.Provider>
      </FormAttemptContext.Provider>
    </AriaForm>
  )
}
