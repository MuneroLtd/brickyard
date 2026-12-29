import { render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../Button'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { declared, styleRules } from '../test/css'
import { withWidth } from '../test/width'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { Table, type TableColumn } from './Table'

interface Job {
  readonly id: string
  readonly name: string
  readonly seconds: number
}

const COLUMNS: readonly TableColumn<Job>[] = [
  { key: 'name', header: 'Job', cell: (j) => j.name, isRowHeader: true },
  { key: 'seconds', header: 'Took (s)', numeric: true, cell: (j) => j.seconds.toFixed(1) },
]
const ROWS: readonly Job[] = [
  { id: 'j1', name: 'Render 004', seconds: 412.5 },
  { id: 'j2', name: 'Captions 004', seconds: 18 },
]

describe('Table', () => {
  it('a table named by its caption, column and row headers, rows keyed; passes axe', async () => {
    render(<Table caption="Jobs this week" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} testId="jobs.table" />)
    const table = screen.getByRole('table', { name: 'Jobs this week' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Job', 'Took (s)'])
    expect(within(table).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['Render 004', 'Captions 004'])
    expect(screen.getAllByTestId('jobs.table.row').map((r) => r.getAttribute('data-key'))).toEqual(['j1', 'j2'])
    expect(screen.getByTestId('jobs.table')).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('the scroll region is focusable and named for keyboard scrolling', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} />)
    const region = screen.getByRole('region', { name: 'Jobs' })
    expect(region).toHaveAttribute('tabindex', '0')
  })

  it('the scroll region is never rounder than a card, so a pill control radius does not clip the caption, headers and cells at its corners', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} testId="test.t" />)
    expect(declared(screen.getByTestId('test.t'), 'Table', 'border-radius').at(-1)).toBe('min(var(--radius-control), var(--radius-card))')
  })

  it('numeric cells carry the numeric class', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} />)
    expect(screen.getByText('412.5')).toHaveClass('by-Table-num')
  })

  it('empty: one row saying why; data-state=empty', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={[]} rowKey={(j) => j.id} emptyText="No jobs have run yet." testId="test.t" />)
    expect(screen.getByTestId('test.t.empty')).toHaveTextContent('No jobs have run yet.')
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'empty')
  })

  it('labelledBy: a heading outside the table names the scroll region and the table, with no caption; passes axe', async () => {
    render(
      <>
        <h2 id="system.health-heading">Health checks</h2>
        <Table labelledBy="system.health-heading" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} testId="test.t" />
      </>,
    )
    expect(screen.getByRole('table', { name: 'Health checks' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Health checks' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('test.t').querySelector('caption')).toBeNull()
    await expectNoAxeViolations()
  })

  it('a table with neither a caption nor labelledBy is refused, and so is one with both', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Table columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} />)).toThrow(/caption or labelledBy/)
    expect(() => render(<Table caption="Jobs" labelledBy="h" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} />)).toThrow(/caption or labelledBy/)
    spy.mockRestore()
  })

  it('the table element is a part', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} testId="test.t" />)
    expect(screen.getByTestId('test.t.table')).toBe(screen.getByRole('table'))
  })

  it('loading with no rows yet: one row saying so in words, the table aria-busy', () => {
    render(
      <Table
        caption="Checks"
        columns={COLUMNS}
        rows={[]}
        rowKey={(j) => j.id}
        isBusy
        loadingText="Loading checks…"
        testId="test.t"
      />,
    )
    const cell = screen.getByTestId('test.t.loading')
    expect(cell).toHaveTextContent('Loading checks…')
    expect(cell).toHaveAttribute('colspan', '2')
    expect(screen.queryByTestId('test.t.empty')).toBeNull()
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
  })

  it('loading words default to "Loading…"; a busy table that has rows keeps them', () => {
    const { rerender } = render(<Table caption="Jobs" columns={COLUMNS} rows={[]} rowKey={(j) => j.id} isBusy testId="test.t" />)
    expect(screen.getByTestId('test.t.loading')).toHaveTextContent('Loading…')
    rerender(<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} isBusy testId="test.t" />)
    expect(screen.queryByTestId('test.t.loading')).toBeNull()
    expect(screen.getAllByTestId('test.t.row')).toHaveLength(2)
  })

  it('loading: aria-busy on the table, data-state=loading', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={[]} rowKey={(j) => j.id} isBusy testId="test.t" />)
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByTestId('test.t')).toHaveAttribute('data-state', 'loading')
  })
})

