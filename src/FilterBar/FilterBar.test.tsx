import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { type ReactNode, useState } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BrickyardProvider } from '../BrickyardProvider'
import { CheckboxGroup } from '../Checkbox'
import { LoadFailure } from '../EmptyState'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { TextField } from '../TextField'
import { FilterBar, type FilterBarProps } from './FilterBar'
import type { FilterBarFilter, FilterValue } from './address'

const FILTERS: readonly FilterBarFilter[] = [
  { key: 'status', label: 'Status', values: { open: 'Open', late: 'Late' } },
  { key: 'customer', label: 'Customer' },
]
const OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'late', label: 'Late' },
]
const fields = (value: FilterValue): ReactNode => (
  <>
    <CheckboxGroup name="status" label="Status" options={OPTIONS} defaultValue={[...(value.status ?? [])]} />
    <TextField name="customer" label="Customer" defaultValue={value.customer?.[0] ?? ''} />
  </>
)
const SET: FilterValue = { status: ['open', 'late'], customer: ['Ada'] }

const Orders = (props: Partial<FilterBarProps>) => (
  <FilterBar label="Filter orders" filters={FILTERS} testId="orders.filters" {...props}>
    {props.children ?? fields}
  </FilterBar>
)
/** As an app that holds the filters. */
function Held({ start = SET, onChange, ...props }: Partial<FilterBarProps> & { readonly start?: FilterValue }) {
  const [value, setValue] = useState(start)
  return (
    <Orders
      {...props}
      value={value}
      onChange={(next) => {
        onChange?.(next)
        setValue(next)
      }}
    />
  )
}

const root = () => screen.getByTestId('orders.filters')
const opener = () => screen.getByTestId('orders.filters.open')
const count = () => screen.getByTestId('orders.filters.count')
const chips = () => screen.queryAllByRole('row').map((chip) => chip.textContent)
const removeOf = (chip: string) => screen.getByRole('button', { name: 'Remove filter ' + chip })
/** Longer than the count waits before it is said again. */
const settle = () => act(async () => new Promise((done) => setTimeout(done, 500)))

