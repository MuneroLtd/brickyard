# Skeleton

The shape of content that is still loading, as still lines or blocks.

Status: stable, added in 0.4.0.

## When to use
- A region whose content takes more than about a second to arrive.

## When not to
- Loads under about a second (it only flashes): use nothing.
- An operation with known progress, or one over about ten seconds: use Progress.

## Example
```tsx
import { Card } from '@munero/brickyard/Card'
import { Skeleton } from '@munero/brickyard/Skeleton'

<Card title="Recent orders" isBusy>
  <Skeleton
    variant="text"
    lines={4}
    label="Loading orders…"
    testId="orders.loading"
  />
</Card>
```

## Props: SkeletonProps
- `variant`: `'line' | 'text' | 'block'`, default `line`. line: one bar. text: several lines, the last shorter. block: a rectangle (media, a card body).
- `lines`: `number`, default `3`. text: how many lines.
- `width`: `string`, default `100%`. A CSS width for line and block ("60%", "12rem").
- `height`: `string`, default `8rem`. block: a CSS height.
- `label`: `string`. Words for assistive tech: "Loading orders…". Give it once per loading region.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: span (shapes aria-hidden)

```ts
await expect(page.getByTestId('orders.list')).toHaveAttribute('data-state', 'idle')
```

## States
`data-state` on the root: `loading`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Skeleton/README.md), also at https://brickyard.munero.co.uk/components/skeleton/.
