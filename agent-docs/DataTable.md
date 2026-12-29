# DataTable

A table whose rows can be sorted and selected.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Records people put in order by a column: orders by total, files by date.
- Records people pick several of, to act on them together.

## When not to
- The rows are only read: use Table.
- There are no columns to compare: use RowList.
- A few choices in a form, with no facts beside them: use CheckboxGroup.

## Example
```tsx
import { DataTable } from '@munero/brickyard/DataTable'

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
  rows={orders}
  defaultSort={{
    column: 'total',
    direction: 'descending',
  }}
  selectionMode="multiple"
  testId="orders.table"
/>
```

Yours to write:
- `orders`: `readonly DataTableRow[]`

## Props: DataTableProps
- `caption`: `string`. The table's name, shown above it unless captionVisibility is "hidden". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of a visible heading that names the table (a Card's `headingId`), instead of a caption.
- `captionVisibility`: `"hidden" | "visible"`, default `visible`. Whether the caption is shown, or only read by assistive technology.
- `columns`: `readonly DataTableColumn[]`, required. The columns, in order.
- `rows`: `readonly DataTableRow[]`, required. The records, one per row. With sortMode="server", in the order shown.
- `sort`: `DataTableSort | null`. The column the rows are sorted by, and which way (controlled). null: none.
- `defaultSort`: `DataTableSort`. The sort it starts with, when uncontrolled.
- `onSortChange`: `((sort: DataTableSort) => void)`. Called with the new sort when a header is pressed: ascending first, then the other way.
- `sortMode`: `'client' | 'server'`, default `client`. client: it sorts `rows` itself. server: the app sorts them and passes them in order.
- `selectionMode`: `'none' | 'single' | 'multiple'`, default `none`. Whether rows can be selected, and how many at once.
- `selectedKeys`: `readonly string[]`. The ids of the selected rows (controlled). It may hold rows that are not on screen.
- `defaultSelectedKeys`: `readonly string[]`. The ids selected at first, when uncontrolled.
- `onSelectionChange`: `((keys: readonly string[]) => void)`. Called with the ids of every selected row when the selection changes.
- `selectionActions`: `ReactNode`. Buttons that act on what is selected, shown beside the count while anything is.
- `name`: `string`. Submits the ids selected on screen under this name, in a form.
- `emptyText`: `ReactNode`. What an empty table says: "No orders yet."
- `isBusy`: `boolean`, default `false`. Loading: aria-busy, data-state="loading". Rows on screen stay, under a striped bar.
- `loadingText`: `ReactNode`, default `Loading…`. What a table loading with no rows yet says.
- `error`: `ReactNode`. The load failed: a `<LoadFailure>` (from EmptyState), in place of the rows, or over them when there are any.
- `density`: `'md' | 'compact'`, default `md`. md, or compact for dense data. Controls keep 44 px either way.
- `narrowLayout`: `'scroll' | 'stack'`, default `scroll`. What a narrow region does. scroll: the table scrolls sideways. stack: each row is a card, with the sort and select-all controls above.
- `stackBelow`: `'medium' | 'expanded'`, default `medium`. With narrowLayout="stack", the size class from which it is a table again.
- `words`: `Partial<DataTableWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `DataTableColumn = { key: string; header: string; isSortable?: boolean; numeric?: boolean; isRowHeader?: boolean; isAction?: boolean }`
- `DataTableRow = { id: string; label: string; cells: Readonly<Record<string, ReactNode>>; sortValues?: Readonly<Record<string, string | number>>; isDisabled?: boolean; disabledReason?: string }`
- `DataTableSort = { column: string; direction: 'ascending' | 'descending' }`
- `DataTableWords = { select: string; selectAll: string; noneSelected: string; selected: string; sortBy: string; sorted: string; ascending: string; descending: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the scroll region (role=region), as Table's
- `.table`: the table
- `.caption`: the caption, above the table
- `.selection-status`: how many are selected: a polite live region
- `.selection-actions`: the actions for what is selected, while anything is
- `.sort-status`: the sort in words, for a screen reader: a polite live region
- `.sort`: a column's sort button; `data-key` is the column, `data-direction` the way it is sorted
- `.select-all`: the checkbox that selects every row on screen
- `.row`: each body row; `data-key` is its id, `data-selected` while it is selected
- `.select`: a row's checkbox; `data-key` is the row's id
- `.reason`: why a row cannot be selected
- `.cell-label`: stacked only: the column's name beside each value
- `.empty`: the empty cell
- `.loading`: the loading cell, while busy with no rows yet
- `.error`: a failed load, in place of the rows or over them

```ts
const table = page.getByRole('table', { name: 'Orders' })
await table.getByRole('button', { name: 'Customer' }).click()
await expect(table.getByRole('columnheader', { name: 'Customer' })).toHaveAttribute('aria-sort', 'ascending')
await expect(page.getByTestId('orders.table.row').first()).toHaveAttribute('data-key', '1039')
await table.getByRole('checkbox', { name: 'Order 1040' }).click()
await expect(page.getByTestId('orders.table.selection-status')).toHaveText('1 selected')
await table.getByRole('checkbox', { name: 'Select all rows shown' }).click()
await expect(page.getByTestId('orders.table.selection-status')).toHaveText('3 selected')
```

## States
`data-state` on the root: `idle`, `empty`, `loading`, `error`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a caption or labelledBy, one of the two.
- the column "…" is sortable, but its cells are elements: give its rows sortValues.….

## Notes
- A row is `{ id, label, cells }`, plain data, so a server component can pass it. `sortValues` gives a column something else to sort by: `cells: { placed: '12 March' }, sortValues: { placed: '2026-03-12' }`.
- Sorted in the browser (the default): pass every row, and `defaultSort` if it starts sorted. Text sorts by BrickyardProvider's `locale` (the browser's language when it is not set), with 9 before 10; a row with no value comes last. A column whose cells are elements, such as links, needs `sortValues`.
- Sorted by a server: set `sortMode="server"`, pass `sort` and the rows in that order, and ask for the new order in `onSortChange`, with `isBusy` while it loads. Use this whenever the rows are one page of a longer list.
- `selectedKeys` may hold rows of other pages: they stay selected and are counted. Select all changes only the rows on screen.
- `selectionActions` is there while anything is selected; put Buttons in it. `name` sends the ids selected on screen with a form. A form that is reset puts back the selection the table started with.
- Show at most 500 rows at a time, and put Pagination or LoadMore under the table for the rest. Every row shown is in the page, so find in page, printing and a screen reader reach all of them.
- With `selectionMode="single"` the rows still have checkboxes: a press on another row moves the selection, and a press on the same one clears it.

Keyboard, roles and accessibility: [the full page](../src/DataTable/README.md), also at https://brickyard.munero.co.uk/components/datatable/.
