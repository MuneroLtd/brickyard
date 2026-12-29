// DataTable in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { Button } from '../Button/Button'
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { DataTable, type DataTableColumn, type DataTableRow } from './DataTable'

const COLUMNS: readonly DataTableColumn[] = [
  { key: 'order', header: 'Order', isSortable: true },
  { key: 'placed', header: 'Placed', isSortable: true },
  { key: 'total', header: 'Total (£)', isSortable: true, numeric: true },
]
const order = (id: string, customer: string, placed: string, date: string, total: number): DataTableRow => ({
  id,
  label: 'Order ' + id,
  cells: { order: 'Order ' + id, customer, placed, total: total.toFixed(2) },
  sortValues: { placed: date, total },
})
const ORDERS: readonly DataTableRow[] = [
  order('1042', 'Mira Okafor', '12 March', '2026-03-12', 48),
  { ...order('1041', 'Sam Reed', '11 March', '2026-03-11', 312.5), isDisabled: true, disabledReason: 'It is already on its way.' },
  order('1039', 'Ada Finch', '28 February', '2026-02-28', 1240),
]
const TO_SEND: readonly DataTableRow[] = [
  order('1042', 'Mira Okafor', '12 March', '2026-03-12', 48),
  order('1040', 'Jo Lind', '9 March', '2026-03-09', 9.99),
  order('1039', 'Ada Finch', '28 February', '2026-02-28', 1240),
]
const NEWEST = { column: 'placed', direction: 'descending' } as const
const ACTIONS = <Button size="sm">Mark as sent</Button>

// Few cells in each: the index measures the role of every element.
const FEW = COLUMNS.filter((c) => c.key !== 'placed')
const TWO = ORDERS.slice(0, 2)

export const states: CatalogueEntry['states'] = [
  { name: 'sorted by a column', render: ({ testId }) => <DataTable caption="Orders" columns={COLUMNS} rows={ORDERS} defaultSort={NEWEST} testId={testId} /> },
  { name: 'some selected, one disabled', render: ({ testId }) => <DataTable caption="Orders" columns={FEW} rows={ORDERS} selectionMode="multiple" defaultSelectedKeys={['1042']} selectionActions={ACTIONS} testId={testId} /> },
  { name: 'none selected, compact', render: ({ testId }) => <DataTable caption="Orders" density="compact" columns={FEW} rows={TWO} selectionMode="multiple" selectionActions={ACTIONS} testId={testId} /> },
  { name: 'one row at a time', render: ({ testId }) => <DataTable caption="Orders" columns={FEW} rows={TWO} selectionMode="single" defaultSelectedKeys={['1042']} testId={testId} /> },
  {
    name: 'stacked in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '20rem' }}>
        <DataTable caption="Orders" narrowLayout="stack" columns={COLUMNS} rows={TWO} defaultSort={NEWEST} selectionMode="multiple" defaultSelectedKeys={['1042']} selectionActions={ACTIONS} testId={testId} />
      </div>
    ),
  },
  { name: 'loading', render: ({ testId }) => <DataTable caption="Orders" columns={FEW} rows={[]} isBusy testId={testId} /> },
  { name: 'refreshing: the rows stay', render: ({ testId }) => <DataTable caption="Orders" columns={FEW} rows={TWO} isBusy testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <DataTable caption="Orders" columns={FEW} rows={[]} emptyText="No orders yet." testId={testId} /> },
  { name: 'failed to load', render: ({ testId }) => <DataTable caption="Orders" columns={FEW} rows={[]} error={<LoadFailure title="The orders could not be loaded." onRetry={() => undefined}>The server did not answer.</LoadFailure>} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <DataTable
      caption="Orders"
      columns={[
        {
          key: 'order',
          header: 'Order',
          isSortable: true,
        },
        {
          key: 'customer',
          header: 'Customer',
          isSortable: true,
        },
        {
          key: 'total',
          header: 'Total (£)',
          isSortable: true,
          numeric: true,
        },
      ]}
      rows={TO_SEND}
      defaultSort={{
        column: 'total',
        direction: 'descending',
      }}
      selectionMode="multiple"
      testId={testId}
    />
  ),
}

/** Rows narrow enough for two pictures side by side on a phone. */
const SHORT: readonly DataTableRow[] = [
  { id: '1042', label: 'Order 1042', cells: { order: '1042', total: '48' }, sortValues: { total: 48 } },
  { id: '1040', label: 'Order 1040', cells: { order: '1040', total: '10' }, sortValues: { total: 10 } },
  { id: '1039', label: 'Order 1039', cells: { order: '1039', total: '96' }, sortValues: { total: 96 } },
]

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <DataTable
      caption="Orders"
      captionVisibility="hidden"
      density="compact"
      columns={[
        { key: 'order', header: 'Order', isSortable: true },
        { key: 'total', header: '£', isSortable: true, numeric: true },
      ]}
      rows={SHORT}
      defaultSort={{ column: 'total', direction: 'descending' }}
      selectionMode="multiple"
      defaultSelectedKeys={['1042']}
    />
  ),
}
