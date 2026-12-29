// Table in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { Button } from '../Button/Button'
import { Card } from '../Card/Card'
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { Table, type TableColumn } from './Table'

interface Job {
  readonly id: string
  readonly name: string
  readonly took: number
}
const JOBS: readonly Job[] = [
  { id: 'j1', name: 'Export report 3', took: 412.5 },
  { id: 'j2', name: 'Captions', took: 18 },
]
// Stacked (narrowLayout="stack"): the index renders in jsdom, where every region measures 0 wide, the compact class,
// so these states are measured stacked; the scroll states above are the table layout.
const STACK_COLUMNS: readonly TableColumn<Job>[] = [
  { key: 'name', header: 'Job', isRowHeader: true, cell: (j) => j.name },
  { key: 'took', header: 'Took (s)', numeric: true, cell: (j) => j.took.toFixed(1) },
  { key: 'actions', header: 'Actions', isAction: true, cell: (j) => <Button size="sm">Open {j.name}</Button> },
]
const NO_ROW_HEADER: readonly TableColumn<Job>[] = [
  { key: 'name', header: 'Job', cell: (j) => j.name },
  { key: 'took', header: 'Took (s)', numeric: true, cell: (j) => j.took.toFixed(1) },
]
const COLUMNS = [
  { key: 'name', header: 'Job', isRowHeader: true, cell: (j: Job) => j.name },
  { key: 'took', header: 'Took (s)', numeric: true, cell: (j: Job) => j.took.toFixed(1) },
]
const WIDE_COLUMNS: readonly TableColumn<Job>[] = [
  ...COLUMNS,
  { key: 'started', header: 'Started', cell: () => '14:02 UTC' },
  { key: 'owner', header: 'Requested by', cell: () => 'Northern team' },
  { key: 'size', header: 'Size (MB)', numeric: true, cell: (j) => (j.took * 3).toFixed(0) },
]

interface Run {
  readonly id: string
  readonly name: string
  readonly owner: string
  readonly started: string
  readonly took: number
}
const WEEK: readonly Run[] = [
  { id: 'r5', name: 'Spring catalogue', owner: 'Mira Okafor', started: 'Fri 14:02', took: 412.5 },
  { id: 'r4', name: 'Captions', owner: 'Sam Reed', started: 'Thu 09:40', took: 18 },
  { id: 'r3', name: 'Price list', owner: 'Mira Okafor', started: 'Wed 16:15', took: 96.2 },
  { id: 'r2', name: 'Shop window', owner: 'Jo Lind', started: 'Tue 11:30', took: 240.8 },
  { id: 'r1', name: 'Order archive', owner: 'Sam Reed', started: 'Mon 08:05', took: 1204 },
]

export const states: CatalogueEntry['states'] = [
  { name: 'rows', render: ({ testId }) => <Table caption="Jobs this week" rowKey={(j) => j.id} rows={JOBS} columns={COLUMNS} testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <Table caption="Jobs" rowKey={(j: Job) => j.id} rows={[]} emptyText="No jobs have run yet." columns={COLUMNS} testId={testId} /> },
  {
    name: 'named by a heading',
    render: ({ testId }) => (
      <>
        <h2 id="catalogue-jobs-heading">Jobs this week</h2>
        <Table labelledBy="catalogue-jobs-heading" rowKey={(j: Job) => j.id} rows={JOBS} columns={COLUMNS} testId={testId} />
      </>
    ),
  },
  { name: 'loading', render: ({ testId }) => <Table caption="Jobs" rowKey={(j: Job) => j.id} rows={[]} isBusy columns={COLUMNS} testId={testId} /> },
  { name: 'stacked, with an action column', render: ({ testId }) => <Table caption="Jobs this week" narrowLayout="stack" rowKey={(j: Job) => j.id} rows={JOBS} columns={STACK_COLUMNS} testId={testId} /> },
  { name: 'stacked under expanded, compact', render: ({ testId }) => <Table caption="Jobs this week" narrowLayout="stack" stackBelow="expanded" density="compact" rowKey={(j: Job) => j.id} rows={JOBS} columns={STACK_COLUMNS} testId={testId} /> },
  { name: 'stacked, no row-header column', render: ({ testId }) => <Table caption="Jobs this week" narrowLayout="stack" rowKey={(j: Job) => j.id} rows={JOBS} columns={NO_ROW_HEADER} testId={testId} /> },
  { name: 'stacked, empty', render: ({ testId }) => <Table caption="Jobs" narrowLayout="stack" rowKey={(j: Job) => j.id} rows={[]} emptyText="No jobs have run yet." columns={STACK_COLUMNS} testId={testId} /> },
  {
    name: 'in a padded Card: the first column starts under its title',
    render: ({ testId }) => (
      <Card title="Jobs this week" headingId="catalogue-jobs-card">
        <Table labelledBy="catalogue-jobs-card" rowKey={(j: Job) => j.id} rows={JOBS} columns={COLUMNS} testId={testId} />
      </Card>
    ),
  },
  {
    name: 'more columns than fit: each end that hides some fades',
    render: ({ testId }) => (
      <div style={{ maxWidth: '20rem' }}>
        <Table caption="Jobs this week" rowKey={(j: Job) => j.id} rows={JOBS} columns={WIDE_COLUMNS} testId={testId} />
      </div>
    ),
  },
  { name: 'refreshing: the rows stay', render: ({ testId }) => <Table caption="Jobs this week" rowKey={(j: Job) => j.id} rows={JOBS} isBusy columns={COLUMNS} testId={testId} /> },
  { name: 'failed to load', render: ({ testId }) => <Table caption="Jobs" rowKey={(j: Job) => j.id} rows={[]} error={<LoadFailure title="The jobs could not be loaded." onRetry={() => undefined}>The server did not answer.</LoadFailure>} columns={COLUMNS} testId={testId} /> },
  { name: 'failed to refresh: the rows stay', render: ({ testId }) => <Table caption="Jobs this week" rowKey={(j: Job) => j.id} rows={JOBS} error={<LoadFailure title="The jobs could not be refreshed." onRetry={() => undefined}>These are from 14:02.</LoadFailure>} columns={COLUMNS} testId={testId} /> },
  { name: 'stacked, failed to load', render: ({ testId }) => <Table caption="Jobs" narrowLayout="stack" rowKey={(j: Job) => j.id} rows={[]} error={<LoadFailure title="The jobs could not be loaded." onRetry={() => undefined}>The server did not answer.</LoadFailure>} columns={STACK_COLUMNS} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Table
      caption="Jobs this week"
      columns={[
        {
          key: 'name',
          header: 'Job',
          isRowHeader: true,
          cell: (j) => j.name,
        },
        {
          key: 'owner',
          header: 'Started by',
          cell: (j) => j.owner,
        },
        {
          key: 'started',
          header: 'Started',
          cell: (j) => j.started,
        },
        {
          key: 'took',
          header: 'Took (s)',
          numeric: true,
          cell: (j) => j.took.toFixed(1),
        },
      ]}
      rows={WEEK}
      rowKey={(j) => j.id}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <Table
      caption="Jobs"
      captionVisibility="hidden"
      density="compact"
      rowKey={(r) => r.id}
      rows={WEEK.slice(1, 4)}
      columns={[
        { key: 'name', header: 'Job', isRowHeader: true, cell: (r) => r.name },
        { key: 'took', header: 'Took', numeric: true, cell: (r) => r.took.toFixed(0) },
      ]}
    />
  ),
}
