import { act, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { withWidth } from '../test/width'
import { DataTable, type DataTableColumn, type DataTableProps, type DataTableRow, type DataTableSort } from './DataTable'

const COLUMNS: readonly DataTableColumn[] = [
  { key: 'order', header: 'Order', isSortable: true },
  { key: 'placed', header: 'Placed', isSortable: true },
  { key: 'total', header: 'Total (£)', isSortable: true, numeric: true },
  { key: 'note', header: 'Note' },
]
const row = (id: string, placed: string, date: string, total: number, more: Partial<DataTableRow> = {}): DataTableRow => ({
  id,
  label: 'Order ' + id,
  cells: { order: 'Order ' + id, placed, total: total.toFixed(2), note: 'None' },
  sortValues: { placed: date, total },
  ...more,
})
const ROWS: readonly DataTableRow[] = [
  row('9', '12 March', '2026-03-12', 48),
  row('10', '11 March', '2026-03-11', 312.5, { isDisabled: true, disabledReason: 'It is already on its way.' }),
  row('11', '28 February', '2026-02-28', 1240),
]

const shown = () => screen.getAllByTestId('test.orders.row').map((r) => r.getAttribute('data-key'))
const header = (name: string) => screen.getByRole('columnheader', { name })
const sortButton = (name: string) => screen.getByRole('button', { name })
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name })
const count = () => screen.getByTestId('test.orders.selection-status')
const Orders = (props: Partial<DataTableProps>) => <DataTable caption="Orders" columns={COLUMNS} rows={ROWS} testId="test.orders" {...props} />

afterEach(() => {
  vi.restoreAllMocks()
})

