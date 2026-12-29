# Card

One kind of content under a heading, with optional status, sections and actions. With `href`, the whole card is a link.

Status: stable, added in 0.4.0.

## When to use
- A region of a page that holds one kind of content (Recent orders, Stats, Files).
- With `status`: a short fact about the whole card beside its heading, such as an overdue or linked Tag.
- With `href`: a tile in a picker or grid that goes to one place (a workspace).
- With `region`: one of the few sections a person jumps between (a settings section), so a screen reader lists it and a test finds it by name.
- With `footer`: the actions that close the card (Save, Invite someone), under a rule after the body and sections, so they keep a padded place under a flush RowList or Table.
- With CardSection: a card in a few ruled parts that are always open (a billing address, then the payment), each with its own heading or none.

## When not to
- Inside another Card: cards never nest (refused in development): use nothing (no card in a card).
- A message rather than content: use Notice.
- A part that folds open and shut: a CardSection is always open and headed; both are direct children of the card, never a Disclosure inside a CardSection: use Disclosure (section variant).

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Tag } from '@munero/brickyard/Tag'

<Card
  title="Recent orders"
  sub="newest first"
  status={
    <Tag tone="warning">1 to pack</Tag>
  }
  actions={
    <Button size="sm">Export</Button>
  }
  padding="none"
  testId="dashboard.orders"
>
  <RowList label="Recent orders">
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
</Card>
```

## Props: CardProps
- `title`: `ReactNode`. The heading: names the content ("Live timeline").
- `headingLevel`: `2 | 3 | 4`, default `2`. The heading level, so the page outline stays right.
- `sub`: `ReactNode`. The mono sub-line: qualifies the heading ("all projects · newest first", "12 orders").
- `status`: `ReactNode`. A short status right after the heading and outside it (a Tag: "overdue", "linked"), before `sub` and `actions`. Never a button or a link (refused in development). Not part of the heading's name; rendered with href too, where it describes the link (aria-describedby).
- `actions`: `ReactNode`. Actions at the end of the header (quiet Buttons, a Link). Not allowed with href.
- `padding`: `'md' | 'none'`, default `md`. md: padded body. none: the body runs to the edges (a RowList, Table or media inside).
- `as`: `"section" | "article" | "div"`, default `section`. The element: section (default, a landmark-free region with a heading), article (self-contained), or div.
- `region`: `boolean`, default `false`. Name the card by its heading (aria-labelledby), so a section becomes a region landmark that a screen reader lists and a test finds with getByRole('region', { name }). For the few cards a person jumps between (a settings section); leave it off for a grid of cards, and for a card whose Table is named by its heading (that table is already a region of the same name). Needs `title`; not with as="div".
- `headingId`: `string`. The heading's id, so a RowList or Table inside is named by the same heading (their `labelledBy`). Needs `title`.
- `href`: `string`. Makes the whole card one link to this place (a picker tile). Needs `title`: the title is the link and its name.
- `isBusy`: `boolean`. The content is loading: aria-busy, data-state="loading". Put Skeletons in the body.
- `media`: `ReactNode`. Media above the header (an image or thumbnail), full bleed.
- `footer`: `ReactNode`. Ends the card with a row of actions (Buttons; a StatusLine `variant="plain"` first), under a rule, after the body and any CardSections. The row wraps start-aligned while the card is narrower than 30rem of its own width and sits in one end-aligned row at 30rem and wider; a Button with `fullWidth` takes the whole row while narrow and keeps its natural width when wide. Not rendered with href, as `actions` is not. A div, never a contentinfo landmark.
- `children`: `ReactNode`. The body; CardSection children are taken out of it and drawn after it, in their order.

## Props: CardSectionProps
- `id`: `string`, required. The stable id of the part (data-key): a field group's key, never an index.
- `title`: `ReactNode`. The section's heading, one level below the card's (an h3 in an h2 card). Leave it off for a ruled part with no heading.
- `children`: `ReactNode`. What the section holds.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: section/article/div
- `.header`: the header row
- `.title`: the heading
- `.link`: the title link (with href)
- `.status`: the status right after the heading, outside it (also with href, where it describes the link)
- `.sub`: the mono sub-line
- `.actions`: header actions
- `.body`: the body
- `.footer`: the footer row of actions (a div holding a wrapping Cluster; not rendered with href)
- `.section`: each CardSection (a div with data-key; its own testId replaces this one)

```ts
await page.getByRole('link', { name: 'North' }).click()
await expect(page.getByTestId('clients.northfield.status')).toHaveText('overdue')
await expect(page.getByTestId('dashboard.orders')).toHaveAttribute('data-state', 'idle')
await expect(page.getByRole('region', { name: 'Members' })).toBeVisible()
await expect(page.locator('[data-testid="billing.invoice.section"][data-key="address"]')).toContainText('Canal Wharf')
await page.getByTestId('billing.invoice.footer').getByRole('button', { name: 'Mark as paid' }).click()
```

## States
`data-state` on the root: `idle`, `loading`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- href needs a title; the title is the link and its name.
- region needs a title, as does headingId; the heading is its name.
- region names a section or an article; a div cannot be named.
- the status is never interactive; put a link or a button in actions, or leave it out.
- a card never nests in another card; use a heading and a list inside the one card instead.
- CardSection: a section is a direct child of a Card (fragments are fine), never inside its body or another component, nor outside a card.

## Notes
- Fills its container, also in a parent that sizes its children to fit, such as a grid with `justify-items: start`. For a narrower card, give it a narrower parent or a `max-inline-size`.

Keyboard, roles and accessibility: [the full page](../src/Card/README.md), also at https://brickyard.munero.co.uk/components/card/.
