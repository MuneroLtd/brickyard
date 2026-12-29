// formSchema: lets a Form check its data with a schema (Zod, Valibot, ArkType or any other that follows Standard Schema).
// An entry point of its own, so a Form without a schema carries none of this. The Form asks the browser's checks first,
// then calls check(); what comes back reaches the fields as a server's errors do.
//
// It helps the person fill in the form. It protects nothing: the server checks every value again.
import { type FieldTypes, readInput } from './input'
import type { SchemaIssue, SchemaResult, StandardSchema } from './standard'

export type FormErrors = Record<string, string[]>

export interface FormSchemaOptions extends FieldTypes {
  /** Makes the schema's input from the form's data itself, in place of `numbers`, `booleans` and `lists`. */
  readonly toInput?: (data: FormData) => unknown
  /** Said in the summary when the schema fails to run: it throws, or its promise is refused. @default The form could not be checked. Try again. */
  readonly failedText?: string
}

/** How a check ends, or that it takes time. */
export interface FormCheckAnswers<Output> {
  readonly wait: () => void
  readonly refuse: (errors: FormErrors) => void
  readonly pass: (value: Output) => void
}

/** One submit's check. */
export interface FormCheck<Output> {
  /** No errors, for the fields to read: it notes the name each one reads under. */
  readonly none: FormErrors
  readonly check: (data: FormData, answers: FormCheckAnswers<Output>) => void
}

/** A schema for a Form's `schema` prop. Made by formSchema(). */
export interface FormSchema<Output> {
  readonly start: () => FormCheck<Output>
}

const keyOf = (part: NonNullable<SchemaIssue['path']>[number]) => String(typeof part === 'object' ? part.key : part)

/**
 * Each issue under the name of the field it is about: its path, or the longest start of it that a field on the page has.
 * An issue with no words, and a refusal with no issue, say `failedText`: a refused form always says something.
 */
export function errorsFrom(issues: readonly SchemaIssue[], names: ReadonlySet<string>, failedText: string): FormErrors {
  if (issues.length === 0) return { '': [failedText] }
  const errors = new Map<string, Set<string>>()
  for (const { message: words, path = [] } of issues) {
    const message = words || failedText
    const keys = path.map(keyOf)
    const whole = keys.join('.')
    while (keys.length > 0 && !names.has(keys.join('.'))) keys.pop()
    const name = keys.join('.') || whole
    const said = errors.get(name)
    if (!said) errors.set(name, new Set([message]))
    // One message for a field, the first. Another item of a list, or another fault of the whole form, is another thing to put right.
    else if (name === '' || whole !== name) said.add(message)
  }
  return Object.fromEntries([...errors].map(([name, messages]) => [name, [...messages]]))
}

/** Wraps a schema for a Form: `<Form schema={formSchema(order, { numbers: ['quantity'] })}>`. */
export function formSchema<Output>(schema: StandardSchema<Output>, { toInput, failedText = 'The form could not be checked. Try again.', ...types }: FormSchemaOptions = {}): FormSchema<Output> {
  return {
    start() {
      const names = new Set<string>()
      return {
        none: new Proxy<FormErrors>({}, { get: (_, name) => void names.add(String(name)) }),
        check(data, { wait, refuse, pass }) {
          const settle = (result: SchemaResult<Output>) => (result.issues ? refuse(errorsFrom(result.issues, names, failedText)) : pass(result.value))
          const fail = (error: unknown) => {
            refuse({ '': [failedText] })
            reportError(error)
          }
          let result: SchemaResult<Output> | Promise<SchemaResult<Output>>
          try {
            result = schema['~standard'].validate(toInput ? toInput(data) : readInput(data, types))
          } catch (error) {
            return fail(error)
          }
          if (!('then' in result)) return settle(result)
          wait()
          void result.then(settle, fail)
        },
      }
    },
  }
}
