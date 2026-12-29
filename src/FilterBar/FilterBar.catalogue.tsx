// FilterBar in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { cloneElement, type ReactElement, useState } from 'react'
import type { CatalogueEntry } from '../component-index'
import { CheckboxGroup } from '../Checkbox/Checkbox'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { SearchField } from '../SearchField/SearchField'
import { TextField } from '../TextField/TextField'
import type { FilterBarFilter, FilterValue } from './address'
import { FilterBar, type FilterBarProps } from './FilterBar'

const FILTERS: readonly FilterBarFilter[] = [
  { key: 'status', label: 'Status', values: { open: 'Open', late: 'Late', sent: 'Sent' } },
  { key: 'customer', label: 'Customer' },
]
const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'late', label: 'Late' },
  { value: 'sent', label: 'Sent' },
]
const SET: FilterValue = { status: ['open', 'late'], customer: ['Harbour Cafe'] }

const fields = (value: FilterValue) => (
  <>
    <CheckboxGroup name="status" label="Status" options={STATUSES} defaultValue={[...(value.status ?? [])]} />
    <TextField name="customer" label="Customer" defaultValue={value.customer?.[0] ?? ''} />
  </>
)

const Orders = (props: Partial<FilterBarProps>) => (
  <FilterBar label="Filter orders" filters={FILTERS} {...props}>
    {fields}
  </FilterBar>
)

const ORDERS = [
  { status: 'open', customer: 'Harbour Cafe' },
  { status: 'late', customer: 'Harbour Cafe' },
  { status: 'sent', customer: 'Harbour Cafe' },
  { status: 'open', customer: 'North Street Books' },
  { status: 'late', customer: 'Mill Lane Garage' },
]

/** The app holds the filters and counts what is left. */
function Working({ children }: { readonly children: ReactElement<FilterBarProps> }) {
  const [value, setValue] = useState<FilterValue>(SET)
  const customer = value.customer?.[0]?.toLowerCase() ?? ''
  const found = ORDERS.filter((order) => (value.status?.includes(order.status) ?? true) && order.customer.toLowerCase().includes(customer))
  return cloneElement(children, { value, onChange: setValue, resultCount: found.length })
}

export const states: CatalogueEntry['states'] = [
  {
    name: 'filters set',
    render: ({ testId }) => (
      <Working>
        <FilterBar label="Filter orders" filters={FILTERS} testId={testId}>
          {fields}
        </FilterBar>
      </Working>
    ),
  },
  { name: 'none set, beside a search', render: ({ testId }) => <Orders search={<SearchField label="Search orders" variant="toolbar" placeholder="Order or customer" />} resultCount={5} testId={testId} /> },
  { name: 'loading: the last count stays', render: ({ testId }) => <Orders defaultValue={SET} resultCount={2} isBusy testId={testId} /> },
  { name: 'nothing found', render: ({ testId }) => <Orders defaultValue={{ customer: ['Harbour Cafe'] }} resultCount={0} testId={testId} /> },
  {
    name: 'failed',
    render: ({ testId }) => (
      <Orders
        defaultValue={SET}
        resultCount={2}
        error={
          <LoadFailure title="The orders could not be loaded." onRetry={() => undefined}>
            The filters are kept.
          </LoadFailure>
        }
        testId={testId}
      />
    ),
  },
]

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <Orders defaultValue={{ status: ['open'] }} resultCount={12} />,
}
