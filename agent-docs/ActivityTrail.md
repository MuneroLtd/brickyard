# ActivityTrail

Shows what people, agents and rules did, to what and when, with an Undo where one is possible.

Status: experimental, added in 0.14.1. It may change in any release.

## When to use
- People need to see who changed something, above all when some of the changes are made by an agent.
- A change can be taken back later, and the undo can fail.

## When not to
- The list is of things, or of events that nobody can undo and whose actor does not matter: use RowList.
- The lines are the output of a program and there are thousands of them: use LogView.
- The steps are a plan known in advance, with one of them current: use StepList.

## Example
```tsx
import { ActivityTrail } from '@munero/brickyard/ActivityTrail'

<ActivityTrail
  label="Activity on the spring price list"
  timeZone="Europe/London"
  events={[
    {
      id: 'raised',
      at: '2026-12-26T14:02:00Z',
      actor: {
        kind: 'agent',
        name: 'Tidy-up assistant',
        onBehalfOf: 'Mira Novak',
      },
      action: 'Raised 12 prices',
      target: 'Spring price list',
      undo: { status: 'available' },
    },
  ]}
  onUndo={(id) => undo(id)}
  testId="prices.activity"
/>
```

Yours to write:
- `undo`: `(id: string) => Promise<unknown>`

## Props: ActivityTrailProps
- `label`: `string`. Its name: "Activity on the spring price list". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of a visible heading that names it.
- `events`: `readonly ActivityEvent[]`, required. What happened, in the order it is shown.
- `timeZone`: `string`, required. The time zone of every time and every day, as an IANA name: Europe/London.
- `groupBy`: `"day" | "batch" | "none"`, default `day`. Headings by day, by the run that entries next to each other were part of, or none.
- `headingLevel`: `2 | 3 | 4`, default `3`. The level of the group headings, so the page's outline stays right.
- `onUndo`: `((id: string) => void | Promise<unknown>)`. Called with an entry's id when its Undo is pressed. Held until the promise it returns ends or the entry's undo gets another status. Without a promise it is held for five seconds at most.
- `filters`: `ReactNode`. Above the entries: the filters of the page.
- `foot`: `ReactNode`. Under the entries: a LoadMore.
- `isBusy`: `boolean`, default `false`. Loading: aria-busy, data-state="loading". Entries on screen stay.
- `loadingText`: `ReactNode`, default `Loading…`. What it says while it loads and has no entries.
- `error`: `ReactNode`. The load failed: a `<LoadFailure>`. It takes the place of the entries, or stands over the ones on screen.
- `emptyText`: `ReactNode`, default `No activity to show.`. With no entries. Say so when it is a filter that hides them.
- `words`: `Partial<ActivityTrailWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `ActivityEvent = { id: string; at: string; actor: Actor; action: string; target: string; details?: ReactNode; batch?: { id: string; label: string } | undefined; undo?: ActivityUndo | undefined; undone?: { by: Actor; at: string } | undefined }`
- `Actor = { kind: ActorKind; name: string; onBehalfOf?: string | undefined }`
- `ActivityUndo = { status: 'available' } | { status: 'pending' } | { status: 'failed'; reason: string; canRetry?: boolean | undefined }`
- `ActivityTrailWords = { zone: string; undo: string; undoing: string; undoneBy: string; notUndone: string; stillInPlace: string; saidUndone: string }`
- `ActorKind = 'human' | 'agent' | 'system'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the trail, a group named by `label` or `labelledBy`
- `.zone`: says which time zone the times are in
- `.group`: the entries of one day or one run, under their heading
- `.event`: one entry, with data-key, `data-actor` (human, agent, system) and `data-undo` (available, pending, failed, undone)
- `.target`: what it was done to
- `.actor`: who did it, and the word for its kind
- `.time`: when, a `<time>` with the exact instant
- `.details`: more about it, from `details`
- `.undo`: the Undo button
- `.undo-error`: why it was not undone
- `.undone`: who undid it, and when
- `.loading`: the words while it loads with no entries
- `.empty`: the words with no entries
- `.error`: the LoadFailure
- `.announced`: the polite live region: an undo that is done
- `.announced-failure`: the live region for an undo that failed

```ts
const trail = page.getByRole('group', { name: 'Activity on the spring price list' })
const raised = trail.locator('[data-key="raised"]')
await expect(raised).toHaveAttribute('data-actor', 'agent')
await raised.getByRole('button', { name: /^Undo/ }).click()
await expect(raised).toHaveAttribute('data-undo', 'undone')
```

## States
`data-state` on the root: `idle`, `loading`, `error`, `empty`.
- loading: `isBusy`. Entries on screen stay, under a striped bar; with none, `loadingText`.
- error: `error` holds a LoadFailure: the load failed. An undo that fails is said on its entry and leaves the trail idle.
- empty: `events` is empty. `emptyText` says why.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a label or labelledBy, one of the two.

## Notes
- The server enforces who may undo. This component only shows entries and asks for an undo: anyone can call the server without it.
- The server writes the record and lets nobody edit it. It leaves out entries that this person may not see.
- The server decides whether an undo is still possible when it is asked for, and treats a repeated undo as one.
- After `onUndo`, set the entry's `undo` to `pending`, then set `undone`, or `undo` to `failed` with a reason. The component never says Undone by itself.
- Keep an undone entry, and add a new entry for the undo.
- For an undo with effects of its own, open an ActionReview in a Dialog from `onUndo`.
- Take an actor's `kind` from what your server knows, not from its name.
- To say "14 more like this", send one entry that says it: a page of entries cannot know what is on the next page.

Keyboard, roles and accessibility: [the full page](../src/ActivityTrail/README.md), also at https://brickyard.munero.co.uk/components/activitytrail/.
