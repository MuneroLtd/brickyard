# EmptyState

Nothing to show yet, or it failed to load: what happened, why, and at most one action.

Status: stable, added in 0.4.0.

## When to use
- `empty`: a list or page with nothing in it yet, saying why and what will fill it.
- `empty` with `announce`: no results for a search or filter the user just ran.
- `error`: a load failed, in place of the content.
- `LoadFailure`: a failed load inside a RowList, Table, ChapterList or StepList, handed to its `error`. It takes the list's test ID (part `error`) and waits while the list's `isBusy` is set.

## When not to
- The content is still loading: use Skeleton.
- A failure of one row or action, with the content still shown: use Notice.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { EmptyState } from '@munero/brickyard/EmptyState'

<EmptyState
  title="No orders yet."
  action={
    <Button variant="primary">
      Add an order
    </Button>
  }
  testId="orders.empty"
>
  Orders you add appear here.
</EmptyState>
```

## Props: EmptyStateProps
- `variant`: `'empty' | 'error'`, default `empty`. empty: nothing yet. error: the load failed, in place of the content.
- `title`: `string`, required. The bold first sentence: "No orders yet." / "The orders could not be loaded."
- `children`: `ReactNode`. Why, and what will fill it (empty); the reason and what to do (error).
- `action`: `ReactNode`. At most one action (a Button or Link), e.g. "Create the first order".
- `traceId`: `string`. error: the trace id, shown in mono so it can be quoted in a report.
- `onRetry`: `(() => void)`. error: shows a Try again button.
- `isRetrying`: `boolean`. error: the retry is in flight (Try again pending).
- `attempt`: `number`. error: increase on each failed attempt so the failure is announced again; with `announce`, on each new search that came back empty.
- `announce`: `boolean`. empty: it replaces results the user just asked for (a search, a filter), so its first sentence is said politely (role="status"). error is always announced (role="alert").
- `retryLabel`: `string`, default `Try again`. error: the words on the retry button.
- `size`: `"page" | "compact"`, default `compact`. compact: inside a card or a list. page: in place of a whole page's content.

## Props: LoadFailureProps
- `title`: `string`, default `Couldn't load this`. What failed, in words: "The orders could not be loaded."
- `children`: `ReactNode`. Why, and what to do.
- `traceId`: `string`. Shown in mono, so it can be quoted in a report.
- `onRetry`: `(() => void)`. Shows Try again. It waits while the list's `isBusy` is set.
- `retryLabel`: `string`, default `Try again`. The words on the retry button.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: div
- `.title`: the bold first sentence
- `.body`: why, and what will fill it (children)
- `.announce`: the live region, mounted empty and filled after mount: alert (error) or status (empty with announce)
- `.trace`: the trace id
- `.retry`: Try again
- `.action`: the one action

```ts
await expect(page.getByTestId('orders.empty')).toHaveAttribute('data-state', 'empty')
await page.getByTestId('dashboard.load-error.retry').click()
```

## States
`data-state` on the root: `empty`, `error`, `pending`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

Keyboard, roles and accessibility: [the full page](../src/EmptyState/README.md), also at https://brickyard.munero.co.uk/components/emptystate/.
