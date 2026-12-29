// The testability base, as an app imports it (@munero/brickyard/testing): the test-ID scheme enforced, one data-state
// with one precedence, React Aria's own test IDs named.
import { describe, expect, it } from 'vitest'
import * as barrel from '../index'
import * as testing from './index'

/** The entry's surface, as an app sees it. */
interface Testing {
  readonly TEST_ID_PATTERN: RegExp
  readonly TEST_ID_PART_PATTERN: RegExp
  readonly isTestId: (value: string) => boolean
  readonly tid: (testId: string | undefined, part?: string) => string | undefined
  readonly itemIds: (testId: string | undefined, part: string, key: string) => Record<string, string>
  readonly keyedTid: (base: string | undefined, key: string) => string | undefined
  readonly testIdKey: (key: string) => string
  readonly fromTestIdKey: (part: string) => string
  readonly DATA_STATES: readonly string[]
  readonly dataStateFrom: (input: Record<string, boolean | undefined>) => string
  readonly stateAttributes: (input: Record<string, boolean | undefined>) => Record<string, unknown>
  readonly REACT_ARIA_TEST_IDS: ReadonlySet<string>
  readonly isReactAriaTestId: (value: string) => boolean
  readonly ownTestIds: (within: ParentNode) => string[]
  readonly TEST_MODE_ATTRIBUTE: string
}

const { TEST_ID_PATTERN, TEST_ID_PART_PATTERN, isTestId, tid, itemIds, keyedTid, testIdKey, fromTestIdKey, DATA_STATES, dataStateFrom, stateAttributes, REACT_ARIA_TEST_IDS, isReactAriaTestId, ownTestIds, TEST_MODE_ATTRIBUTE } = testing as Testing

describe('the test-ID scheme', () => {
  it.each(['checkout.address-form', 'review.note-box.save', 'a1.b2', 'orders.card.refund-2'])('%s is a test ID', (id) => {
    expect(isTestId(id)).toBe(true)
    expect(TEST_ID_PATTERN.test(id)).toBe(true)
  })

  it.each(['save', 'Checkout.form', 'checkout.Form', 'checkout.1st', 'checkout..form', 'checkout.form.', 'checkout.my_form', 'checkout.form-', 'orders.row.3', ''])('%j is not', (id) => {
    expect(isTestId(id)).toBe(false)
  })

  it('a part is one segment or more, each starting with a letter', () => {
    expect(TEST_ID_PART_PATTERN.test('input')).toBe(true)
    expect(TEST_ID_PART_PATTERN.test('more-sheet')).toBe(true)
    expect(TEST_ID_PART_PATTERN.test('add.menu')).toBe(true)
    expect(TEST_ID_PART_PATTERN.test('3')).toBe(false)
    expect(TEST_ID_PART_PATTERN.test('Input')).toBe(false)
  })

  it('tid: the root, or a part under it; nothing without a testId', () => {
    expect(tid('checkout.form')).toBe('checkout.form')
    expect(tid('checkout.form', 'input')).toBe('checkout.form.input')
    expect(tid(undefined, 'input')).toBeUndefined()
    expect(tid(undefined)).toBeUndefined()
  })

  it('tid throws outside production on an off-scheme root, naming the scheme', () => {
    expect(() => tid('save')).toThrow(/not a test ID.*<area>\.<component>\.<element>/)
    expect(() => tid('Checkout.Form', 'input')).toThrow(/not a test ID/)
  })

  it('tid throws outside production on an off-scheme part', () => {
    expect(() => tid('checkout.form', 'Input')).toThrow(/not a test-ID part/)
    expect(() => tid('checkout.form', '3')).toThrow(/not a test-ID part/)
  })

  it('itemIds: one part ID for every item, told apart by data-key', () => {
    expect(itemIds('nav.main', 'item', 'settings')).toEqual({ 'data-testid': 'nav.main.item', 'data-key': 'settings' })
    expect(itemIds(undefined, 'item', 'settings')).toEqual({ 'data-key': 'settings' })
  })

  it('keyedTid: a stable code key (a registry type, a layout instance id) as the last segment; nothing without a base', () => {
    expect(keyedTid('dashboard.grid.widget', 'waiting')).toBe('dashboard.grid.widget.waiting')
    expect(keyedTid('catalog', 'typed-confirm')).toBe('catalog.typed-confirm')
    expect(tid(keyedTid('dashboard.grid.widget', 'top-sellers'), 'card')).toBe('dashboard.grid.widget.top-sellers.card')
    expect(keyedTid('dashboard.grid.add', 'sales.orders')).toBe('dashboard.grid.add.sales.orders')
    expect(keyedTid(undefined, 'waiting')).toBeUndefined()
    expect(keyedTid('', 'waiting')).toBeUndefined()
  })

  it('keyedTid escapes a registry-valid key that is off the part pattern, so every part it gives is on the scheme', () => {
    expect(keyedTid('dashboard.grid.add', '2fa.status')).toBe('dashboard.grid.add.k02faqdstatus')
    expect(keyedTid('dashboard.grid.widget', '24h')).toBe('dashboard.grid.widget.k024h')
    for (const key of ['3', '2col', 'top..sellers', 'row-', 'k0rating'] as const) expect(isTestId(keyedTid('dashboard.grid.widget', key) ?? '')).toBe(true)
    expect(tid(keyedTid('dashboard.grid.widget', '24h'), 'card')).toBe('dashboard.grid.widget.k024h.card')
  })

  it('testIdKey and fromTestIdKey: the key mapping keyedTid applies, and its way back, for a test that reads a key from a rendered ID', () => {
    expect(testIdKey('2fa.status')).toBe('k02faqdstatus')
    expect(testIdKey('waiting')).toBe('waiting')
    expect(fromTestIdKey('k02faqdstatus')).toBe('2fa.status')
    expect(fromTestIdKey('waiting')).toBe('waiting')
    expect((barrel as Record<string, unknown>).testIdKey).toBe(testIdKey)
    expect((barrel as Record<string, unknown>).fromTestIdKey).toBe(fromTestIdKey)
  })

  it('keyedTid throws outside production on a key no registry or layout allows (capitals, words, empty, a dot first) or an off-scheme base', () => {
    for (const key of ['Waiting', 'two words', '', '.status', '-row'] as const) expect(() => keyedTid('dashboard.grid.widget', key)).toThrow(/not a test-ID key/)
    expect(() => keyedTid('Catalog', 'button')).toThrow(/not a test ID/)
  })
})

