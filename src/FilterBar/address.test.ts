import { describe, expect, it } from 'vitest'
import { type FilterBarFilter, readFilters, writeFilters } from './address'

const FILTERS: readonly FilterBarFilter[] = [
  { key: 'status', label: 'Status', values: { open: 'Open', late: 'Late' } },
  { key: 'customer', label: 'Customer' },
]

describe('readFilters and writeFilters', () => {
  it('what is written is read back, whatever is in the values', () => {
    const value = { status: ['open', 'late'], customer: ['Ada & Sons = 50% + "tax" #1', '名前', '<script>alert(1)</script>'] }
    const address = writeFilters('', value, FILTERS).toString()
    expect(readFilters(address, FILTERS)).toEqual(value)
    expect(readFilters('?' + address, FILTERS)).toEqual(value)
    expect(readFilters(new URLSearchParams(address), FILTERS)).toEqual(value)
    expect(writeFilters('', readFilters(address, FILTERS), FILTERS).toString()).toBe(address)
  })

  it('takes the keys it knows only, and leaves out what is empty or said twice', () => {
    expect(readFilters('status=open&status=open&status=&customer=%20&admin=1&__proto__=x&constructor=y', FILTERS)).toEqual({ status: ['open'] })
    expect(readFilters('', FILTERS)).toEqual({})
  })

  it('reads the plain object a server page is given', () => {
    expect(readFilters({ status: ['open', 'late'], customer: 'Ada', admin: '1' }, FILTERS)).toEqual({ status: ['open', 'late'], customer: ['Ada'] })
    expect(readFilters({ status: undefined }, FILTERS)).toEqual({})
  })

  it('a key that every object inherits is not read from it', () => {
    const odd = [{ key: 'constructor', label: 'Constructor' }]
    expect(readFilters({}, odd)).toEqual({})
    expect(readFilters('constructor=Ada', odd)).toEqual({ constructor: ['Ada'] })
    expect(writeFilters('', {}, odd).toString()).toBe('')
  })

  it('writing keeps the rest of the address, drops what it is told to, and does not change what it was given', () => {
    const before = new URLSearchParams('q=boxes&status=open&page=4&tab=all')
    expect(writeFilters(before, { customer: ['Ada'] }, FILTERS, { drop: ['page'] }).toString()).toBe('q=boxes&tab=all&customer=Ada')
    expect(before.toString()).toBe('q=boxes&status=open&page=4&tab=all')
    expect(writeFilters(before, {}, FILTERS).toString()).toBe('q=boxes&page=4&tab=all')
    expect(writeFilters('', { admin: ['1'], status: undefined }, FILTERS).toString()).toBe('')
  })

  it('a thousand values', () => {
    const many = { customer: Array.from({ length: 1000 }, (_, i) => 'Customer ' + i) }
    expect(readFilters(writeFilters('', many, FILTERS), FILTERS)).toEqual(many)
  })
})
