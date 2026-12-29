# Breadcrumbs

The pages above this one, each a link, and this page's name.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- At the top of a page that sits two or more levels down, above its PageHeader.

## When not to
- One level up is all there is: its `back` link says so in less room: use PageHeader.
- The app's main pages, side by side: use AppNav.
- The steps of a task, in order: use StepList.

## Example
```tsx
import { Breadcrumbs } from '@munero/brickyard/Breadcrumbs'

<Breadcrumbs
  items={[
    {
      id: 'home',
      label: 'Home',
      href: '/',
    },
    {
      id: 'orders',
      label: 'Orders',
      href: '/orders',
    },
  ]}
  current="Order 1042"
  testId="order.path"
/>
```

## Props: BreadcrumbsProps
- `items`: `readonly Breadcrumb[]`, required. The pages above this one, the top one first.
- `current`: `string`, required. This page's name. It is the last step and not a link.
- `label`: `string`, default `Breadcrumbs`. The landmark's name.
- `moreLabel`: `string`, default `All levels`. The name of the button that shows every level in a narrow container.

## Types
- `Breadcrumb = { id: string; label: string; href: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the navigation landmark; `data-expanded` once the All levels button is pressed
- `.item`: the link to a page above; the step around it has its id as `data-key`
- `.current`: this page's name
- `.more`: the button that shows every level, in a narrow container

```ts
await expect(page.getByTestId('order.path.current')).toHaveText('Order 1042')
await page.getByRole('navigation', { name: 'Breadcrumbs' }).getByRole('link', { name: 'Orders' }).click()
await expect(page).toHaveURL(/orders$/)
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- `current` is the page's own name, as its `h1` says it. `items` holds only the pages above.
- Beside a PageHeader, leave out its `back` link: the trail already has it.

Keyboard, roles and accessibility: [the full page](../src/Breadcrumbs/README.md), also at https://brickyard.munero.co.uk/components/breadcrumbs/.