describe('data-state', () => {
  it('has exactly the documented states, in precedence order', () => {
    expect(DATA_STATES).toEqual(['pending', 'disabled', 'loading', 'error', 'success', 'empty', 'idle'])
  })

  it('one precedence: pending > disabled > loading > error > success > empty > idle', () => {
    const all = { isPending: true, isDisabled: true, isLoading: true, isInvalid: true, isSuccess: true, isEmpty: true }
    expect(dataStateFrom(all)).toBe('pending')
    expect(dataStateFrom({ ...all, isPending: false })).toBe('disabled')
    expect(dataStateFrom({ ...all, isPending: false, isDisabled: false })).toBe('loading')
    expect(dataStateFrom({ isInvalid: true, isSuccess: true, isEmpty: true })).toBe('error')
    expect(dataStateFrom({ isSuccess: true, isEmpty: true })).toBe('success')
    expect(dataStateFrom({ isEmpty: true })).toBe('empty')
    expect(dataStateFrom({})).toBe('idle')
  })

  it('stateAttributes: aria-busy only while loading', () => {
    expect(stateAttributes({ isLoading: true })).toEqual({ 'data-state': 'loading', 'aria-busy': true })
    expect(stateAttributes({ isLoading: true, isPending: true })).toEqual({ 'data-state': 'pending' })
    expect(stateAttributes({ isEmpty: true })).toEqual({ 'data-state': 'empty' })
  })
})

describe("React Aria's own test IDs", () => {
  it('are named in one place, every one off the scheme', () => {
    expect([...REACT_ARIA_TEST_IDS].sort()).toEqual(['cursor-overlay', 'hidden-dateinput-container', 'hidden-select-container', 'loadMoreSentinel', 'underlay'])
    for (const id of REACT_ARIA_TEST_IDS) expect(isTestId(id)).toBe(false)
    expect(isReactAriaTestId('underlay')).toBe(true)
    expect(isReactAriaTestId('checkout.form')).toBe(false)
  })

  it('ownTestIds leaves exactly them out', () => {
    const root = document.createElement('div')
    root.innerHTML = '<div data-testid="a.b"><span data-testid="underlay"></span><span data-testid="a.b.c"></span><span data-testid="hidden-select-container"></span><span data-testid="stray"></span></div>'
    expect(ownTestIds(root)).toEqual(['a.b', 'a.b.c', 'stray'])
  })
})

describe('test mode', () => {
  it('is the data-test-mode attribute', () => {
    expect(TEST_MODE_ATTRIBUTE).toBe('data-test-mode')
  })
})
