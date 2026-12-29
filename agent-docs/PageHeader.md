# PageHeader

The top of a page: its one h1, a mono sub-line, the page's actions and, on a sub-page, the back link.

Status: stable, added in 0.4.0.

## When to use
- Every page, once, at the top.
- `entity`: a page about one thing, with its kind and tags.
- size="display": the headline of a landing or marketing page; app screens keep the default.
- narrowTitle="label": a page whose titles run long; under 37.5rem of the header's own container (a phone, a narrow pane) the title takes the label role and wraps in full, nothing cut.

## When not to
- A heading for a region inside the page: use Card title.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { PageHeader } from '@munero/brickyard/PageHeader'

<PageHeader
  title="Order 1042"
  sub="placed 12 March · 3 items"
  back={{
    href: '/orders',
    label: 'Orders',
  }}
  actions={
    <Button variant="primary">
      Refund
    </Button>
  }
  testId="order.header"
/>
```

## Props: PageHeaderProps
- `title`: `ReactNode`, required. The page's h1. One per page.
- `variant`: `'page' | 'entity'`, default `page`. page: heading, sub-line, actions. entity: kind label, identity, tags.
- `sub`: `ReactNode`. The mono sub-line: qualifies, never repeats, the heading.
- `kind`: `string`. entity: what kind of thing this is ("Customer", "Project"), small caps above the identity, inside the h1: the heading reads kind then identity ("Project Atlas").
- `tags`: `ReactNode`. entity: Tags under the identity.
- `actions`: `ReactNode`. The page's actions, at the end (one primary at most).
- `back`: `{ readonly href: string; readonly label: string; }`. The back link on a sub-page: where it goes and its words ("Timeline").
- `size`: `PageHeaderSize`, default `default`. display: the h1 in the theme's display-hero role, large and fluid, for a landing or marketing page; default: the page title of a tool screen.
- `narrowTitle`: `'display' | 'label'`, default `display`. For a page whose titles run long: label puts the title in the label role under 37.5rem of the header's own container (a phone, a narrow pane), wrapping in full with nothing cut. The default size only: a size="display" headline keeps its hero role.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: header
- `.title`: the h1
- `.sub`: sub-line
- `.kind`: entity kind label, inside the h1
- `.tags`: entity tags
- `.actions`: page actions
- `.back`: the back Link

```ts
await expect(page.getByRole('heading', { level: 1 })).toHaveText('Order 1042')
await page.getByTestId('order.header.back').click()
await expect(page.getByRole('heading', { level: 1, name: 'Project Atlas' })).toBeVisible() // entity: kind then identity
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Fills its container, also in a parent that sizes its children to fit, such as a grid with `justify-items: start`. Its narrow layout follows its own width.

Keyboard, roles and accessibility: [the full page](../src/PageHeader/README.md), also at https://brickyard.munero.co.uk/components/pageheader/.
