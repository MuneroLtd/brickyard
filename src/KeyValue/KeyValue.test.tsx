import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/a11y'
import { cascaded, declared, styleRules } from '../test/css'
import { KeyValue } from './KeyValue'

const ITEMS = [
  { id: 'placed', label: 'Placed', value: '4 Dec 2026' },
  { id: 'shipped', label: 'Shipped', value: null },
]

describe('KeyValue', () => {
  it('a dl of term/definition pairs with item parts keyed by id; passes axe', async () => {
    render(<KeyValue items={ITEMS} testId="order.facts" />)
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Placed', 'Shipped'])
    expect(screen.getAllByTestId('order.facts.item').map((i) => i.getAttribute('data-key'))).toEqual(['placed', 'shipped'])
    expect(screen.getByTestId('order.facts')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('a missing value is said in words, never blank or 0', () => {
    render(<KeyValue items={ITEMS} missingText="Not published yet" />)
    expect(screen.getAllByRole('definition')[1]).toHaveTextContent('Not published yet')
  })

  it('an item may say its own words for a missing value, over the list\'s; a missing value carries data-missing', () => {
    render(
      <KeyValue
        items={[
          { id: 'placed', label: 'Placed', value: '4 Dec 2026' },
          {
            id: 'signin',
            label: 'Last sign-in',
            value: null,
            missingText: 'Never signed in',
          },
          { id: 'shipped', label: 'Shipped', value: '' },
        ]}
        missingText="Not published yet"
        testId="test.k"
      />,
    )
    const dd = (key: string) => screen.getAllByTestId('test.k.item').find((i) => i.getAttribute('data-key') === key)?.querySelector('dd')
    expect(dd('signin')).toHaveTextContent('Never signed in')
    expect(dd('shipped')).toHaveTextContent('Not published yet')
    expect(dd('signin')).toHaveAttribute('data-missing', 'true')
    expect(dd('shipped')).toHaveAttribute('data-missing', 'true')
    expect(dd('placed')).not.toHaveAttribute('data-missing')
  })

  it('empty list: data-state=empty', () => {
    render(<KeyValue items={[]} testId="test.k" />)
    expect(screen.getByTestId('test.k')).toHaveAttribute('data-state', 'empty')
  })

  // The list is a size container, as wide as if it were empty, so a shrink-to-fit parent (justify-items:
  // start) left it 0 px wide; it takes its width from its context.
  it('the list fills its container: an inline-size container with inline-size 100%, in every layout', () => {
    render(
      <>
        <KeyValue items={ITEMS} testId="test.grid" />
        <KeyValue items={ITEMS} layout="rows" testId="test.rows" />
        <KeyValue items={ITEMS} size="figure" testId="test.figure" />
      </>,
    )
    for (const id of ['test.grid', 'test.rows', 'test.figure']) {
      expect(declared(screen.getByTestId(id), 'KeyValue', 'container-type').at(-1), id).toBe('inline-size')
      expect(declared(screen.getByTestId(id), 'KeyValue', 'inline-size').at(-1), id).toBe('100%')
    }
  })

  it('rows on a narrow list (under 22rem): the value sits under its label from the start edge, not pushed to the end', () => {
    render(<KeyValue items={ITEMS} layout="rows" />)
    const rules = styleRules().filter((r) => r.selectorText === '.by-KeyValue-rows .by-KeyValue-value' && r.style.getPropertyValue('text-align'))
    const at = (cond: string) => rules.find((r) => ((r.parentRule as (CSSRule & { conditionText?: string }) | null)?.conditionText ?? '') .includes(cond))
    expect(rules.find((r) => !(r.parentRule as (CSSRule & { conditionText?: string }) | null)?.conditionText)?.style.getPropertyValue('text-align')).toBe('end')
    expect(at('max-width: 22rem')?.style.getPropertyValue('text-align')).toBe('start')
  })

  it('rows layout has its class', () => {
    render(<KeyValue items={ITEMS} layout="rows" testId="test.k" />)
    expect(screen.getByTestId('test.k')).toHaveClass('by-KeyValue-rows')
  })
  describe('size="figure"', () => {
    const FIGS = [
      { id: 'planned', label: 'Planned', value: '4' },
      { id: 'making', label: 'Being made', value: '1' },
      { id: 'preview', label: 'In preview', value: '2' },
      { id: 'ready', label: 'Ready', value: null },
    ]

    it('label (dt) comes before the value (dd) in each item, data-size=figure on the dl; passes axe', async () => {
      render(<KeyValue size="figure" items={FIGS} testId="pipeline.counts" />)
      const list = screen.getByTestId('pipeline.counts')
      expect(list).toHaveAttribute('data-size', 'figure')
      expect(list).toHaveClass('by-KeyValue-figure')
      for (const item of screen.getAllByTestId('pipeline.counts.item')) {
        expect([...item.children].map((c) => c.tagName)).toEqual(['DT', 'DD'])
      }
      await expectNoAxeViolations()
    })

    it('the default size is data-size=default, without the figure class', () => {
      render(<KeyValue items={ITEMS} testId="test.k" />)
      expect(screen.getByTestId('test.k')).toHaveAttribute('data-size', 'default')
      expect(screen.getByTestId('test.k')).not.toHaveClass('by-KeyValue-figure')
    })

    it('figure items keep the default item inset, so figures line up with rows and a default KeyValue in a flush panel', () => {
      render(
        <>
          <KeyValue size="figure" items={FIGS} testId="test.fig" />
          <KeyValue items={ITEMS} testId="test.def" />
        </>,
      )
      const inset = (el: Element) => declared(el, 'KeyValue', 'padding').at(-1)
      const figureItem = screen.getAllByTestId('test.fig.item')[0]!
      const defaultItem = screen.getAllByTestId('test.def.item')[0]!
      expect(inset(defaultItem)).toBe('var(--space-2-5) var(--content-inset, var(--space-4))')
      expect(inset(figureItem)).toBe(inset(defaultItem))
    })

    it('a figure is never broken between its digits: an item is at least as wide as its value, the label left out of that width', () => {
      render(<KeyValue size="figure" items={FIGS} testId="test.fig" />)
      const item = screen.getAllByTestId('test.fig.item')[0]!
      expect(declared(item, 'KeyValue', 'min-width').at(-1)).toBe('fit-content')
      expect(declared(item.querySelector('dt')!, 'KeyValue', 'contain').at(-1)).toBe('inline-size')
    })

    it('a missing figure is still said in words', () => {
      render(<KeyValue size="figure" items={FIGS} missingText="None yet" testId="test.k" />)
      const ready = screen.getAllByTestId('test.k.item').find((i) => i.getAttribute('data-key') === 'ready')
      expect(ready?.querySelector('dd')).toHaveTextContent('None yet')
    })

    it.each([
      [1, 'by-KeyValue-max1'],
      [2, 'by-KeyValue-max2'],
      [3, 'by-KeyValue-max3'],
      [4, 'by-KeyValue-max4'],
      [6, 'by-KeyValue-max4'],
    ])('%i items: never more columns than items, at most four (%s)', (n, cls) => {
      const items = Array.from({ length: n }, (_, i) => ({ id: 'f' + i, label: 'Figure ' + i, value: String(i) }))
      render(<KeyValue size="figure" items={items} testId="test.k" />)
      expect(screen.getAllByTestId('test.k.item')).toHaveLength(n)
      expect(screen.getByTestId('test.k')).toHaveClass(cls)
    })
  })

  describe('columns', () => {
    const facts = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'f' + i, label: 'Fact ' + i, value: i === n - 1 ? null : 'Value ' + i }))
    const list = () => screen.getByTestId('test.k')
    const holds4 = (kind: string, cond: string) => kind === 'container' && /62\.5rem|22rem/.test(cond) && !/max-width|width </.test(cond)
    const holds2 = (kind: string, cond: string) => kind === 'container' && /22rem/.test(cond) && !/62\.5rem|max-width|width </.test(cond)
    const holds1 = (kind: string, cond: string) => kind === 'container' && /max-width: 22rem|width < 22rem/.test(cond)
    const divider = (item: HTMLElement, holds: (kind: string, cond: string) => boolean) => {
      const border = cascaded(item, 'KeyValue', 'border-bottom', holds)
      return border !== undefined && border !== '0' && border !== '0px' && !border.includes('none')
    }
    const cols = (holds: (kind: string, cond: string) => boolean) =>
      cascaded(screen.getAllByTestId('test.k.item')[0]!, 'KeyValue', '--kv-columns', (kind, cond) => holds(kind, cond))

    it('columns={4}: one column under 22rem, two from 22rem, four from a 62.5rem list; the list lays out its own items', () => {
      render(<KeyValue columns={4} items={facts(8)} testId="test.k" />)
      expect(cols(holds1)).toBe('1')
      expect(cols(holds2)).toBe('2')
      expect(cols(holds4)).toBe('4')
    })

    it.each([
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [4, '4'],
      [7, '4'],
    ])('columns={4} with %i items: never more columns than items (%s in a wide list)', (n, wide) => {
      render(<KeyValue columns={4} items={facts(n)} testId="test.k" />)
      expect(cols(holds4)).toBe(wide)
    })

    it('columns={4} dividers follow the column count: the last row has none, every other row keeps its divider', () => {
      render(<KeyValue columns={4} items={facts(6)} testId="test.k" />)
      const items = screen.getAllByTestId('test.k.item')
      const divided = (holds: (kind: string, cond: string) => boolean) => items.map((item) => divider(item, holds))
      // Four columns (rows of 4 and 2): items 5 and 6 are the last row.
      expect(divided(holds4)).toEqual([true, true, true, true, false, false])
      // Two columns (rows of 2): items 5 and 6.
      expect(divided(holds2)).toEqual([true, true, true, true, false, false])
      // One column: only the last item.
      expect(divided(holds1)).toEqual([true, true, true, true, true, false])
    })

    it('columns={4} with eight items in four columns: the second row is the last', () => {
      render(<KeyValue columns={4} items={facts(8)} testId="test.k" />)
      const items = screen.getAllByTestId('test.k.item')
      const divided = items.map((item) => divider(item, holds4))
      expect(divided).toEqual([true, true, true, true, false, false, false, false])
    })

    it('the default is columns={2}: one column under 22rem, two from there at any width, decided by the items, never by the list styling itself; passes axe', async () => {
      render(<KeyValue items={facts(8)} testId="test.k" />)
      expect(list()).toHaveClass('by-KeyValue-grid')
      expect([cols(holds1), cols(holds2), cols(holds4)]).toEqual(['1', '2', '2'])
      expect(cascaded(list(), 'KeyValue', 'grid-template-columns', holds4)).toBeUndefined()
      await expectNoAxeViolations()
    })

    it('the default grid keeps a divider under every row but the last, in one column and in two', () => {
      render(<KeyValue items={facts(4)} testId="test.k" />)
      const divided = (holds: (kind: string, cond: string) => boolean) => screen.getAllByTestId('test.k.item').map((item) => divider(item, holds))
      expect(divided(holds1)).toEqual([true, true, true, false])
      expect(divided(holds2)).toEqual([true, true, false, false])
      expect(divided(holds4)).toEqual([true, true, false, false])
    })

    it('columns={4} is a grid option: rows and figure ignore it', () => {
      render(
        <>
          <KeyValue layout="rows" columns={4} items={facts(8)} testId="test.rows" />
          <KeyValue size="figure" columns={4} items={facts(8)} testId="test.fig" />
        </>,
      )
      expect(screen.getByTestId('test.rows').className).not.toContain('by-KeyValue-cap')
      expect(screen.getByTestId('test.fig').className).not.toContain('by-KeyValue-cap')
    })
  })
})
