# ChangeSet

Reviews many proposed changes together: a person opens each one, marks it to approve or to reject, and sends the marks.

Status: experimental, added in 0.14.1. It may change in any release.

## When to use
- An agent, an import or a colleague proposes several changes, and a person must decide on each before any of them runs.
- The changes depend on each other or differ in risk.

## When not to
- There is one action to decide on: use ActionReview.
- The person only reads what changed. A DiffView can be the `details` of a change: use DiffView.
- The person picks rows to act on, and nothing was proposed: use DataTable.

## Example
```tsx
import { ChangeSet } from '@munero/brickyard/ChangeSet'

<ChangeSet
  label="Changes to the spring price list"
  changes={changes}
  ifOneFails="stops"
  onSend={(decisions) => send(decisions)}
  testId="prices.changes"
/>
```

Yours to write:
- `changes`: `readonly Change[]`
- `send`: `(decisions: readonly ChangeDecision[]) => Promise<unknown>`

## Props: ChangeSetProps
- `label`: `string`. Its name: "Changes to the spring price list". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of a visible heading that names it.
- `changes`: `readonly Change[]`, required. The changes, in order. The first 50 are drawn, and 50 more at each press.
- `total`: `number`. How many there are, when `changes` holds only the ones loaded so far.
- `ifOneFails`: `'stops' | 'continues' | 'undoes-all' | 'unknown'`, required. What your server does with the rest when one fails. Said before the decisions are sent.
- `onSend`: `(decisions: readonly ChangeDecision[]) => void | Promise<unknown>`, required. Called with the marks when Send is pressed. Send can not be pressed again until the promise it returns ends, `isSending` has come and gone, a new `error` comes, or one of the changes gets another status. Without a promise it is held for five seconds at most.
- `onRetry`: `((ids: readonly string[]) => void | Promise<unknown>)`. Called with the id of a failed change whose Try again is pressed. Without it there is no such button.
- `isSending`: `boolean`, default `false`. The decisions are being sent.
- `error`: `string`. Why the last send was not taken. Announced; the marks are kept.
- `foot`: `ReactNode`. Under the list: a LoadMore, when more changes can be loaded.
- `headingLevel`: `2 | 3 | 4`, default `3`. The level of the changes' headings, so the page's outline stays right.
- `words`: `Partial<ChangeSetWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `Change = { id: string; revision: string; title: string; target: string; effects: string[]; reversibility: Reversibility; risk: Risk; requestedBy?: Actor | undefined; details?: ReactNode; isDetailsPartial?: boolean | undefined; dependsOn?: string[] | undefined; status?: ChangeStatus | undefined; statusDetail?: ReactNode }`
- `Reversibility = ActionReviewReversibility`
- `Risk = { level: 'standard' } | { level: 'high'; reason: string } | { level: 'unknown' }`
- `Actor = { kind: ActorKind; name: string; onBehalfOf?: string | undefined }`
- `ChangeStatus = DecisionStatus | 'stale' | 'applying' | 'applied' | 'failed' | 'skipped'`
- `ChangeDecision = { id: string; revision: string; choice: Mark }`
- `ChangeSetWords = { changes, change, notOpenedCount and 76 more, each a string }`
- `ActionReviewReversibility = 'undoable' | 'permanent' | 'unknown'`
- `ActorKind = 'human' | 'agent' | 'system'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the set, a group
- `.summary`: how many changes there are, and how many are not opened
- `.change`: one change, with data-key, `data-status`, `data-choice` (undecided, approve, reject), `data-opened` and `data-risk`
- `.open`: a change's row, a Disclosure; `open.trigger` is its button
- `.status`: where a change stands
- `.target`: what the change is done to
- `.effects`: its effects
- `.requested-by`: who asks for it
- `.needs`: the changes it needs, each with where it stands
- `.open-need`: the button that opens a change it needs
- `.risk`: a risk that is high or not known, with its reason
- `.reversibility`: whether it can be undone
- `.details`: the change itself, from `details`
- `.partial`: says that a part of the change is not shown
- `.new-version`: the button that shows an open change's new version
- `.choice`: the three choices: Not decided, Reject, Approve
- `.next`: the button that opens the next undecided change
- `.status-detail`: the line under a change
- `.retry`: Try again, on a change that failed
- `.foot`: what is under the list
- `.more`: the button that draws more changes
- `.result`: how many were applied, failed, not run and rejected
- `.approve-all`: marks the opened changes that may be approved together
- `.left-out`: what the button above leaves out, and why
- `.reject-all`: marks every undecided change to reject
- `.clear`: takes every mark away
- `.to-send`: the titles that are about to be approved
- `.more-titles`: the button that lists the rest
- `.tally`: how many are marked
- `.error`: the alert region for `error`
- `.send`: the Send button
- `.announced`: the polite live region
- `.announced-failure`: the live region for a change that fails

```ts
const set = page.getByRole('group', { name: 'Changes to the spring price list' })
await set.getByRole('button', { name: 'Raise the price of 12 products' }).click()
await set.getByRole('radio', { name: 'Approve' }).check()
await set.getByRole('button', { name: 'Send decisions' }).click()
await expect(set.locator('[data-key="prices"]')).toHaveAttribute('data-status', 'applied')
```

## States
`data-state` on the root: `idle`, `pending`, `error`, `success`, `empty`.
- pending: The decisions are being sent (`isSending`, or a promise from `onSend`), or a change is being applied.
- error: The decisions were not taken (`error`), or a change has failed (`statusDetail` says why).
- success: At least one change was applied, and every change was applied or rejected.
- empty: `changes` is empty.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a label or labelledBy, one of the two.
- two changes have the id "…". A decision goes by the id.

## Notes
- A change is `{ id, revision, title, target, effects, reversibility, risk, requestedBy?, dependsOn?, details?, status? }`: `{ id: 'email', revision: '2', title: 'Email 340 customers', target: 'Customers with an open order', effects: ['Each one gets the new prices.'], reversibility: 'permanent', risk: { level: 'high', reason: 'An email cannot be called back.' }, dependsOn: ['prices'] }`.
- The server enforces who may approve and what runs. This component only shows changes and collects choices.
- On the server, check who may approve, compare each `revision` with the stored one, check `dependsOn` again, and run the stored change, never one sent by the browser. Treat a decision that comes twice as one.
- Change `revision` whenever anything a person reads in a change is different, its `details` included. A new revision takes the mark away.
- `data-opened` means that the change was opened, not that anyone read it. Do not record it as proof.
- Approve all marks waiting changes that were opened in full, have a standard risk, can be undone, and have what they need. It names what it leaves out.
- A DiffView in `details` says by itself when lines are left out. For other content that is cut, set `isDetailsPartial`.
- Pass `unknown` to `ifOneFails` if you are not sure what your server does.
- Write `effects`, `risk` and `reversibility` from what your system knows, not from what the requester says.

Keyboard, roles and accessibility: [the full page](../src/ChangeSet/README.md), also at https://brickyard.munero.co.uk/components/changeset/.
