# RowList

Like things, one to a row: orders, notes, devices. A row can be a link and can hold actions.

Status: stable, added in 0.4.0.

## When to use
- Orders, notes, devices, errors: like things one per row.

## When not to
- Columns compared across rows: use Table.
- Facts about one thing: use KeyValue.

## Example
```tsx
import { Row, RowList } from '@munero/brickyard/RowList'

<RowList
  label="Notes"
  emptyText="No notes yet."
  testId="review.notes"
>
  <Row
    id="n1"
    href="/notes/n1"
    title="Logo too small"
    meta="0:12"
    lineClamp={2}
    testId="review.notes.row"
  >
    It is hard to read on a phone.
  </Row>
  <Row
    id="n2"
    href="/notes/n2"
    title="Sign cut off"
    meta="0:41"
    lineClamp={2}
    testId="review.notes.row"
  >
    Move the camera left, so that the last
    letter is in the frame.
  </Row>
  <Row
    id="n3"
    href="/notes/n3"
    title="Music too loud"
    meta="1:05"
    lineClamp={2}
    testId="review.notes.row"
  >
    The voice is lost from here to the end.
  </Row>
</RowList>
```

## Props: RowListProps
- `label`: `string`. What the list is, for assistive tech when no visible heading names it.
- `labelledBy`: `string`. The id of a visible heading that names the list (a Card's `headingId`); use it instead of `label`.
- `emptyText`: `ReactNode`. What an empty list says, in the words of the domain: "No notes on this preview yet."
- `isBusy`: `boolean`. Loading: aria-busy, data-state="loading". With no rows, loadingText over skeleton lines; rows on screen stay, under a striped bar.
- `loadingText`: `ReactNode`, default `Loading…`. What a list loading with no rows yet says, in words ("Loading orders…").
- `error`: `ReactNode`. The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it.
- `children`: `ReactNode`. The rows (Row elements).

## Props: RowProps
- `id`: `string`, required. The stable id of the thing (data-key): an order id, a message id. Never an index.
- `start`: `ReactNode`. A mark before the title and meta (an Avatar), centred against them. On a link row it sits inside the link: make it aria-hidden when it repeats the title.
- `title`: `ReactNode`. named/link: the row's name, bold.
- `meta`: `ReactNode`. A line of Tags and figures under or beside the title.
- `actions`: `ReactNode`. Row actions at the end (quiet Buttons, IconButtons). Not allowed with href: put a status in `end` there.
- `end`: `ReactNode`. Non-interactive content at the row's end: a status Tag, a count, a figure. Allowed on every kind, link rows included (it sits inside the link). Never a button or a link.
- `href`: `string`. Makes the whole row one link to the thing's page.
- `time`: `ReactNode`. note: a mono time (with its zone, e.g. "14:02 UTC").
- `isSelected`: `boolean`. The current or selected row: aria-current, a bar on its start edge and a tint.
- `tone`: `'neutral' | 'danger'`, default `neutral`. `danger`: the row failed. A danger edge on the inline start, a danger tint and data-state="error". Put the word in a Tag in `end` ("failed") or in the row's text, so the colour has words beside it.
- `lineClamp`: `1 | 2 | 3 | 4`. Link rows: hold the text under the meta line (`children`) to this many lines and cut the rest with an ellipsis. Every word stays in the link's accessible name, and the link leads to the whole text. Ignored on a row without `href`, where nothing would lead to the words that are cut.
- `children`: `ReactNode`. plain rows: free content. Otherwise extra text under the meta line.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: ul (RowList, with rows) or a div holding the empty or loading words / li (Row, with data-key, data-kind and data-tone)
- `.empty`: the empty words (a p)
- `.loading`: the loading words (a p), while busy with no rows yet
- `.start`: a mark before the title and meta (an Avatar); inside the link on a link row
- `.link`: a link row's link
- `.actions`: a row's actions
- `.end`: non-interactive content at the row's end (a status Tag); inside the link on a link row
- `.text`: the text under the meta line (children); data-line-clamp when a link row's lineClamp holds it
- `.error`: a failed load (EmptyState error: its parts are error.title, error.body, error.trace and error.retry), in place of the content or before it

```ts
const row = page.locator('[data-testid="review.notes.row"][data-key="n2"]')
await row.getByRole('link').click()
await page.getByRole('link', { name: /^Logo too small/ }).click()
await expect(page.getByTestId('review.notes.loading')).toBeVisible()
await expect(row.getByTestId('review.notes.row.text')).toHaveAttribute('data-line-clamp', '2')
await expect(page.locator('[data-testid="exports.list.row"][data-key="x2"]')).toHaveAttribute('data-state', 'error')
```

## States
`data-state` on the root: `idle`, `empty`, `loading`, `error`, `idle` on a Row, error on a Row with tone danger; a selected Row is aria-current.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- `lineClamp` takes 1 to 4 lines.
- In a padded Card, Dialog, Drawer, Popover, Disclosure or Notice the words of a row start on the container's text edge. Elsewhere the list keeps an inset of its own; a padded box of your own removes it with `--content-inset: 0px`. A selected or failed row's tint reaches 8 px past the words there; a scrolling box of your own between the two would cut it, so give that box `--content-inset: var(--space-2)`.

Keyboard, roles and accessibility: [the full page](../src/RowList/README.md), also at https://brickyard.munero.co.uk/components/rowlist/.
