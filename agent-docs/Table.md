# Table

Records in rows and columns, to compare across them.

Status: stable, added in 0.4.0.

## When to use
- Comparing the same facts across records: jobs, health checks, rates.
- A few records read one at a time on a narrow screen: `narrowLayout="stack"` draws each row as a card, still a table to a screen reader. Keep `scroll` (the default) when a column is compared across rows.

## When not to
- People sort the rows or select them: use DataTable.
- Like things one per row without columns to compare: use RowList.
- Layout: never a table for layout: use nothing.

## Example
```tsx
import { Table } from '@munero/brickyard/Table'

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
  rows={jobs}
  rowKey={(j) => j.id}
  testId="jobs.table"
/>
```

Yours to write:
- `jobs`: `readonly { id: string; name: string; owner: string; started: string; took: number }[]`

## Props: TableProps
- `caption`: `string`. The table's name. Shown as its caption unless captionVisibility is "hidden". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of a visible heading that names the table and its scroll region (a Card's `headingId`), instead of a caption.
- `captionVisibility`: `"hidden" | "visible"`, default `visible`. Whether the caption is shown, or only read by assistive technology.
- `columns`: `readonly TableColumn<T>[]`, required. The columns, in order: a key, a header and the cell for a row.
- `rows`: `readonly T[]`, required. The records, one per row, in the order shown.
- `rowKey`: `(row: T) => string`, required. A stable id per row (data-key on the row).
- `emptyText`: `ReactNode`. What an empty table says: "No jobs have run yet."
- `isBusy`: `boolean`. Loading: aria-busy, data-state="loading". With no rows, loadingText over skeleton lines; rows on screen stay, under a striped bar.
- `loadingText`: `ReactNode`, default `Loading…`. What a table loading with no rows yet says, in one row ("Loading checks…").
- `error`: `ReactNode`. The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it.
- `density`: `'md' | 'compact'`, default `md`. md: 9 px cell padding. compact: 6 px, for dense data (rows stay ≥ 36 px; actions in cells keep 44 px).
- `narrowLayout`: `'scroll' | 'stack'`, default `scroll`. What a narrow region does. scroll: the table keeps its columns and scrolls sideways in its region, each end that hides columns fading. stack: each row is drawn as a card, its row header first, then one line per cell with the column's name beside the value, rows divided by the table's rule; still a table to assistive technology. Stack a table of few records read one at a time; keep scroll when a column is compared across rows; use RowList when there is nothing to compare.
- `stackBelow`: `'medium' | 'expanded'`, default `medium`. With narrowLayout="stack", the size class of the table's own region from which it is a table again (as Disclosure's `foldBelow`). medium: stacked under the theme's medium class (600 px on Munero). expanded: under the expanded class (840 px); pick it when any column holds free text or paths, which under medium make the table scroll sideways at 600 px.

## Types
- `TableColumn<T> = { key: string; header: ReactNode; numeric?: boolean; cell: (row: T) => ReactNode; isRowHeader?: boolean; isAction?: boolean }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the scroll region (role=region, named by the caption or the labelledBy heading); `data-more-start` / `data-more-end` while that end hides columns
- `.table`: the table
- `.row`: each body row (data-key)
- `.cell-label`: stacked only: the column's name beside each cell's value (aria-hidden; not on the row header, an isAction column or an empty header)
- `.empty`: the empty cell
- `.loading`: the loading cell, while busy with no rows yet
- `.error`: a failed load (EmptyState error: its parts are error.title, error.body, error.trace and error.retry), in place of the content or before it

```ts
const table = page.getByRole('table', { name: 'Jobs this week' })
await expect(table.locator('tbody tr')).toHaveCount(2)
await expect(page.getByTestId('jobs.table.loading')).toHaveText('Loading…')
await expect(page.getByTestId('exports.table')).toHaveAttribute('data-layout', 'stacked')
```

## States
`data-state` on the root: `idle` (with narrowLayout="stack": data-layout stacked|table, data-bp), `empty`, `loading`, `error`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a caption or labelledBy, one of the two.

## Notes
- In a padded Card, Dialog, Drawer, Popover, Disclosure or Notice the first column starts on the container's text edge. Elsewhere the table keeps an inset of its own; a padded box of your own removes it with `--content-inset: 0px`.

Keyboard, roles and accessibility: [the full page](../src/Table/README.md), also at https://brickyard.munero.co.uk/components/table/.
