# Stack

Blocks one under another, with an even gap from the theme's spacing.

Status: stable, added in 0.4.0.

## When to use
- The sections of a page, the fields of a form, the cards in a column.
- A list of like things laid out as a column (`as="ul"`).

## When not to
- Things side by side that wrap: use Cluster.
- A list of rows with dividers and actions: use RowList.

## Example
```tsx
import { Card } from '@munero/brickyard/Card'
import { Stack } from '@munero/brickyard/Stack'

<Stack gap="4" testId="dashboard.body">
  <Card title="Next delivery">
    <p>Thursday, before noon.</p>
  </Card>
  <Card title="This week">
    <p>Three orders to pack.</p>
  </Card>
</Stack>
```

## Props: StackProps
- `gap`: `'none' | 'px' | '0-5' | '1' | '1-5' | '2' | '2-5' | '3' | '4' | '4-5' | '5' | '6' | '7' | '8' | 'gutter' | 'section'`, default `4`. The gap between children, a step of the space scale.
- `align`: `"start" | "center" | "end" | "stretch"`, default `stretch`. Cross-axis alignment. stretch makes every child full width.
- `as`: `"form" | "section" | "div" | "ul" | "ol" | "header" | "footer"`, default `div`. The element. Use ul/ol for a list of like things (then children are li).
- `label`: `string`. Accessible name when `as` is section (a region needs one) or a list needs one.
- `children`: `ReactNode`. The items, one under the other.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the column

```ts
await expect(page.getByTestId('dashboard.body')).toBeVisible()
```

## States
`data-state` on the root: `idle` (data-gap and data-align describe it).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Stack/README.md), also at https://brickyard.munero.co.uk/components/stack/.
