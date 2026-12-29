import { act, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { JsonView, type JsonViewProps } from './JsonView'

const ORDER = { id: 1042, customer: 'Mira Okafor', paid: true, note: null, items: [{ name: 'Mug', price: 12.5 }], tags: [], empty: {} }
const Data = (props: Partial<JsonViewProps>) => <JsonView label="Order" value={ORDER} testId="test.json" {...props} />
// By selector, not by role: Testing Library works out the role of every element, which takes seconds for hundreds of rows.
const drawn = () => [...document.querySelectorAll<HTMLElement>('[role="row"]')]
const rows = () => drawn().map((r) => r.textContent)
const at = (place: string) => {
  const found = drawn().find((r) => r.getAttribute('data-key') === place)
  if (!found) throw new Error('no row at ' + place)
  return found
}
/** Every attribute of every element that is drawn, as text. */
const attributes = () => [...document.body.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.value)).join('\n')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('JsonView', () => {
  it('a named tree of names and values, each written as JSON writes it; passes axe', async () => {
    render(<Data />)
    expect(screen.getByRole('treegrid', { name: 'Order' })).toHaveAttribute('data-testid', 'test.json')
    expect(rows()).toEqual(['id: 1042', 'customer: "Mira Okafor"', 'paid: true', 'note: null', 'items: […] 1 item', '0: {…} 2 fields', 'tags: []', 'empty: {}'])
    expect(at('4')).toHaveAttribute('aria-expanded', 'true')
    expect(at('4.0')).toHaveAttribute('aria-level', '2')
    expect(at('5')).not.toHaveAttribute('aria-expanded')
    expect(screen.getByRole('row', { name: 'customer: "Mira Okafor"' })).toBe(at('1'))
    await expectNoAxeViolations()
  })

  it('folds and opens by keyboard, with the keys of Tree', async () => {
    const user = setupUser()
    render(<Data />)
    await user.tab()
    expect(at('0')).toHaveFocus()
    await user.keyboard('{End}{Home}i')
    expect(at('0')).toHaveFocus()
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}')
    expect(at('4.0')).toHaveAttribute('aria-expanded', 'true')
    expect(rows()).toContain('price: 12.5')
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(at('4')).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(at('4')).toHaveAttribute('aria-expanded', 'false')
    expect(rows()).toHaveLength(7)
    await user.keyboard('{Enter}')
    expect(at('4')).toHaveAttribute('aria-expanded', 'true')
  })

  it('markup and a name such as __proto__ are drawn as text, and no name or value goes into an attribute', () => {
    const value: unknown = JSON.parse('{"__proto__":{"admin":true},"constructor":"yes","<img src=x onerror=alert(1)>":"<script>alert(2)</script>","mail":"mira@example.com"}')
    render(<Data value={value} />)
    expect(rows()).toEqual(['__proto__: {…} 1 field', 'admin: true', 'constructor: "yes"', '"<img src=x onerror=alert(1)>": "<script>alert(2)</script>"', 'mail: "mira@example.com"'])
    expect(document.querySelector('img, script')).toBeNull()
    expect(({} as Record<string, unknown>).admin).toBeUndefined()
    for (const word of ['proto', 'admin', 'onerror', 'script', 'mira', 'mail']) expect(attributes()).not.toContain(word)
  })

  it('10,000 entries: folded into ranges, so the last of them is three steps and eighty rows away', async () => {
    const user = setupUser()
    render(<Data value={Array.from({ length: 10_000 }, (_, i) => ({ id: i }))} defaultOpenLevels={3} />)
    expect(rows()).toHaveLength(20)
    expect(rows()[0]).toBe('0 to 499')
    expect(rows().at(-1)).toBe('9,500 to 9,999')
    act(() => at('0').focus())
    await user.keyboard('{End}{ArrowRight}{End}{ArrowRight}{End}')
    expect(rows()).toHaveLength(80)
    expect(at('19.9.49')).toHaveFocus()
    expect(at('19.9.49')).toHaveTextContent('9999: {…} 1 field')
    expect(at('19.9.49')).toHaveAttribute('aria-level', '3')
  })

  it('an object and a text are folded into ranges too, and a very long list into ranges of ranges', () => {
    const { rerender } = render(<Data value={Object.fromEntries(Array.from({ length: 250 }, (_, i) => ['k' + String(i), i]))} />)
    expect(rows()).toEqual(['1 to 50', '51 to 100', '101 to 150', '151 to 200', '201 to 250'])
    rerender(<Data value={new Array(1_000_000).fill(0)} />)
    expect(rows()).toHaveLength(20)
    expect(rows()[1]).toBe('50,000 to 99,999')
    rerender(<Data value={new Array(100).fill(0)} />)
    expect(rows()).toHaveLength(100)
  })

  it('opening many levels at once stops when there are rows enough', () => {
    const wide = Array.from({ length: 100 }, () => Array.from({ length: 100 }, () => [1]))
    render(<Data value={wide} defaultOpenLevels={9} />)
    expect(rows().length).toBeLessThan(300)
  })

  it('a long text is folded, with its length, and opens in pieces that lose nothing', async () => {
    const user = setupUser()
    const text = 'Ünïcode 👍 and <b>markup</b>. '.repeat(400)
    render(<Data value={{ body: text }} />)
    expect(at('0')).toHaveTextContent(`${text.length.toLocaleString('en')} characters`)
    expect(at('0').textContent.length).toBeLessThan(260)
    act(() => at('0').focus())
    await user.keyboard('{ArrowRight}')
    expect(screen.getAllByTestId('test.json.text').map((r) => r.textContent).join('')).toBe(text)
    // Cut between words.
    for (const r of screen.getAllByTestId('test.json.text')) expect(r.textContent).toMatch(/\s$/)
  })

  it('a text of more than a hundred pieces is folded into ranges, the last of which ends where it ends', async () => {
    const user = setupUser()
    render(<Data value={['\uDC4D' + 'x'.repeat(149_999)]} />)
    act(() => at('0').focus())
    await user.keyboard('{ArrowRight}')
    expect(rows().slice(1)).toEqual(['1 to 50,000', '50,001 to 100,000', '100,001 to 150,000'])
  })

  it('a cut never parts a character', async () => {
    const user = setupUser()
    const text = 'a' + '👍'.repeat(1500)
    render(<Data value={[text]} />)
    act(() => at('0').focus())
    await user.keyboard('{ArrowRight}')
    const pieces = screen.getAllByTestId('test.json.text').map((r) => r.textContent)
    expect(pieces.join('')).toBe(text)
    expect(pieces.length).toBeGreaterThan(1)
    for (const p of pieces) expect(p).not.toMatch(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/)
  })

  it.each([
    ['text', 'done', '"done"'],
    ['a number', 0, '0'],
    ['null', null, 'null'],
    ['an empty list', [], '[]'],
    ['an empty object', {}, '{}'],
    ['a line break', 'a\nb', '"a\\nb"'],
  ])('a value that is only %s is one row', (_, value, text) => {
    render(<Data value={value} />)
    expect(rows()).toEqual([text])
  })

  it('a name that would be hard to see is in quotes, as JSON writes it', () => {
    render(<Data value={{ '': 1, 'two\nlines': 2, 'a b': 3, plain: 4 }} />)
    expect(rows()).toEqual(['"": 1', '"two\\nlines": 2', '"a b": 3', 'plain: 4'])
  })

  it('data that holds itself is only read as far as it is opened', () => {
    const loop: { self?: unknown } = {}
    loop.self = loop
    render(<Data value={loop} defaultOpenLevels={2} />)
    expect(rows()).toHaveLength(3)
  })

  it('data that comes after nothing opens its first levels; other data keeps what is open', async () => {
    const user = setupUser()
    const { rerender } = render(<Data value={null} defaultOpenLevels={2} />)
    rerender(<Data defaultOpenLevels={2} />)
    expect(rows()).toContain('name: "Mug"')
    act(() => at('4').focus())
    await user.keyboard('{ArrowLeft}')
    expect(at('4')).toHaveAttribute('aria-expanded', 'false')
    rerender(<Data value={{ ...ORDER, id: 1043 }} defaultOpenLevels={2} />)
    expect(rows()[0]).toBe('id: 1043')
    expect(at('4')).toHaveAttribute('aria-expanded', 'false')
    rerender(<Data value={[]} defaultOpenLevels={2} />)
    rerender(<Data defaultOpenLevels={2} />)
    expect(at('4')).toHaveAttribute('aria-expanded', 'true')
  })

  it('every level can be asked for', () => {
    // A count of the levels read stops the test where the loop has no end.
    let read = 0
    const levels = { [Symbol.toPrimitive]: () => ((read += 1) > 1000 ? -1 : Infinity) } as unknown as number
    render(<Data defaultOpenLevels={levels} />)
    expect(rows()).toContain('name: "Mug"')
    expect(read).toBeLessThan(10)
  })

  it('one of label and labelledBy is asked for', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<JsonView value={1} />)).toThrow(/label or labelledBy/)
  })

  it('its words can be replaced', () => {
    render(<Data words={{ item: '1 Eintrag', fields: '{count} Felder' }} />)
    expect(rows()).toContain('items: […] 1 Eintrag')
    expect(rows()).toContain('0: {…} 2 Felder')
  })

  it('is drawn on the server', () => {
    expect(renderToString(<Data />)).toContain('Mira Okafor')
  })
})
