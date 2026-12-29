# Widget

One panel of a dashboard, with its loading, empty and error states.

Status: stable, added in 0.4.0.

## When to use
- What a widget type's render function returns: <Widget title="Orders">…existing components…</Widget>.

## When not to
- A fixed panel on a page users cannot rearrange: use Card.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Widget } from '@munero/brickyard/Widget'

<Widget
  title="Orders"
  sub="2 to pack"
  flush
  actions={
    <Button size="sm">Add an order</Button>
  }
  testId="dashboard.orders"
>
  <RowList label="Orders">
    <Row
      id="1042"
      title="Order 1042"
      meta="Mira Okafor · 3 items"
    />
    <Row
      id="1041"
      title="Order 1041"
      meta="Harbour Lane · 12 items"
    />
  </RowList>
</Widget>
```

## Props: WidgetProps
- `title`: `string`, required. The widget's name, its heading ("Orders").
- `sub`: `ReactNode`. The mono sub-line: scope or count ("3 waiting").
- `actions`: `ReactNode`. Header actions (quiet Buttons, a Link). Replaced by the edit controls while the page is edited.
- `state`: `'ready' | 'loading' | 'empty' | 'error'`, default `ready`. What the body shows: its children, or its loading, empty or error state.
- `emptyTitle`: `string`, default `Nothing here yet`. Empty state: its bold line.
- `emptyText`: `ReactNode`. Empty state: why, and what fills it.
- `error`: `LoadError`. Error state details.
- `flush`: `boolean`, default `false`. Body runs to the edges (a RowList or Table inside).
- `headingLevel`: `2 | 3`, default `2`. The level of its heading.
- `children`: `ReactNode`. The body, shown when `state` is ready.

## Types
- `LoadError = { title?: string; reason?: string; traceId?: string; onRetry?: () => void; isRetrying?: boolean }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the Card (in a WidgetGrid: <page>.widget.<id>.card)
- `.skeleton`: loading skeleton
- `.empty`: the empty state
- `.error`: the error state (with Try again)

```ts
await expect(page.getByTestId('dashboard.widget.orders.card')).toHaveAttribute('data-state', 'idle')
await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible()
```

## States
`data-state` on the root: `idle` (state ready), `loading`, `empty`, `error` (on the wrapper); the Card inside has idle|loading.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Widget passes `title`, `sub` and `actions` to its Card and nothing else: it has no `status`. Its state (loading, empty, error) is shown in the body; for a status beside the heading, use a Card.

Keyboard, roles and accessibility: [the full page](../src/Widget/README.md), also at https://brickyard.munero.co.uk/components/widget/.