// narrowLayout="stack". jsdom lays nothing out, so the region's
// width comes from withWidth (getBoundingClientRect, as Grid.test) and its overflow from stubbed scroll sizes; where
// each label sits, the divided rows and the page's sideways scroll are measured in a browser.
interface Export {
  readonly id: string
  readonly name: string
  readonly status: string
  readonly took: number
}

const EXPORTS: readonly Export[] = [
  { id: 'e1', name: 'Quarterly report', status: 'done', took: 412.5 },
  { id: 'e2', name: 'Captions', status: 'failed', took: 18 },
  { id: 'e3', name: 'Brand pack', status: 'running', took: 3 },
]

const NAME = { key: 'name', header: 'Export', cell: (e: Export) => e.name } as const
const STATUS = { key: 'status', header: 'Status', cell: (e: Export) => e.status } as const
const TOOK = { key: 'took', header: 'Took (s)', numeric: true, cell: (e: Export) => e.took.toFixed(1) } as const

// The row header second in `columns`: stacked, it comes first; as a table, it keeps the app's place.
const STATUS_FIRST: readonly TableColumn<Export>[] = [STATUS, { ...NAME, isRowHeader: true }, TOOK]
const NO_ROW_HEADER: readonly TableColumn<Export>[] = [NAME, STATUS, TOOK]
const WITH_ACTIONS: readonly TableColumn<Export>[] = [
  { ...NAME, isRowHeader: true },
  STATUS,
  { key: 'note', header: '', cell: (e: Export) => (e.status === 'failed' ? 'Retry later' : '') },
  {
    key: 'actions',
    header: 'Actions',
    isAction: true,
    cell: (e: Export) => (
      <>
        <Button size="sm">Download</Button>
        <Button size="sm" variant="quiet">
          Delete {e.name}
        </Button>
      </>
    ),
  },
]

function stacked(props: { readonly columns?: readonly TableColumn<Export>[]; readonly stackBelow?: 'medium' | 'expanded' } = {}) {
  return (
    <Table
      caption="Exports this week"
      columns={props.columns ?? STATUS_FIRST}
      rows={EXPORTS}
      rowKey={(e) => e.id}
      narrowLayout="stack"
      stackBelow={props.stackBelow}
      testId="exports.table"
    />
  )
}

const region = () => screen.getByTestId('exports.table')
const headerTexts = () => Array.from(region().querySelectorAll('thead th')).map((th) => th.textContent)
const firstCells = () => Array.from(region().querySelectorAll('tbody tr')).map((tr) => tr.firstElementChild)

