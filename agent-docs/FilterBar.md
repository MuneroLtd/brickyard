# FilterBar

The filters of a list: a panel to set them, a chip for each one set, and the number of results.

Status: experimental, added in 0.14.1. It may change in any release.

## When to use
- A list or table with several things to filter by, which people come back to or share as a link.
- Filters a server applies: it holds what is set, and says when results are loading, found or missing.

## When not to
- One filter with a few values that acts at once: use ToggleGroup.
- Words to search for, and nothing else: use SearchField.
- The filters are set somewhere else and only shown here: use TagGroup.

## Example
```tsx
import { CheckboxGroup } from '@munero/brickyard/Checkbox'
import { FilterBar, readFilters, writeFilters } from '@munero/brickyard/FilterBar'
import { TextField } from '@munero/brickyard/TextField'

const FILTERS = [
  {
    key: 'status',
    label: 'Status',
    values: { open: 'Open', late: 'Late' },
  },
  { key: 'customer', label: 'Customer' },
]

function OrderFilters() {
  return (
    <FilterBar
      label="Filter orders"
      filters={FILTERS}
      value={readFilters(params, FILTERS)}
      onChange={(value) => {
        const next = writeFilters(
          params,
          value,
          FILTERS,
          { drop: ['page'] },
        )
        navigate(`?${next}`)
      }}
      resultCount={orders.length}
      testId="orders.filters"
    >
      {(value) => (
        <>
          <CheckboxGroup
            name="status"
            label="Status"
            options={statuses}
            defaultValue={[
              ...(value.status ?? []),
            ]}
          />
          <TextField
            name="customer"
            label="Customer"
            defaultValue={
              value.customer?.[0] ?? ''
            }
          />
        </>
      )}
    </FilterBar>
  )
}
```

Yours to write:
- `params`: `URLSearchParams`
- `navigate`: `(value: string) => void`
- `orders`: `readonly { id: string }[]`
- `statuses`: `readonly CheckboxGroupOption[]`

## Props: FilterBarProps
- `label`: `string`, required. Names the group: "Filter orders".
- `filters`: `readonly FilterBarFilter[]`, required. The filters the list has, in the order their chips are shown.
- `value`: `Readonly<Record<string, readonly string[] | undefined>>`. The filters set, when the app holds them, as in the address: `readFilters(address, filters)`.
- `defaultValue`: `Readonly<Record<string, readonly string[] | undefined>>`. The filters set at first, when FilterBar holds them.
- `onChange`: `((value: Readonly<Record<string, readonly string[] | undefined>>) => void)`. Called with every filter set, once per change: the panel applied, a chip taken off, or all cleared.
- `children`: `(value: Readonly<Record<string, readonly string[] | undefined>>) => ReactNode`, required. The fields of the panel, given the filters set now. Each has its filter's `key` as `name`, and starts from its value.
- `search`: `ReactNode`. A SearchField beside the button. It is the app's own: Clear all leaves it as it is.
- `resultCount`: `number | null`. How many results there are, or null while that is not known.
- `isBusy`: `boolean`. New results are loading: the last count stays, and the new one is announced when they are in.
- `error`: `ReactNode`. The results could not be loaded: a `<LoadFailure>` (from EmptyState), in place of the count.
- `words`: `Partial<FilterBarWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `FilterBarFilter = { key: string; label: string; values?: Readonly<Record<string, string>> }`
- `FilterBarWords = { open: string; openWithCount: string; panelTitle: string; close: string; apply: string; clear: string; chips: string; chip: string; remove: string; oneResult: string; results: string; noResults: string; loading: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the group; `data-filtered` while any filter is set
- `.search`: the place of the search field
- `.open`: the Filters button
- `.panel`: the panel, a Drawer with its parts (`panel.title`, `panel.close`, `panel.body`, `panel.actions`, `panel.scrim`)
- `.apply`: the panel's Show results button
- `.chips`: the filters set, a TagGroup
- `.chips.tag`: each filter set (data-key = a number that stays with it, never its value)
- `.chips.remove`: each chip's remove button (data-key = its chip's)
- `.clear`: the Clear all button
- `.count`: the number of results, announced when it changes
- `.error`: the failure

```ts
const filters = page.getByRole('group', { name: 'Filter orders' })
await filters.getByRole('button', { name: 'Filters' }).click()
await page.getByRole('checkbox', { name: 'Late' }).click()
await page.getByRole('button', { name: 'Show results' }).click()
await expect(filters.getByRole('row', { name: 'Status: Late' })).toBeVisible()
await expect(page.getByTestId('orders.filters.count')).toHaveText('1 result')
await filters.getByRole('button', { name: 'Remove filter Status: Late' }).click()
await expect(page.getByTestId('orders.filters.open')).toBeFocused()
```

## States
`data-state` on the root: `idle`, `loading`, `error`, `empty`.
- loading: `isBusy`: the last count stays, with "Loading results…" beside it.
- error: `error` holds a LoadFailure, shown in place of the count.
- empty: filters are set and nothing was found.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- A filter hides rows; it does not protect them. The server decides what each person may see, and checks every value it is sent.
- Addresses are kept in history and in logs, so put nothing private in a filter that goes into one.
- `readFilters` takes only the keys in `filters`, and leaves out empty and repeated values. It does not check a value against `values`: one it does not know is shown as it came. `writeFilters` keeps the rest of the address, except the keys in `drop`. Both also run on a server.
- Give every filter a field in the panel, with the filter's `key` as its `name`. A filter with no field is taken off when the panel is applied.
- The app filters its rows, or asks its server. With a DataTable, clear its selection when the filters change: rows stay selected when they are filtered out, and "3 selected" would count rows nobody can see.

Keyboard, roles and accessibility: [the full page](../src/FilterBar/README.md), also at https://brickyard.munero.co.uk/components/filterbar/.
