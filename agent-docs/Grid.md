# Grid

Columns that fit the space: as many as a minimum width allows, or a grid of 4, 8 or 12.

Status: stable, added in 0.4.0.

## When to use
- Tiles of like things (products, project cards, files): `minItemWidth`.
- A page of panels of different widths (main 8 + side 4 on desktop, full width on a phone): `GridItem span`.

## When not to
- The user can rearrange the panels: use WidgetGrid.
- Exactly a main part and a sidebar: use Split.

## Example
```tsx
import { Card } from '@munero/brickyard/Card'
import { Grid } from '@munero/brickyard/Grid'

<Grid
  minItemWidth="sm"
  gap="4"
  testId="products.grid"
>
  <Card title="Orders">
    <p>12 to pack.</p>
  </Card>
  <Card title="Deliveries">
    <p>Two today.</p>
  </Card>
  <Card title="Returns">
    <p>One to check.</p>
  </Card>
  <Card title="Invoices">
    <p>All paid.</p>
  </Card>
</Grid>
```

## Props: GridProps
- `minItemWidth`: `"md" | "sm" | "lg" | "xl"`. Auto-fit mode: each column at least this wide (theme sizes grid-sm … grid-xl). Overrides `columns`.
- `columns`: `PerBreakpoint<GridColumnCount>`, default `{ compact: 4, medium: 8, expanded: 12 }`. Span mode: the number of columns per size class.
- `gap`: `'none' | 'px' | '0-5' | '1' | '1-5' | '2' | '2-5' | '3' | '4' | '4-5' | '5' | '6' | '7' | '8' | 'gutter' | 'section'`, default `gutter`. The gap between cells, a step of the space scale.
- `as`: `"section" | "div" | "ul" | "ol"`, default `div`. The element. With ul/ol, items are li (GridItem as="li").
- `label`: `string`. Accessible name (for a section or a list).
- `children`: `ReactNode`. The tiles, or a GridItem for each where they span columns.

## Props: GridItemProps
- `span`: `PerBreakpoint<number>`, default `all columns`. Columns spanned per size class (the nearest one at or below applies).
- `as`: `"section" | "article" | "div" | "li"`, default `div`. The element.
- `itemKey`: `string`. A stable id for this item in a list (data-key), so tests find the item without an index.
- `children`: `ReactNode`. What the item holds.

## Types
- `PerBreakpoint<T> = T | Partial<Record<Breakpoint, T>>`
- `Breakpoint = 'compact' | 'medium' | 'expanded' | 'large' | 'xlarge'`
- `GridColumnCount = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the grid
- `.(GridItem testId)`: each item

```ts
await expect(page.getByTestId('products.grid')).toHaveAttribute('data-bp', 'compact')
```

## States
`data-state` on the root: `idle` (data-mode auto|span, data-bp compact|medium|expanded|large|xlarge, data-columns; items data-span).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Grid/README.md), also at https://brickyard.munero.co.uk/components/grid/.
