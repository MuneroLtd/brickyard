# TagGroup

Tags a person can remove, such as active filters.

Status: stable, added in 0.4.0.

## When to use
- Active filters above a list, each removable.
- A static set of labels that should read as one group (no onRemove).

## When not to
- A single label on a record: use Tag.
- Choosing filters (TagGroup shows the ones chosen): use Checkbox group.

## Example
```tsx
import { TagGroup } from '@munero/brickyard/TagGroup'

<TagGroup
  label="Active filters"
  items={filters}
  onRemove={(ids) => removeFilters(ids)}
  focusWhenEmpty={filterButtonRef}
  testId="notes.filters"
/>
```

Yours to write:
- `filters`: `readonly TagGroupItem[]`
- `removeFilters`: `(ids: readonly string[]) => void`
- `filterButtonRef`: `RefObject<HTMLElement | null>`

## Props: TagGroupProps
- `label`: `string`, required. The group's name: "Active filters".
- `labelVisibility`: `"hidden" | "visible"`, default `visible`. Whether the label is shown, or only read by assistive technology.
- `items`: `readonly TagGroupItem[]`, required. The tags, in order.
- `onRemove`: `((ids: readonly string[]) => void)`. Called with the ids removed (by the remove button, or Delete/Backspace on a focused tag). Omit for a static group.
- `removeLabel`: `string`, default `Remove`. The remove button's word; React Aria adds the tag's label, so it reads "Remove Status: open".
- `emptyText`: `string | null`, default `No filters.`. What an empty group says (shown in place of tags); `null` renders nothing at all while the group is empty.
- `focusWhenEmpty`: `RefObject<HTMLElement | null>`. Where focus goes once the user removes the last tag: the app's Filter button. Without it, focus is left to the browser.
- `description`: `string`. Help under the group.

## Types
- `TagGroupItem = { id: string; label: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the group
- `.tag`: each tag (data-key = its id)
- `.remove`: each remove button (data-key = its tag id)

```ts
await expect(page.locator('[data-testid="notes.filters.remove"][data-key="status:open"]')).toBeVisible()
await page.getByRole('button', { name: 'Remove Status: open' }).click()
await expect(page.getByTestId('notes.filters')).toHaveAttribute('data-state', 'empty')
```

## States
`data-state` on the root: `idle`, `empty`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Keyboard, roles and accessibility: [the full page](../src/TagGroup/README.md), also at https://brickyard.munero.co.uk/components/taggroup/.