// A ResizeObserver that never fires: enough for the hooks to observe (jsdom has none), measured once on mount.
function stubResizeObserver() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Table narrowLayout="stack"', () => {
  it('narrowLayout defaults to scroll, unchanged: on a phone-wide region no roles are restated, the header row shows, the order is the app’s and the region keeps its tab stop', () => {
    withWidth(390)
    render(<Table caption="Exports this week" columns={STATUS_FIRST} rows={EXPORTS} rowKey={(e) => e.id} testId="exports.table" />)
    expect(region()).not.toHaveAttribute('data-layout')
    expect(region()).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('exports.table.table')).not.toHaveAttribute('role')
    expect(region().querySelector('thead')).not.toHaveClass('by-visually-hidden')
    expect(headerTexts()).toEqual(['Status', 'Export', 'Took (s)'])
    expect(screen.queryAllByTestId('exports.table.cell-label')).toHaveLength(0)
  })

  it('stackBelow defaults to "medium": stacked at 599 px of the region, a table at 600', () => {
    withWidth(599)
    const { unmount } = render(stacked())
    expect(region()).toHaveAttribute('data-layout', 'stacked')
    expect(region()).toHaveAttribute('data-bp', 'compact')
    unmount()
    withWidth(600)
    render(stacked())
    expect(region()).toHaveAttribute('data-layout', 'table')
    expect(region()).toHaveAttribute('data-bp', 'medium')
  })

  it('stackBelow="medium" stacks at 599 px and not at 600', () => {
    withWidth(599)
    const { unmount } = render(stacked({ stackBelow: 'medium' }))
    expect(region()).toHaveAttribute('data-layout', 'stacked')
    unmount()
    withWidth(600)
    render(stacked({ stackBelow: 'medium' }))
    expect(region()).toHaveAttribute('data-layout', 'table')
  })

  it('stackBelow="expanded" stacks at 839 px and not at 840', () => {
    withWidth(839)
    const { unmount } = render(stacked({ stackBelow: 'expanded' }))
    expect(region()).toHaveAttribute('data-layout', 'stacked')
    unmount()
    withWidth(840)
    render(stacked({ stackBelow: 'expanded' }))
    expect(region()).toHaveAttribute('data-layout', 'table')
  })

  it('stacked: the roles are restated on the real elements, and only while stacked', () => {
    withWidth(390)
    const { unmount } = render(stacked())
    const table = screen.getByTestId('exports.table.table')
    expect(table.tagName).toBe('TABLE')
    expect(table).toHaveAttribute('role', 'table')
    for (const group of Array.from(table.querySelectorAll('thead, tbody'))) expect(group).toHaveAttribute('role', 'rowgroup')
    for (const tr of Array.from(table.querySelectorAll('tr'))) expect(tr).toHaveAttribute('role', 'row')
    for (const th of Array.from(table.querySelectorAll('th[scope="col"]'))) expect(th).toHaveAttribute('role', 'columnheader')
    for (const th of Array.from(table.querySelectorAll('th[scope="row"]'))) expect(th).toHaveAttribute('role', 'rowheader')
    const cells = Array.from(table.querySelectorAll('td'))
    expect(cells).toHaveLength(6)
    for (const td of cells) expect(td).toHaveAttribute('role', 'cell')
    // Still a table to assistive technology: the same roles and names as the table layout.
    expect(screen.getByRole('table', { name: 'Exports this week' })).toBe(table)
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Export', 'Status', 'Took (s)'])
    expect(within(table).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['Quarterly report', 'Captions', 'Brand pack'])
    unmount()
    withWidth(600)
    render(stacked())
    const wide = screen.getByTestId('exports.table.table')
    expect(wide.querySelectorAll('[role]')).toHaveLength(0)
    expect(wide).not.toHaveAttribute('role')
  })

  it('stacked: the header row is visually hidden, never display: none, and the layout never uses display: contents', () => {
    withWidth(390)
    render(stacked())
    const thead = region().querySelector('thead')!
    expect(thead).toHaveClass('by-visually-hidden')
    expect(declared(thead, 'Table', 'display')).not.toContain('none')
    expect(getComputedStyle(thead).display).not.toBe('none')
    const tableRules = styleRules().filter((r) => r.selectorText.includes('by-Table-'))
    // The instrument reads the Table's own rules, including the stacked ones, before it says what none of them does.
    expect(tableRules.some((r) => r.selectorText.includes('stack'))).toBe(true)
    expect(tableRules.filter((r) => r.style.getPropertyValue('display') === 'contents').map((r) => r.selectorText)).toEqual([])
    expect(tableRules.filter((r) => r.selectorText.includes('thead') && r.style.getPropertyValue('display') === 'none').map((r) => r.selectorText)).toEqual([])
  })

  it('stacked: the row-header column comes first in the header row and every body row; as a table it keeps the app’s place', () => {
    withWidth(390)
    const { unmount } = render(stacked())
    expect(headerTexts()).toEqual(['Export', 'Status', 'Took (s)'])
    for (const first of firstCells()) {
      expect(first?.tagName).toBe('TH')
      expect(first).toHaveAttribute('scope', 'row')
    }
    expect(firstCells().map((c) => c?.textContent)).toEqual(['Quarterly report', 'Captions', 'Brand pack'])
    unmount()
    withWidth(600)
    render(stacked())
    expect(headerTexts()).toEqual(['Status', 'Export', 'Took (s)'])
    expect(firstCells().map((c) => c?.tagName)).toEqual(['TD', 'TD', 'TD'])
    expect(firstCells().map((c) => c?.textContent)).toEqual(['done', 'failed', 'running'])
  })

  it('stacked: each cell but the row header carries its column’s name as an aria-hidden cell-label before its value', () => {
    withWidth(390)
    render(stacked())
    const labels = screen.getAllByTestId('exports.table.cell-label')
    // Two labelled cells a row (Status, Took), three rows; the row header has none.
    expect(labels).toHaveLength(6)
    for (const label of labels) {
      expect(label).toHaveAttribute('aria-hidden', 'true')
      expect(label.closest('td')).not.toBeNull()
      expect(label.parentElement?.firstElementChild).toBe(label)
    }
    expect(labels.slice(0, 2).map((l) => l.textContent)).toEqual(['Status', 'Took (s)'])
    expect(region().querySelector('th[scope="row"] [data-testid="exports.table.cell-label"]')).toBeNull()
    // Read once: the cell's accessible name is its value, the label hidden from assistive technology.
    const firstRow = screen.getAllByTestId('exports.table.row')[0]!
    expect(within(firstRow).getByRole('cell', { name: 'done' })).toBeInTheDocument()
    expect(within(firstRow).getByRole('cell', { name: '412.5' })).toBeInTheDocument()
  })

  it('stacked with no row-header column: every cell keeps its cell-label and no cell is a title', () => {
    withWidth(390)
    render(stacked({ columns: NO_ROW_HEADER }))
    expect(region().querySelectorAll('th[scope="row"]')).toHaveLength(0)
    expect(screen.queryAllByRole('rowheader')).toHaveLength(0)
    expect(screen.getAllByTestId('exports.table.cell-label')).toHaveLength(9)
    for (const row of screen.getAllByTestId('exports.table.row')) {
      expect(Array.from(row.children).map((c) => c.querySelector('[data-testid="exports.table.cell-label"]')?.textContent)).toEqual(['Export', 'Status', 'Took (s)'])
    }
    expect(headerTexts()).toEqual(['Export', 'Status', 'Took (s)'])
  })

  it('stacked: an isAction column and a column with an empty header have no cell-label; their headers stay in the header row', () => {
    withWidth(390)
    render(stacked({ columns: WITH_ACTIONS }))
    expect(headerTexts()).toEqual(['Export', 'Status', '', 'Actions'])
    const firstRow = screen.getAllByTestId('exports.table.row')[0]!
    const [, status, note, actions] = Array.from(firstRow.children)
    expect(status?.querySelector('[data-testid="exports.table.cell-label"]')).not.toBeNull()
    expect(note?.querySelector('[data-testid="exports.table.cell-label"]')).toBeNull()
    expect(actions?.querySelector('[data-testid="exports.table.cell-label"]')).toBeNull()
    expect(within(actions as HTMLElement).getAllByRole('button').map((b) => b.textContent)).toEqual(['Download', 'Delete Quarterly report'])
  })

  it('an isAction column’s controls sit in one wrapping row with a gap of --space-2, in either layout, and its header shows in the table', () => {
    withWidth(600)
    const { unmount } = render(stacked({ columns: WITH_ACTIONS }))
    expect(region()).toHaveAttribute('data-layout', 'table')
    const th = screen.getByRole('columnheader', { name: 'Actions' })
    expect(th).not.toHaveClass('by-visually-hidden')
    expect(region().querySelector('thead')).not.toHaveClass('by-visually-hidden')
    const row = () => screen.getAllByRole('button', { name: 'Download' })[0]!.parentElement!
    expect(declared(row(), 'Table', 'display').at(-1)).toBe('flex')
    expect(declared(row(), 'Table', 'flex-wrap').at(-1)).toBe('wrap')
    expect(declared(row(), 'Table', 'gap').at(-1)).toBe('var(--space-2)')
    unmount()
    withWidth(390)
    render(stacked({ columns: WITH_ACTIONS }))
    expect(declared(row(), 'Table', 'gap').at(-1)).toBe('var(--space-2)')
  })

  it('stacked: the region has a tab stop only while it scrolls', () => {
    stubResizeObserver()
    withWidth(390)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400)
    const scrollWidth = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(390)
    const { unmount } = render(stacked())
    expect(region()).toHaveAttribute('data-layout', 'stacked')
    expect(region()).not.toHaveAttribute('tabindex')
    unmount()
    scrollWidth.mockReturnValue(700)
    render(stacked())
    expect(region()).toHaveAttribute('tabindex', '0')
  })

  it('the scroll default reads no size class, and a table switched to stack measures its region and keeps its tab stop while it scrolls', () => {
    // useOverflows reads nothing without a ResizeObserver, which jsdom lacks.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    withWidth(390)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(700)
    const { rerender } = render(<Table caption="Exports this week" columns={STATUS_FIRST} rows={EXPORTS} rowKey={(e) => e.id} testId="exports.table" />)
    expect(region()).not.toHaveAttribute('data-bp')
    rerender(stacked())
    expect(region()).toHaveAttribute('data-bp', 'compact')
    expect(region()).toHaveAttribute('data-layout', 'stacked')
    expect(region()).toHaveAttribute('tabindex', '0')
  })

  it('marks each end of the region that hides columns, and drops the marks when it is stacked', () => {
    withWidth(390)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390)
    // The columns are laid out from -200 to 700 in a region 390 px wide.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const isColumn = this.tagName === 'TH'
      const left = isColumn && this.previousElementSibling === null ? -200 : 0
      const right = isColumn && this.nextElementSibling === null ? 700 : 390
      return { left, right, width: right - left, top: 0, bottom: 44, height: 44, x: left, y: 0, toJSON: () => ({}) }
    })
    const { rerender } = render(<Table caption="Exports this week" columns={STATUS_FIRST} rows={EXPORTS} rowKey={(e) => e.id} testId="exports.table" />)
    expect(region()).toHaveAttribute('data-more-start')
    expect(region()).toHaveAttribute('data-more-end')
    rerender(stacked())
    expect(region()).not.toHaveAttribute('data-more-start')
    expect(region()).not.toHaveAttribute('data-more-end')
  })

  it('the region is position: relative in both layouts, so what is absolutely positioned inside it stays in its scroll box', () => {
    withWidth(390)
    const { unmount } = render(stacked())
    expect(declared(region(), 'Table', 'position').at(-1)).toBe('relative')
    unmount()
    withWidth(1024)
    render(<Table caption="Exports this week" columns={STATUS_FIRST} rows={EXPORTS} rowKey={(e) => e.id} testId="exports.table" />)
    expect(declared(region(), 'Table', 'position').at(-1)).toBe('relative')
  })

  it('stacked: each label sits in a label column at least 6rem and 40% of the card, beside its value; rows divided by the table’s rule, no border or background per row', () => {
    withWidth(390)
    render(stacked())
    const cell = screen.getAllByRole('cell')[0]!
    expect(declared(cell, 'Table', 'display').at(-1)).toBe('grid')
    expect(declared(cell, 'Table', 'grid-template-columns').at(-1)).toBe('max(6rem, 40%) minmax(0, 1fr)')
    const row = screen.getAllByTestId('exports.table.row')[0]!
    expect(declared(row, 'Table', 'border-bottom').at(-1)).toBe('var(--border-width-1) solid var(--border)')
    expect(declared(row, 'Table', 'background')).toEqual([])
    expect(declared(row, 'Table', 'background-color')).toEqual([])
    expect(declared(row, 'Table', 'border-radius')).toEqual([])
    expect(declared(cell, 'Table', 'border-bottom').at(-1)).toMatch(/^0(px)?$/)
  })

  it('stacked empty and loading: the one row says why across the card, with no label', () => {
    withWidth(390)
    const { unmount } = render(<Table caption="Exports" columns={STATUS_FIRST} rows={[]} rowKey={(e) => e.id} narrowLayout="stack" emptyText="No exports yet." testId="exports.table" />)
    expect(region()).toHaveAttribute('data-layout', 'stacked')
    expect(screen.getByTestId('exports.table.empty')).toHaveTextContent('No exports yet.')
    expect(screen.queryAllByTestId('exports.table.cell-label')).toHaveLength(0)
    unmount()
    render(<Table caption="Exports" columns={STATUS_FIRST} rows={[]} rowKey={(e) => e.id} narrowLayout="stack" isBusy loadingText="Loading exports…" testId="exports.table" />)
    expect(screen.getByTestId('exports.table.loading')).toHaveTextContent('Loading exports…')
    expect(screen.queryAllByTestId('exports.table.cell-label')).toHaveLength(0)
  })

  it('stacked, a 3 x 3 table passes axe, td-has-header among the rules that ran', async () => {
    withWidth(390)
    render(stacked())
    expect(region()).toHaveAttribute('data-layout', 'stacked')
    await expectNoAxeViolations()
    const result = await axe.run(region(), { runOnly: { type: 'rule', values: ['td-has-header'] } })
    expect(result.violations).toEqual([])
    expect(result.passes.map((p) => p.id)).toContain('td-has-header')
  })

  it('a failed load: says what failed in place of the empty words, offers retry, and waits in place while it retries; passes axe', async () => {
    const user = setupUser()
    const onRetry = vi.fn()
    const show = (busy: boolean) => (<Table caption="Jobs" columns={COLUMNS} rows={[]} rowKey={(j) => j.id} isBusy={busy} error={<LoadFailure title="The notes could not be loaded." onRetry={onRetry}>The server did not answer.</LoadFailure>} testId="test.l" />)
    const { rerender } = render(show(false))
    const root = screen.getByTestId('test.l')
    expect(root).toHaveAttribute('data-state', 'error')
    expect(screen.getByTestId('test.l.error.title')).toHaveTextContent('The notes could not be loaded.')
    expect(screen.getByTestId('test.l.error.body')).toHaveTextContent('The server did not answer.')
    expect(screen.queryByTestId('test.l.empty')).toBeNull()
    const retry = screen.getByTestId('test.l.error.retry')
    await user.click(retry)
    expect(onRetry).toHaveBeenCalledTimes(1)
    rerender(show(true))
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'loading')
    expect(screen.getByTestId('test.l.error.retry')).toBe(retry)
    expect(retry).toHaveFocus()
    expect(retry).toHaveAttribute('data-pending')
    await expectNoAxeViolations()
  })

  it('error={false} is no failure, so `failed && <LoadFailure />` can be handed over as it is', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} error={false} testId="test.l" />)
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'idle')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a failed refresh keeps what is on screen, in the same elements, with the failure before it', () => {
    const show = (failed: boolean) => (<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} error={failed ? <LoadFailure title="The notes could not be refreshed." /> : undefined} testId="test.l" />)
    const { rerender } = render(show(false))
    const kept = screen.getByRole('table')
    rerender(show(true))
    expect(screen.getByRole('table')).toBe(kept)
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-state', 'error')
    const failure = screen.getByTestId('test.l.error')
    expect(failure.compareDocumentPosition(kept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('a refresh keeps the rows and draws the working bar over them', () => {
    render(<Table caption="Jobs" columns={COLUMNS} rows={ROWS} rowKey={(j) => j.id} isBusy testId="test.l" />)
    expect(screen.getByTestId('test.l')).toHaveAttribute('data-refreshing')
  })
})
