# KeyValue

Facts about one thing as labels and values. With `size="figure"`, a few large numbers.

Status: stable, added in 0.4.0.

## When to use
- Facts about one record: duration, sample rate, published date.
- size="figure": a few headline numbers read at a glance (counts on a dashboard, figures on a landing page), 2 to 4 in a row by the space they have.
- columns={4}: many short facts about one thing in a wide panel (a device, a session), four to a row once the list is 62.5rem wide.

## When not to
- Comparing the same facts across many records: use Table.
- A level against a known range (disk used, quota), where the bar says how full it is: use Meter.

## Example
```tsx
import { KeyValue } from '@munero/brickyard/KeyValue'

<KeyValue
  items={[
    {
      id: 'duration',
      label: 'Duration',
      value: '3 min 41 s',
    },
    {
      id: 'size',
      label: 'Picture size',
      value: '1920 × 1080',
    },
    {
      id: 'published',
      label: 'Published',
      value: '12 March',
    },
    {
      id: 'views',
      label: 'Views (48 h)',
      value: null,
    },
  ]}
  testId="video.facts"
/>
```

## Props: KeyValueProps
- `items`: `readonly KeyValueItem[]`, required. The facts, in order: a label and a value each.
- `layout`: `'grid' | 'rows'`, default `grid`. grid: two columns of label over value once the list is 22rem wide, one below. rows: label left, value right. Ignored when size is figure.
- `size`: `KeyValueSize`, default `default`. figure: label above a large value, 2 to 4 columns by the list's width, never more columns than items.
- `columns`: `2 | 4`, default `2`. grid only: 4 lays the facts out in four columns once the list is 62.5rem wide (two from 22rem, one below), never more columns than items. 2 stays at two columns from 22rem. Ignored by rows and figure.
- `missingText`: `string`, default `Not known`. Words for a missing value.
- `proseValues`: `boolean`, default `false`. Values in the body face instead of mono (prose values).

## Types
- `KeyValueItem = { id: string; label: ReactNode; value: ReactNode | null | undefined; missingText?: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: dl
- `.item`: each pair (data-key = its id)

```ts
await expect(page.locator('[data-testid="video.facts.item"][data-key="duration"] dd')).toHaveText('3 min 41 s')
await expect(page.locator('[data-testid="pipeline.counts"]')).toHaveAttribute('data-size', 'figure')
await expect(page.locator('[data-testid="account.facts.item"][data-key="signin"] dd')).toHaveAttribute('data-missing', 'true')
```

## States
`data-state` on the root: `idle`, `empty`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- Fills its container, also in a parent that sizes its children to fit, such as a grid with `justify-items: start`. Its columns follow its own width.
- In a padded Card, Dialog, Drawer, Popover, Disclosure or Notice the labels start on the container's text edge. Elsewhere the list keeps an inset of its own; a padded box of your own removes it with `--content-inset: 0px`.

Keyboard, roles and accessibility: [the full page](../src/KeyValue/README.md), also at https://brickyard.munero.co.uk/components/keyvalue/.
