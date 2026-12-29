# Pagination

The numbered pages of a long list, and which one this is.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Under a Table or a RowList that a server cuts into numbered pages: search results, orders, a catalogue.

## When not to
- The list pages by a cursor, so there is no page count: use LoadMore.
- The parts have names, not numbers: use Tabs.
- The steps of a task, in order: use StepList.

## Example
```tsx
import { Pagination } from '@munero/brickyard/Pagination'

<Pagination
  page={3}
  pageCount={12}
  href="/orders?page={page}"
  label="Order pages"
  testId="orders.pages"
/>
```

## Props: PaginationProps
- `pageCount`: `number`, required. How many pages there are. With one or none there is nothing to choose, and nothing is drawn.
- `page`: `number`. The page shown, from 1.
- `defaultPage`: `number`, default `1`. The page shown first, when Pagination keeps it itself.
- `href`: `string`. The address of a page, with {page} where its number goes: "/orders?page={page}". The controls are then links, and `page` is required.
- `onPageChange`: `((page: number) => void)`. Called with the page chosen, when there is no `href`. The controls are then buttons.
- `label`: `string`, default `Pages`. The landmark's name; say which list when a page has two.
- `words`: `Partial<PaginationWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `PaginationWords = { previous: string; previousPage: string; next: string; nextPage: string; page: string; count: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the navigation landmark
- `.previous`: the link or button for the page before; `data-state="disabled"` on the first page
- `.page`: a numbered link or button; `data-key` is its number
- `.status`: the polite live region that says which page this is, of how many
- `.next`: the link or button for the page after; `data-state="disabled"` on the last page

```ts
await expect(page.getByTestId('orders.pages.status')).toHaveText('Page 3 of 12')
await page.getByRole('link', { name: 'Page 4', exact: true }).click()
await expect(page).toHaveURL(/page=4$/)
await expect(page.getByRole('link', { name: 'Page 4', exact: true })).toHaveAttribute('aria-current', 'page')
await page.getByRole('link', { name: 'Next page' }).click()
await expect(page.getByTestId('orders.pages.status')).toHaveText('Page 5 of 12')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- `href` is text with `{page}` where the number goes, so a server component can pass it. Links can be opened in a new tab, shared and gone back to; use `onPageChange` only for a page with no address.
- Focus stays on the control pressed. To send it to the list's heading, focus the heading in `onPageChange`, or after your router's navigation (`focusPageTitle` from PageHeader).
- With one page or none it draws nothing.
- With `href`, pass `page` from the address. A press on the page shown calls nothing.
- Use one for a list. With one above it and one below, a screen reader announces each change twice.
- Find a number by its exact name: "Page 1" is also the start of "Page 12".

Keyboard, roles and accessibility: [the full page](../src/Pagination/README.md), also at https://brickyard.munero.co.uk/components/pagination/.
