// How a form's data becomes a schema's input, checked with real schemas: the same 14 forms through Zod and Valibot, each with
// the schema an app would already share with its API (a number is a number).
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { readInput } from './input'

const file = new File(['x'], 'a.pdf', { type: 'application/pdf' })
/** What a browser submits for a file input with nothing chosen. */
const NO_FILE = new File([], '', { type: 'application/octet-stream' })

type Value = FormDataEntryValue | readonly FormDataEntryValue[] | null

function form(values: Readonly<Record<string, Value>>): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(values)) {
    if (value === null) continue
    for (const one of typeof value === 'object' && 'length' in value ? value : [value]) data.append(name, one)
  }
  return data
}

const FILLED = { code: 'A7', quantity: '3', gift: 'on', days: ['mon', 'tue'], files: [file, file], due: '2026-12-26', note: 'hi' }
const READ = { code: 'A7', quantity: 3, gift: true, days: ['mon', 'tue'], files: 2, due: '2026-12-26', note: 'hi' }
const TYPES = { numbers: ['quantity'], booleans: ['gift'], lists: ['days', 'files'] }

const SCHEMAS = {
  zod: z.object({
    code: z.string(),
    quantity: z.number(),
    gift: z.boolean(),
    days: z.array(z.string()),
    files: z.array(z.file()),
    due: z.iso.date().optional(),
    note: z.string().optional(),
    address: z.object({ city: z.string() }).optional(),
  }),
  valibot: v.object({
    code: v.string(),
    quantity: v.number(),
    gift: v.boolean(),
    days: v.array(v.string()),
    files: v.array(v.file()),
    due: v.optional(v.pipe(v.string(), v.isoDate())),
    note: v.optional(v.string()),
    address: v.optional(v.object({ city: v.string() })),
  }),
}

/** What is right: the value the schema gives, or the one name that must be refused. */
const CASES: readonly (readonly [string, Readonly<Record<string, Value>>, Readonly<Record<string, unknown>> | 'quantity'])[] = [
  ['all filled', {}, {}],
  ['one box of the list', { days: ['mon'] }, { days: ['mon'] }],
  ['no box of the list', { days: null }, { days: [] }],
  ['the checkbox off', { gift: null }, { gift: false }],
  ['one file', { files: [file] }, { files: 1 }],
  ['no file', { files: [NO_FILE] }, { files: 0 }],
  ['an optional date left empty', { due: '' }, { due: undefined }],
  ['an optional text left empty', { note: '' }, { note: undefined }],
  ['a number left empty', { quantity: '' }, 'quantity'],
  ['a number that is not one', { quantity: 'abc' }, 'quantity'],
  ['text that looks like a number', { code: '42' }, { code: '42' }],
  ['text with leading zeros', { code: '007' }, { code: '007' }],
  ['a nested name', { 'address.city': 'Leeds' }, { address: { city: 'Leeds' } }],
  ['text that says true', { note: 'true' }, { note: 'true' }],
]

describe.each(Object.entries(SCHEMAS))('readInput, with a %s schema shared with an API', (_name, schema) => {
  it.each(CASES)('%s', async (_case, values, right) => {
    const result = await schema['~standard'].validate(readInput(form({ ...FILLED, ...values }), TYPES))
    if (right === 'quantity') {
      expect(result.issues?.map((issue) => issue.path?.map((part) => (typeof part === 'object' ? part.key : part)))).toEqual([['quantity']])
      return
    }
    expect(result.issues).toBeUndefined()
    const value = (result as { readonly value: Readonly<Record<string, unknown>> }).value
    expect({ ...value, files: (value.files as readonly File[]).length }).toEqual({ ...READ, ...right })
  })
})

describe('readInput', () => {
  it('reads a number the way it was typed, and leaves what is not one as text', () => {
    const read = (text: string) => readInput(form({ n: text }), { numbers: ['n'] }).n
    expect(['0', '-3.5', ' 7 ', '.5', '1e3'].map(read)).toEqual([0, -3.5, 7, 0.5, 1000])
    // Number() would make 0, 16 and Infinity of the first three.
    expect(['  ', '0x10', 'Infinity', '1,5', 'NaN'].map(read)).toEqual(['  ', '0x10', 'Infinity', '1,5', 'NaN'])
  })

  it('a name in both numbers and lists is a list of numbers', () => {
    expect(readInput(form({ sizes: ['1', '2'] }), { numbers: ['sizes'], lists: ['sizes'] })).toEqual({ sizes: [1, 2] })
    expect(readInput(form({}), { numbers: ['sizes'], lists: ['sizes'] })).toEqual({ sizes: [] })
  })

  it('a repeated name that was not named as a list is still a list, so nothing is dropped without a word', () => {
    expect(readInput(form({ days: ['mon', 'tue'] }))).toEqual({ days: ['mon', 'tue'] })
  })

  it('numbered names make a list of objects', () => {
    expect(readInput(form({ 'items.0.name': 'A', 'items.1.name': 'B', 'items.1.size': '3' }), { numbers: ['items.1.size'] })).toEqual({ items: [{ name: 'A' }, { name: 'B', size: 3 }] })
  })

  it('keeps an empty file that has a name', () => {
    expect(readInput(form({ file: new File([], 'empty.txt') })).file).toBeInstanceOf(File)
  })

  it.each([
    ['the outer name first', ['address', 'address.city']],
    ['the inner name first', ['address.city', 'address']],
    ['deeper', ['a.b', 'a.b.c.d']],
  ])('two names where one holds the other are refused by name, filled in or not: %s', (_, names) => {
    const [outer, inner] = [...names].sort((a, b) => a.length - b.length)
    for (const value of ['', 'typed by a person']) {
      const data = new FormData()
      for (const name of names) data.append(name, value)
      let said = ''
      try {
        readInput(data)
      } catch (error) {
        said = String(error)
      }
      expect(said).toContain(`cannot have both "${outer}" and "${inner}"`)
      expect(said).not.toContain('typed by')
    }
  })

  it('names that only start alike are not refused', () => {
    const data = new FormData()
    data.append('address', '1 Mill Lane')
    data.append('addressee.name', 'Ada')
    expect(readInput(data)).toEqual({ address: '1 Mill Lane', addressee: { name: 'Ada' } })
  })

  it('names an object has already do no harm', () => {
    const input = readInput(form({ '__proto__.x': '1', '__proto__': '2', 'constructor.prototype.x': '3', toString: '4' }))
    expect(({} as { readonly x?: unknown }).x).toBeUndefined()
    expect(Object.getPrototypeOf(input)).toBe(Object.prototype)
    expect(input).toEqual({ constructor: { prototype: { x: '3' } }, toString: '4' })
  })
})
