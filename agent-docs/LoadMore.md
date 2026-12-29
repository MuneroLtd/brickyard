# LoadMore

The button at the foot of a list that loads the next page, with its failure and the words for the end of the list.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Under a RowList or a Table whose rows come in pages from a cursor: errors, orders, a log.

## When not to
- An action that is not the next page of the list above it: use Button.
- The list has no rows at all: use EmptyState.

## Example
```tsx
import { LoadMore } from '@munero/brickyard/LoadMore'

<LoadMore
  label="Load older"
  onPress={loadOlder}
  isBusy={isLoading}
  busyText="Loading older errors…"
  hasMore={cursor !== null}
  endText="No older errors."
  announcement={`${added} more loaded.`}
  testId="errors.older"
/>
```

Yours to write:
- `loadOlder`: `() => void`
- `isLoading`: `boolean`
- `cursor`: `string | null`
- `added`: `number`

## Props: LoadMoreProps
- `label`: `string`, required. The button's words, saying what comes: "Load older", "Show more orders".
- `onPress`: `(() => void)`. Called when the button is pressed. Give this or `href`.
- `href`: `string`. The address of the next page, for a list the server draws: the button is then a link.
- `isBusy`: `boolean`, default `false`. A load is running: the button says `busyText`, keeps focus and refuses presses.
- `busyText`: `string`, default `Loading…`. The button's words while a load runs: "Loading older orders…".
- `hasMore`: `boolean`, default `true`. Whether there is another page. Once there is none, `endText` takes the button's place.
- `endText`: `string`, default `Nothing more to load.`. What the foot says once everything is loaded: "No older orders."
- `error`: `ReactNode`. The load failed: a `<LoadFailure>` (from EmptyState), shown above the button. Leave out its `onRetry`: pressing the button is trying again.
- `announcement`: `string`. What the last load brought, as a count: "20 more loaded." Announced politely when the load ends, never shown.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the foot
- `.button`: the button, or the link when `href` is given
- `.end`: the words that take the button's place once everything is loaded
- `.error`: the failure (a LoadFailure), above the button
- `.status`: the polite live region that says what a load brought

```ts
await page.getByRole('button', { name: 'Load older' }).click()
await expect(page.getByTestId('errors.older')).toHaveAttribute('data-state', 'pending')
await expect(page.getByTestId('errors.older.status')).toHaveText('20 more loaded.')
await page.getByRole('button', { name: 'Load older' }).click()
await expect(page.getByTestId('errors.older.end')).toBeFocused()
```

## States
`data-state` on the root: `idle`, `pending`, `error`, `empty` (nothing more to load).
- pending: isBusy.
- error: `error` holds a failure. It stays on screen while the next try runs, when the state is pending.
- empty: hasMore is false.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

## Notes
- Set `isBusy` for every load, however short: the announcement is said when it ends.
- Pass `error={failed && <LoadFailure title="The older errors could not be loaded." />}` with no `onRetry`: the button is the way to try again. The failure is an element so that an app that shows none does not load it.
- With `href` it is a link to the next page, which a server can draw. `onPress` needs a client component.
- Its words line up with the rows of the RowList or Table above it, in a padded container and outside one.

Keyboard, roles and accessibility: [the full page](../src/LoadMore/README.md), also at https://brickyard.munero.co.uk/components/loadmore/.
