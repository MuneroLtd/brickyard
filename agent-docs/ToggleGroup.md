# ToggleGroup

A named row of buttons with one pressed: a view, a mode or a device, changed at once.

Status: stable, added in 0.9.0.

## When to use
- `row`: a few short choices that act the moment one is pressed (a view: List, Map, Timeline; a mode).
- `scroll`: items with a name, a detail line and a status that may not fit across a phone (devices, channels); the row scrolls sideways and brings the pressed item into view when the app changes it.
- `allowsNone`: a filter that can be off. Pressing the pressed item lets it go, so no "Any" item is needed.
- Items carry an optional `detail` line and a `status` in words; both are part of the item's name, after its label.

## When not to
- A choice inside a form that is submitted, or one that needs an explanation per option: use RadioGroup.
- Switching between panels of one thing on the page: use Tabs.
- More choices than fit, or long labels: use Select.
- One setting that is on or off: use Switch.

## Example
```tsx
import { ToggleGroup } from '@munero/brickyard/ToggleGroup'

<ToggleGroup
  label="View"
  items={[
    { id: 'list', label: 'List' },
    { id: 'map', label: 'Map' },
    { id: 'timeline', label: 'Timeline' },
  ]}
  value={view}
  onChange={setView}
  testId="reports.view"
/>
```

Yours to write:
- `view`: `'list' | 'map' | 'timeline'`
- `setView`: `(value: 'list' | 'map' | 'timeline') => void`

## Props: ToggleGroupProps
- `label`: `string`, required. The group's name: "View", "Device". Always given; hide it visually with labelVisibility="hidden".
- `labelVisibility`: `"hidden" | "visible"`, default `visible`. Whether the label is shown, or only read by assistive technology.
- `items`: `readonly ToggleGroupItem<T>[]`, required. The buttons, in order.
- `value`: `ToggleChoice<T, None>`. The pressed item's id (controlled). With `allowsNone`, null for none.
- `defaultValue`: `T`. The item pressed first (uncontrolled). Without value or defaultValue, the first item that can be pressed; with `allowsNone`, none.
- `onChange`: `((id: ToggleChoice<T, None>) => void)`. Called with the id of the item pressed, never with the one already pressed, and never while pending. With `allowsNone`, called with null when the pressed item is pressed again.
- `allowsNone`: `None`, default `false`. None need be pressed: pressing the pressed item lets it go. For a filter that can be off.
- `variant`: `'row' | 'scroll'`, default `row`. row: wraps onto more lines when it does not fit. scroll: one line that scrolls sideways, each end that hides items fading.
- `isPending`: `boolean`. The app's change is in flight: aria-busy, every item aria-disabled, presses refused, focus kept, and a ring turning in the item that waits (`data-pending`): the one last pressed, else the pressed one. data-state="pending".
- `isDisabled`: `boolean`. No item can be pressed. data-state="disabled".

## Types
- `ToggleGroupItem<T> = { id: T; label: string; detail?: string; status?: string; isDisabled?: boolean }`
- `ToggleChoice<T, None> = None extends true ? T | null : T`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the group (its label and its toolbar); carries `data-state` and `data-variant`
- `.label`: the group's visible name; it names the toolbar
- `.toolbar`: the toolbar holding the items; `aria-busy` while pending; with `variant="scroll"`, `data-more-start` / `data-more-end` while that end hides items
- `.item`: each toggle button (with `data-key` = its id); `aria-pressed` true on the pressed one; `data-pending` on the one that is waiting

```ts
await page.getByRole('toolbar', { name: 'View' }).getByRole('button', { name: 'Map' }).click()
await expect(page.getByRole('button', { name: 'Map' })).toHaveAttribute('aria-pressed', 'true')
await expect(page.locator('[data-testid="reports.view.item"][data-key="map"]')).toHaveAttribute('aria-pressed', 'true')
await expect(page.getByTestId('reports.view')).not.toHaveAttribute('data-state', 'pending')
```

## States
`data-state` on the root: `idle`, `pending`, `disabled`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- ToggleGroup needs at least one item.
- ToggleGroup has two items with the id "…": each id names one item.
- "…" is not the id of an item in this ToggleGroup: value names the pressed item.

Keyboard, roles and accessibility: [the full page](../src/ToggleGroup/README.md), also at https://brickyard.munero.co.uk/components/togglegroup/.