describe('DataTable', () => {
  it('a table named by its caption, its first column the row headers; passes axe', async () => {
    render(<Orders defaultSort={{ column: 'total', direction: 'ascending' }} selectionMode="multiple" defaultSelectedKeys={['9']} />)
    expect(screen.getByRole('table', { name: 'Orders' })).toBe(screen.getByTestId('test.orders.table'))
    expect(screen.getByRole('region', { name: 'Orders' })).toHaveAttribute('data-state', 'idle')
    expect(screen.getAllByRole('rowheader')).toHaveLength(3)
    await expectNoAxeViolations()
  })

  it('is named by a heading instead; one of the two is asked for', () => {
    const { unmount } = render(
      <>
        <h2 id="orders-heading">New orders</h2>
        <DataTable labelledBy="orders-heading" columns={COLUMNS} rows={ROWS} />
      </>,
    )
    expect(screen.getByRole('table', { name: 'New orders' })).toBeInTheDocument()
    unmount()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<DataTable columns={COLUMNS} rows={ROWS} />)).toThrow(/caption or labelledBy/)
  })

  describe('sorting', () => {
    it('a header sorts by its values, ascending then descending; aria-sort is on that header only, and the sort is announced', async () => {
      const user = setupUser()
      const onSortChange = vi.fn<(sort: DataTableSort) => void>()
      render(<Orders onSortChange={onSortChange} />)
      const marked = () => screen.getAllByRole('columnheader').filter((h) => h.hasAttribute('aria-sort'))
      expect(shown()).toEqual(['9', '10', '11'])
      expect(marked()).toHaveLength(0)
      expect(screen.getByTestId('test.orders.sort-status')).toBeEmptyDOMElement()

      await user.click(sortButton('Placed'))
      expect(shown()).toEqual(['11', '10', '9'])
      expect(marked()).toEqual([header('Placed')])
      expect(header('Placed')).toHaveAttribute('aria-sort', 'ascending')
      expect(screen.getByTestId('test.orders.sort-status')).toHaveTextContent('Sorted by Placed, ascending')

      await user.click(sortButton('Placed'))
      expect(shown()).toEqual(['9', '10', '11'])
      expect(header('Placed')).toHaveAttribute('aria-sort', 'descending')

      await user.click(sortButton('Total (£)'))
      expect(marked()).toEqual([header('Total (£)')])
      expect(onSortChange.mock.calls.map(([s]) => s)).toEqual([
        { column: 'placed', direction: 'ascending' },
        { column: 'placed', direction: 'descending' },
        { column: 'total', direction: 'ascending' },
      ])
      expect(within(header('Note')).queryByRole('button')).toBeNull()
    })

    it('text sorts as people count (Order 9 before Order 10); a row with no value comes last both ways', async () => {
      const user = setupUser()
      render(<Orders rows={[{ id: 'none', label: 'Draft', cells: { order: null } }, ...[...ROWS].reverse()]} />)
      await user.click(sortButton('Order'))
      expect(shown()).toEqual(['9', '10', '11', 'none'])
      await user.click(sortButton('Order'))
      expect(shown()).toEqual(['11', '10', '9', 'none'])
    })

    it('the server sorts: the rows keep the order they came in, and the app is told', async () => {
      const user = setupUser()
      const onSortChange = vi.fn()
      render(<Orders sortMode="server" sort={{ column: 'total', direction: 'ascending' }} onSortChange={onSortChange} rows={[...ROWS].reverse()} />)
      expect(shown()).toEqual(['11', '10', '9'])
      await user.click(sortButton('Total (£)'))
      expect(onSortChange).toHaveBeenCalledWith({ column: 'total', direction: 'descending' })
      expect(shown()).toEqual(['11', '10', '9'])
      // Controlled: nothing changes until the app says so.
      expect(header('Total (£)')).toHaveAttribute('aria-sort', 'ascending')
    })

    it('the sort is announced once the rows have come, not while they load', () => {
      const sort = { column: 'total', direction: 'ascending' } as const
      const { rerender } = render(<Orders sortMode="server" sort={sort} isBusy />)
      expect(screen.getByTestId('test.orders.sort-status')).toBeEmptyDOMElement()
      rerender(<Orders sortMode="server" sort={sort} />)
      expect(screen.getByTestId('test.orders.sort-status')).toHaveTextContent('Sorted by Total (£), ascending')
    })

    it('sort={null} is controlled and unsorted', async () => {
      const user = setupUser()
      render(<Orders sort={null} />)
      await user.click(sortButton('Order'))
      expect(header('Order')).not.toHaveAttribute('aria-sort')
    })
  })

  describe('selection', () => {
    it('each checkbox is named by its row; select all skips the disabled row, and shows partly on', async () => {
      const user = setupUser()
      const onSelectionChange = vi.fn()
      render(<Orders selectionMode="multiple" onSelectionChange={onSelectionChange} />)
      const all = box('Select all rows shown')
      expect(count()).toHaveTextContent('None selected')
      expect(box('Order 10')).toBeDisabled()
      expect(screen.getByTestId('test.orders.reason')).toHaveTextContent('It is already on its way.')

      await user.click(box('Order 9'))
      expect(count()).toHaveTextContent('1 selected')
      expect(count()).toHaveAttribute('role', 'status')
      expect(all.indeterminate).toBe(true)
      expect(screen.getAllByTestId('test.orders.row')[0]).toHaveAttribute('data-selected', 'true')

      await user.click(all)
      expect(onSelectionChange).toHaveBeenLastCalledWith(['9', '11'])
      expect(all.indeterminate).toBe(false)
      expect(all).toBeChecked()
      expect(box('Order 10')).not.toBeChecked()

      await user.click(all)
      expect(onSelectionChange).toHaveBeenLastCalledWith([])
      expect(all).not.toBeChecked()
    })

    it('what is selected on another page stays selected, and counts', async () => {
      const user = setupUser()
      const onSelectionChange = vi.fn()
      render(<Orders selectionMode="multiple" defaultSelectedKeys={['500']} onSelectionChange={onSelectionChange} />)
      const all = box('Select all rows shown')
      expect(all.indeterminate).toBe(false)
      expect(count()).toHaveTextContent('1 selected')
      await user.click(all)
      expect(onSelectionChange).toHaveBeenLastCalledWith(['500', '9', '11'])
      await user.click(all)
      expect(onSelectionChange).toHaveBeenLastCalledWith(['500'])
    })

    it('single: a second row takes the place of the first, there is no select all, and a press again clears it', async () => {
      const user = setupUser()
      const onSelectionChange = vi.fn()
      render(<Orders selectionMode="single" onSelectionChange={onSelectionChange} />)
      expect(screen.queryByTestId('test.orders.select-all')).toBeNull()
      expect(header('Select')).toBeInTheDocument()
      await user.click(box('Order 9'))
      await user.click(box('Order 11'))
      expect(onSelectionChange).toHaveBeenLastCalledWith(['11'])
      expect(box('Order 9')).not.toBeChecked()
      await user.click(box('Order 11'))
      expect(onSelectionChange).toHaveBeenLastCalledWith([])
    })

    it('controlled: it draws the keys it is given', async () => {
      const user = setupUser()
      render(<Orders selectionMode="multiple" selectedKeys={['9']} />)
      await user.click(box('Order 11'))
      expect(box('Order 11')).not.toBeChecked()
      expect(box('Order 9')).toBeChecked()
    })

    it('the selection stays with its rows through a sort', async () => {
      const user = setupUser()
      render(<Orders selectionMode="multiple" defaultSelectedKeys={['9']} />)
      await user.click(sortButton('Placed'))
      expect(shown()).toEqual(['11', '10', '9'])
      expect(box('Order 9')).toBeChecked()
    })

    it('the actions are there while anything is selected; when they go with focus in them, the count takes it', async () => {
      const user = setupUser()
      function App() {
        const [keys, setKeys] = useState<readonly string[]>([])
        return <Orders selectionMode="multiple" selectedKeys={keys} onSelectionChange={setKeys} selectionActions={<Button onPress={() => setKeys([])}>Archive</Button>} />
      }
      render(<App />)
      expect(screen.queryByTestId('test.orders.selection-actions')).toBeNull()
      await user.click(box('Order 9'))
      act(() => screen.getByRole('button', { name: 'Archive' }).focus())
      await user.keyboard('{Enter}')
      expect(screen.queryByTestId('test.orders.selection-actions')).toBeNull()
      expect(count()).toHaveFocus()
    })

    it('in a form, the ids selected are sent under its name', () => {
      render(
        <form data-testid="test.form">
          <Orders selectionMode="multiple" name="order" defaultSelectedKeys={['9', '11']} />
        </form>,
      )
      expect(new FormData(screen.getByTestId<HTMLFormElement>('test.form')).getAll('order')).toEqual(['9', '11'])
    })
  })

  it('a form that is reset puts back the selection it started with, once, whatever was drawn since', async () => {
    const user = setupUser()
    const onSelectionChange = vi.fn()
    const rows = [row('9', '12 March', '2026-03-12', 48), row('11', '1 March', '2026-03-01', 5), row('12', '2 March', '2026-03-02', 6)]
    const Form = ({ page }: { readonly page: readonly DataTableRow[] }) => (
      <form data-testid="form">
        <Orders rows={page} selectionMode="multiple" defaultSelectedKeys={['9']} name="order" onSelectionChange={onSelectionChange} />
        <button type="reset">Undo</button>
      </form>
    )
    const sent = () => new FormData(screen.getByTestId<HTMLFormElement>('form')).getAll('order')
    const { rerender } = render(<Form page={rows.slice(0, 2)} />)
    await user.click(box('Order 9'))
    await user.click(box('Order 11'))
    // A row that comes while others are selected.
    rerender(<Form page={rows} />)
    await user.click(box('Order 12'))
    onSelectionChange.mockClear()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(sent()).toEqual(['9'])
    expect(box('Order 9')).toBeChecked()
    expect(count()).toHaveTextContent('1 selected')
    expect(onSelectionChange).toHaveBeenCalledExactlyOnceWith(['9'])
    // The next press counts again.
    await user.click(box('Order 11'))
    expect(sent()).toEqual(['9', '11'])
  })

  it('a column with nothing to sort by: said to the developer, and never announced as sorted', async () => {
    const user = setupUser()
    const rows = ROWS.map((r) => ({ ...r, cells: { ...r.cells, order: <a href="/orders">{r.label}</a> } }))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Orders rows={rows} />)).toThrow('DataTable: the column "order" is sortable, but its cells are elements: give its rows sortValues.order.')
    vi.stubEnv('NODE_ENV', 'production')
    try {
      render(<Orders rows={rows} />)
      await user.click(sortButton('Order'))
      expect(header('Order')).not.toHaveAttribute('aria-sort')
      expect(screen.getByTestId('test.orders.sort-status')).toBeEmptyDOMElement()
    } finally {
      vi.unstubAllEnvs()
    }
    // A value that is there and empty is a value given.
    render(<Orders rows={rows.map((r) => ({ ...r, sortValues: { ...r.sortValues, order: '' } }))} caption="Empty" testId="test.empty" />)
    // Sorted by a server, or by sortValues, the cells may be anything.
    render(<Orders rows={rows} sortMode="server" sort={{ column: 'order', direction: 'ascending' }} caption="Server" testId="test.server" />)
    render(<Orders rows={rows.map((r) => ({ ...r, sortValues: { ...r.sortValues, order: r.id } }))} caption="Values" testId="test.values" />)
  })

  it('the keyboard: Tab goes from control to control, Space selects, Enter sorts, and arrows move nothing', async () => {
    const user = setupUser()
    render(<Orders selectionMode="multiple" />)
    await user.tab()
    expect(screen.getByRole('region')).toHaveFocus()
    await user.tab()
    expect(box('Select all rows shown')).toHaveFocus()
    await user.tab()
    expect(sortButton('Order')).toHaveFocus()
    await user.keyboard('{ArrowRight}{ArrowDown}')
    expect(sortButton('Order')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(header('Order')).toHaveAttribute('aria-sort', 'ascending')
    await user.tab()
    await user.tab()
    await user.tab()
    expect(box('Order 9')).toHaveFocus()
    await user.keyboard(' ')
    expect(box('Order 9')).toBeChecked()
  })

  it('stacked: the sort and select-all controls stand above the rows, the sorted one says which way, and aria-sort stays; passes axe', async () => {
    const user = setupUser()
    withWidth(320)
    render(<Orders narrowLayout="stack" selectionMode="multiple" defaultSort={{ column: 'placed', direction: 'ascending' }} />)
    expect(screen.getByTestId('test.orders')).toHaveAttribute('data-layout', 'stacked')
    const table = screen.getByRole('table')
    expect(within(table).queryByRole('button')).toBeNull()
    expect(within(table).getAllByRole('checkbox')).toHaveLength(3)
    expect(header('Placed')).toHaveAttribute('aria-sort', 'ascending')
    const group = screen.getByRole('group', { name: 'Sort by' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Order', 'Placed, ascending', 'Total (£)'])
    await user.click(within(group).getByRole('button', { name: 'Placed, ascending' }))
    expect(shown()).toEqual(['9', '10', '11'])
    await user.click(box('Select all rows shown'))
    expect(count()).toHaveTextContent('2 selected')
    await expectNoAxeViolations()
  })

  it('at a wide size a stackable table is a table, its sort buttons in its headers', () => {
    withWidth(1000)
    render(<Orders narrowLayout="stack" />)
    expect(screen.getByTestId('test.orders')).toHaveAttribute('data-layout', 'table')
    expect(within(header('Order')).getByRole('button')).toBeInTheDocument()
    expect(screen.queryByRole('group')).toBeNull()
  })

  it.each([
    ['loading', { rows: [], isBusy: true, loadingText: 'Loading orders…' }, 'test.orders.loading', 'Loading orders…'],
    ['empty', { rows: [], emptyText: 'No orders yet.' }, 'test.orders.empty', 'No orders yet.'],
  ] as const)('%s, as Table: the words, the state, and nothing to select', (state, props, part, words) => {
    render(<Orders {...props} selectionMode="multiple" />)
    expect(screen.getByTestId('test.orders')).toHaveAttribute('data-state', state)
    expect(screen.getByTestId(part)).toHaveTextContent(words)
    expect(box('Select all rows shown')).toBeDisabled()
    expect(box('Select all rows shown')).not.toBeChecked()
  })

  it('a failed refresh keeps the rows, under what failed', () => {
    render(<Orders error={<p>The orders could not be refreshed.</p>} />)
    expect(screen.getByTestId('test.orders')).toHaveAttribute('data-state', 'error')
    expect(shown()).toHaveLength(3)
    expect(screen.getByText('The orders could not be refreshed.')).toBeInTheDocument()
  })

  it('its words can be replaced', async () => {
    const user = setupUser()
    render(
      <Orders
        selectionMode="multiple"
        words={{ selectAll: 'Alle Zeilen auswählen', noneSelected: 'Nichts ausgewählt', selected: '{count} ausgewählt', sorted: 'Sortiert nach {column}, {direction}', ascending: 'aufsteigend' }}
      />,
    )
    expect(count()).toHaveTextContent('Nichts ausgewählt')
    await user.click(box('Alle Zeilen auswählen'))
    expect(count()).toHaveTextContent('2 ausgewählt')
    await user.click(sortButton('Order'))
    expect(screen.getByTestId('test.orders.sort-status')).toHaveTextContent('Sortiert nach Order, aufsteigend')
  })

  it('why a row cannot be selected is said only where rows can be', () => {
    render(<Orders />)
    expect(screen.queryByTestId('test.orders.reason')).toBeNull()
  })

  it('the budget for many rows: a selectable row is five elements and its cells, and a tick redraws one of them', async () => {
    const many = Array.from({ length: 100 }, (_, n) => ({ id: String(n), label: 'Order ' + n, cells: { order: 'Order ' + n } }))
    const user = setupUser()
    const { container } = render(<Orders columns={[{ key: 'order', header: 'Order' }]} rows={many} selectionMode="multiple" />)
    // The row, the checkbox's cell, its label, its input and its mark; then one cell a column.
    expect(container.querySelectorAll('tbody, tbody *')).toHaveLength(1 + 100 * (5 + 1))
    const changed = new Set<Element>()
    const watch = new MutationObserver((all) => {
      for (const m of all) changed.add((m.target as Element).closest('tbody tr') ?? container)
    })
    watch.observe(container, { subtree: true, childList: true, attributes: true })
    await user.click(box('Order 7'))
    for (const m of watch.takeRecords()) changed.add((m.target as Element).closest('tbody tr') ?? container)
    watch.disconnect()
    expect([...changed].filter((e) => e !== container)).toEqual([screen.getAllByTestId('test.orders.row')[7]])
  })

  it('a row pressed with a pointer has focus, and a disabled row takes no press', async () => {
    const user = setupUser()
    const onSelectionChange = vi.fn()
    render(<Orders selectionMode="multiple" onSelectionChange={onSelectionChange} />)
    await user.click(box('Order 9'))
    expect(box('Order 9')).toHaveFocus()
    onSelectionChange.mockClear()
    await user.click(box('Order 10'))
    expect(onSelectionChange).not.toHaveBeenCalled()
    const parts = screen.getAllByTestId('test.orders.select')
    expect(parts.map((e) => [e.getAttribute('data-key'), e.getAttribute('data-state'), e.hasAttribute('data-selected')])).toEqual([
      ['9', 'idle', true],
      ['10', 'disabled', false],
      ['11', 'idle', false],
    ])
  })

  it('is drawn sorted on the server, from data alone', () => {
    const html = renderToString(<Orders defaultSort={{ column: 'total', direction: 'descending' }} />)
    expect(html.indexOf('Order 11')).toBeLessThan(html.indexOf('Order 10'))
    expect(html).toContain('aria-sort="descending"')
  })
})