/** Everything the live region is given after this is called: a screen reader reads each once. */
function listen(): readonly string[] {
  const said: string[] = []
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) if (node.textContent) said.push(node.textContent)
      if (record.type === 'characterData' && record.target.textContent) said.push(record.target.textContent)
    }
  }).observe(count(), { childList: true, characterData: true, subtree: true })
  return said
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('FilterBar', () => {
  it('is a named group with a chip for each value, in the order of the filters; passes axe', async () => {
    render(<Orders value={{ customer: ['Ada'], status: ['open', 'late'] }} resultCount={42} />)
    expect(screen.getByRole('group', { name: 'Filter orders' })).toBe(root())
    expect(root()).toHaveAttribute('data-state', 'idle')
    expect(root()).toHaveAttribute('data-filtered', 'true')
    expect(opener()).toHaveAccessibleName('Filters, 3 set')
    expect(screen.getByRole('grid', { name: 'Filters set' })).toBeInTheDocument()
    expect(chips()).toEqual(['Status: Open', 'Status: Late', 'Customer: Ada'])
    expect(count()).toHaveTextContent('42 results')
    await expectNoAxeViolations()
  })

  it('with no filter set it has no chips and no Clear all; the panel passes axe', async () => {
    const user = setupUser()
    render(<Orders resultCount={1} />)
    expect(opener()).toHaveAccessibleName('Filters')
    expect(root()).not.toHaveAttribute('data-filtered')
    expect(screen.queryByRole('grid')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull()
    await user.click(opener())
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument()
    await expectNoAxeViolations()
  })

  it('nothing changes until Show results; then once, with every filter, and focus goes back to the button', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Orders defaultValue={{ status: ['open'] }} onChange={onChange} />)
    await user.click(opener())
    expect(screen.getByRole('checkbox', { name: 'Open' })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Late' }))
    await user.type(screen.getByRole('textbox', { name: 'Customer' }), '  Ada  ')
    expect(onChange).not.toHaveBeenCalled()
    await user.dblClick(screen.getByRole('button', { name: 'Show results' }))
    expect(onChange.mock.calls).toEqual([[{ status: ['open', 'late'], customer: ['Ada'] }]])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(opener()).toHaveFocus())
    expect(chips()).toEqual(['Status: Open', 'Status: Late', 'Customer: Ada'])
  })

  it('Enter in a text box applies', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Orders onChange={onChange}>{() => <TextField name="customer" label="Customer" />}</Orders>)
    await user.click(opener())
    await user.type(screen.getByRole('textbox', { name: 'Customer' }), 'Ada{Enter}')
    expect(onChange.mock.calls).toEqual([[{ customer: ['Ada'] }]])
  })

  it.each(['Escape', 'Close'])('%s keeps the filters as they were, and the panel starts from them again', async (way) => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Orders defaultValue={{ status: ['open'] }} onChange={onChange} />)
    await user.click(opener())
    await user.click(screen.getByRole('checkbox', { name: 'Open' }))
    if (way === 'Escape') await user.keyboard('{Escape}')
    else await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onChange).not.toHaveBeenCalled()
    await waitFor(() => expect(opener()).toHaveFocus())
    await user.click(opener())
    expect(screen.getByRole('checkbox', { name: 'Open' })).toBeChecked()
  })

  it('Show results with nothing changed closes the panel and changes nothing', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Orders value={SET} onChange={onChange} />)
    await user.click(opener())
    await user.click(screen.getByRole('button', { name: 'Show results' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(onChange).not.toHaveBeenCalled()
  })

  it('what a field refuses keeps the panel open', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Orders onChange={onChange}>{() => <TextField name="customer" label="Customer" isRequired errorMessage="Enter a customer." />}</Orders>)
    await user.click(opener())
    await user.click(screen.getByRole('button', { name: 'Show results' }))
    expect(screen.getByRole('link', { name: 'Enter a customer.' })).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('the panel starts from the filters set now, after the address changed', async () => {
    const user = setupUser()
    const { rerender } = render(<Orders value={{ status: ['open'] }} />)
    rerender(<Orders value={{ status: ['late'] }} />)
    await user.click(opener())
    expect(screen.getByRole('checkbox', { name: 'Open' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Late' })).toBeChecked()
  })

  it('a chip taken off acts at once, and focus goes to the next one, then to the one before, then to the button', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Held onChange={onChange} />)
    await user.click(removeOf('Status: Late'))
    expect(onChange).toHaveBeenLastCalledWith({ status: ['open'], customer: ['Ada'] })
    expect(chips()).toEqual(['Status: Open', 'Customer: Ada'])
    expect(screen.getByRole('row', { name: 'Customer: Ada' })).toHaveFocus()
    await user.keyboard('{Delete}')
    expect(onChange).toHaveBeenLastCalledWith({ status: ['open'] })
    expect(screen.getByRole('row', { name: 'Status: Open' })).toHaveFocus()
    await user.keyboard('{Backspace}')
    expect(onChange).toHaveBeenLastCalledWith({})
    expect(opener()).toHaveFocus()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('the arrow keys go from chip to chip', async () => {
    const user = setupUser()
    render(<Held />)
    await user.click(removeOf('Status: Open'))
    expect(screen.getByRole('row', { name: 'Status: Late' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('row', { name: 'Customer: Ada' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('row', { name: 'Status: Late' })).toHaveFocus()
  })

  it('the first chips taken off one after the other: focus follows on', async () => {
    const user = setupUser()
    render(<Held />)
    await user.click(removeOf('Status: Open'))
    expect(screen.getByRole('row', { name: 'Status: Late' })).toHaveFocus()
    await user.keyboard('{Delete}')
    expect(screen.getByRole('row', { name: 'Customer: Ada' })).toHaveFocus()
  })

  it('Clear all takes every filter off once, and focus goes to the button', async () => {
    const user = setupUser()
    const onChange = vi.fn()
    render(<Held onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(onChange.mock.calls).toEqual([[{}]])
    expect(chips()).toEqual([])
    expect(opener()).toHaveFocus()
  })

  it('no value goes into the markup but as words, and a chip keeps its id when another goes', async () => {
    const user = setupUser()
    render(<Held start={{ status: ['open'], customer: ['Ada Example', 'Grace'] }} />)
    const keyOf = (name: string) => screen.getByRole('row', { name }).getAttribute('data-key')
    const before = keyOf('Customer: Grace')
    // React Aria names a chip's row with aria-label: the words on it, read by a screen reader and nothing else.
    const markup = [...root().querySelectorAll('*')].flatMap((el) => el.getAttributeNames().map((name) => name + '=' + el.getAttribute(name)))
    expect(markup.filter((attribute) => /Ada|Grace/.test(attribute))).toEqual(['aria-label=Customer: Ada Example', 'aria-label=Customer: Grace'])
    await user.click(removeOf('Customer: Ada Example'))
    expect(keyOf('Customer: Grace')).toBe(before)
  })

  it('hostile values are text: markup, braces, and the names every object has', () => {
    render(<Orders value={{ status: ['constructor', '{label}'], customer: ['<img src=x onerror=alert(1)>'], admin: ['1'] }} />)
    expect(chips()).toEqual(['Status: constructor', 'Status: {label}', 'Customer: <img src=x onerror=alert(1)>'])
    expect(root().querySelector('img')).toBeNull()
  })

  it('a value that turns text round is set apart from the words beside it', () => {
    render(<Orders value={{ customer: ['\u202egnp.exe', '\u05d3\u05e0\u05d4'] }} />)
    expect(chips()).toEqual(['Customer: \u2068\u202egnp.exe\u2069', 'Customer: \u2068\u05d3\u05e0\u05d4\u2069'])
  })

  it('a value given twice is one chip, and an empty one none', () => {
    render(<Orders value={{ status: ['open', 'open', ''] }} />)
    expect(chips()).toEqual(['Status: Open'])
  })

  describe('the count', () => {
    it('is said once when the filters and the results change together', async () => {
      const { rerender } = render(<Orders value={{}} resultCount={42} />)
      const said = listen()
      rerender(<Orders value={{ status: ['open'] }} resultCount={7} />)
      await settle()
      expect(said).toEqual(['7 results'])
    })

    it('stays while new results load, and the new one is said once when they are in', async () => {
      const { rerender } = render(<Orders value={{}} resultCount={42} />)
      const said = listen()
      rerender(<Orders value={{ status: ['open'] }} resultCount={42} isBusy />)
      expect(root()).toHaveAttribute('data-state', 'loading')
      expect(count()).toHaveTextContent('42 results')
      expect(root()).toHaveTextContent('Loading results…')
      await settle()
      expect(said).toEqual([])
      rerender(<Orders value={{ status: ['open'] }} resultCount={0} />)
      await settle()
      expect(said).toEqual(['No results'])
      expect(root()).toHaveAttribute('data-state', 'empty')
    })

    it('the same number after other filters is said again, once, and not before an isBusy that comes a moment late', async () => {
      const { rerender } = render(<Orders value={{}} resultCount={42} />)
      const said = listen()
      rerender(<Orders value={{ status: ['open'] }} resultCount={42} />)
      rerender(<Orders value={{ status: ['open'] }} resultCount={42} isBusy />)
      await settle()
      expect(said).toEqual([])
      rerender(<Orders value={{ status: ['open'] }} resultCount={42} />)
      await settle()
      expect(said).toEqual(['42 results'])
      await settle()
      expect(said).toEqual(['42 results'])
    })

    it('is not said when the page only renders again, or while a box is being filled in', async () => {
      const user = setupUser()
      const { rerender } = render(<Orders value={SET} resultCount={42} />)
      const said = listen()
      rerender(<Orders value={{ ...SET }} resultCount={42} />)
      await user.click(opener())
      await user.type(screen.getByRole('textbox', { name: 'Customer' }), ' Example')
      await settle()
      expect(said).toEqual([])
    })

    it('0, 1 and 1,000, in the reader’s language', () => {
      const { rerender } = render(<Orders resultCount={0} />)
      expect(count()).toHaveTextContent('No results')
      expect(root()).toHaveAttribute('data-state', 'idle')
      rerender(<Orders resultCount={1} />)
      expect(count()).toHaveTextContent('1 result')
      rerender(<Orders resultCount={1000} />)
      expect(count()).toHaveTextContent('1,000 results')
      rerender(<Orders resultCount={null} />)
      expect(count()).toBeEmptyDOMElement()
      rerender(
        <BrickyardProvider locale="de">
          <Orders resultCount={1000} words={{ results: '{count} Treffer' }} />
        </BrickyardProvider>,
      )
      expect(count()).toHaveTextContent('1.000 Treffer')
    })
  })

  it('a failure takes the place of the count', () => {
    render(<Orders value={SET} resultCount={42} error={<LoadFailure title="The orders could not be loaded." onRetry={() => undefined} />} />)
    expect(root()).toHaveAttribute('data-state', 'error')
    expect(count()).toBeEmptyDOMElement()
    expect(within(screen.getByTestId('orders.filters.error')).getByRole('button')).toBeInTheDocument()
    expect(chips()).toHaveLength(3)
  })

  it('every word can be replaced', async () => {
    const user = setupUser()
    const words = { open: 'a1', openWithCount: 'b2 {count}', panelTitle: 'c3', close: 'd4', apply: 'e5', clear: 'f6', chips: 'g7', chip: '{value} h8 {label}', remove: 'i9', oneResult: 'j1', results: 'k2 {count}', noResults: 'l3', loading: 'm4' }
    const { rerender } = render(<Orders value={{ status: ['open'] }} resultCount={5} isBusy words={words} />)
    expect(root()).toHaveTextContent('b2 1g7Open h8 Statusf6k2 5m4')
    expect(screen.getByRole('grid', { name: 'g7' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'i9 Open h8 Status' })).toBeInTheDocument()
    rerender(<Orders value={{}} resultCount={0} words={words} />)
    expect(root()).toHaveTextContent('a1l3')
    rerender(<Orders value={{}} resultCount={1} words={words} />)
    expect(root()).toHaveTextContent('a1j1')
    await user.click(opener())
    const panel = screen.getByRole('dialog', { name: 'c3' })
    expect(within(panel).getAllByRole('button').map((button) => button.textContent)).toEqual(['d4', 'e5'])
  })

  it('a hundred filters set', () => {
    render(<Orders value={{ customer: Array.from({ length: 100 }, (_, i) => 'Customer ' + i) }} />)
    expect(chips()).toHaveLength(100)
    expect(opener()).toHaveAccessibleName('Filters, 100 set')
  })

  it('renders on a server, and the page takes it over', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const place = document.createElement('div')
    place.innerHTML = renderToString(<Orders value={SET} resultCount={42} />)
    expect(place).toHaveTextContent('Filters, 3 set')
    expect(place).toHaveTextContent('42 results')
    document.body.append(place)
    const { unmount } = render(<Orders value={SET} resultCount={42} />, { container: place, hydrate: true })
    expect(chips()).toHaveLength(3)
    expect(errors).not.toHaveBeenCalled()
    unmount()
    place.remove()
  })

  it('a form around the bar does not get the panel’s submit', async () => {
    const user = setupUser()
    const outer = vi.fn((event: { readonly preventDefault: () => void }) => event.preventDefault())
    render(
      <form onSubmit={outer}>
        <Orders />
      </form>,
    )
    await user.click(opener())
    fireEvent.submit(screen.getByRole<HTMLInputElement>('textbox', { name: 'Customer' }).form ?? document.body)
    expect(outer).not.toHaveBeenCalled()
  })

  it('imports neither DataTable nor a field', () => {
    const source = readFileSync(path.join(import.meta.dirname, 'FilterBar.tsx'), 'utf8')
    const parts = [...source.matchAll(/from '\.\.\/([A-Z]\w+)\//g)].map((found) => found[1])
    expect(parts).toEqual(['Button', 'Drawer', 'Form', 'TagGroup'])
  })
})
