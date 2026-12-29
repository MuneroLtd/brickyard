// A form's data as a schema's input. A form submits text and files only, so the app names what is anything else: "007" may
// be a code or a number, and one ticked box may be a list of one.

/** The names, as the fields have them, whose values are not plain text. */
export interface FieldTypes {
  /** Read as a number. Text that is not a number stays text, so the schema refuses it. */
  readonly numbers?: readonly string[]
  /** One checkbox or switch: true when it is on, false when it is off. */
  readonly booleans?: readonly string[]
  /** Always a list, with none, one or more: a CheckboxGroup, a TagInput, a FileField with several files. */
  readonly lists?: readonly string[]
}

const NUMBER = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i

/** Not an empty box, nor the empty file a browser sends when none was chosen. */
const isFilled = (value: FormDataEntryValue) => (typeof value === 'string' ? value !== '' : value.size > 0 || value.name !== '')

const toNumber = (value: FormDataEntryValue) => (typeof value === 'string' && NUMBER.test(value) ? Number(value) : value)

/**
 * `address` cannot be a text and hold `address.city`. Said whatever is in the two boxes, so it shows at the first submit
 * a developer tries, and never as a value lost without a word. The message holds the names, never what was typed.
 */
function refuseClash(name: string, names: ReadonlySet<string>): void {
  for (let dot = name.indexOf('.'); dot > 0; dot = name.indexOf('.', dot + 1)) {
    const outer = name.slice(0, dot)
    if (names.has(outer)) throw new Error(`formSchema: a form cannot have both "${outer}" and "${name}". Rename one of the fields, or give formSchema() a toInput.`)
  }
}

/** Empty values are left out; `address.city` is `{ address: { city } }`, and `items.0.name` makes a list. */
export function readInput(data: FormData, { numbers = [], booleans = [], lists = [] }: FieldTypes = {}): Record<string, unknown> {
  const input: Record<string, unknown> = {}
  const names = new Set([...data.keys(), ...booleans, ...lists])
  for (const name of names) refuseClash(name, names)
  for (const name of names) {
    const filled = data.getAll(name).filter(isFilled)
    const all = numbers.includes(name) ? filled.map(toNumber) : filled
    const value = booleans.includes(name) ? all.length > 0 : lists.includes(name) || all.length > 1 ? all : all[0]
    const keys = name.split('.')
    if (value === undefined || keys.includes('__proto__')) continue
    let at = input
    keys.forEach((key, i) => {
      if (i === keys.length - 1) at[key] = value
      else {
        if (!Object.hasOwn(at, key)) at[key] = /^\d+$/.test(keys[i + 1] ?? '') ? [] : {}
        at = at[key] as Record<string, unknown>
      }
    })
  }
  return input
}
