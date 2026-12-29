# ActionReview

Asks a person to approve or reject one action before it runs: what it does, to what, and whether it can be undone.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Someone or something else wants to act, and a person must decide first: an agent, an import, a colleague's request.
- In a page, a list of requests or a conversation. In a Dialog when the work cannot go on without the decision.

## When not to
- The person started the action themselves and only has to confirm it: use Dialog.
- The person's own action must never happen in one press: use TypedConfirm.
- Something happened and there is nothing to decide: use Notice.

## Example
```tsx
import { ActionReview } from '@munero/brickyard/ActionReview'

<ActionReview
  action="Delete 14 recordings"
  target="Archive / March"
  effects={[
    '14 recordings are deleted.',
    'Links to them stop working.',
  ]}
  reversibility="permanent"
  requestedBy="Tidy-up assistant"
  onApprove={() => decide('approve')}
  onReject={() => decide('reject')}
  testId="files.review"
/>
```

Yours to write:
- `decide`: `(value: string) => Promise<unknown>`

## Props: ActionReviewProps
- `action`: `string`, required. What will be done, as the heading: "Delete 14 recordings". It names the review.
- `target`: `ReactNode`, required. What it is done to: a name, a path, an address, in full.
- `effects`: `readonly ReactNode[]`, required. What will be different afterwards, one line each. An empty list says that no effects were given.
- `reversibility`: `'undoable' | 'permanent' | 'unknown'`, required. Whether it can be undone. unknown is shown as plainly as permanent.
- `requestedBy`: `ReactNode`. Who or what asks for it: a person, a service, an agent.
- `status`: `'waiting' | 'approved' | 'rejected' | 'expired'`, default `waiting`. The decision. The buttons show only while it is waiting.
- `statusDetail`: `ReactNode`. A line under the decision: "By Mira Novak, 14:02", or an expiry the server set, as a time.
- `onApprove`: `() => void | Promise<unknown>`, required. Called when Approve is pressed. Send the choice to the server, which decides. Neither button can be pressed again until `pendingChoice` has come and gone, a new `error` or `status` comes, or the promise it returns ends. With no promise and no `pendingChoice` that is five seconds at most.
- `onReject`: `() => void | Promise<unknown>`, required. Called when Reject is pressed, as `onApprove` is.
- `pendingChoice`: `'approve' | 'reject'`. The choice being sent: its button says so, and neither can be pressed.
- `error`: `string`. Why the last choice was not taken. Announced; both buttons can be pressed again.
- `approveLabel`: `string`, default `Approve`. What the approving button says. Name the act where you can: "Delete recordings".
- `rejectLabel`: `string`, default `Reject`. What the rejecting button says.
- `headingLevel`: `2 | 3 | 4`, default `3`. The heading's level, so the page's outline stays right.
- `words`: `Partial<ActionReviewWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `ActionReviewWords = { target: string; effects: string; requestedBy: string; noEffects: string; undoable: string; permanent: string; unknown: string; approving: string; rejecting: string; waiting: string; approved: string; rejected: string; expired: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the review, a group named by the action
- `.action`: the heading
- `.target`: what the action is done to
- `.effects`: the effects
- `.requested-by`: who asks for it
- `.reversibility`: whether it can be undone, with `data-reversibility`
- `.error`: the alert region for a choice that failed; empty until one does
- `.status`: the status region that says where the decision stands
- `.status-detail`: the line under the status
- `.reject`: the Reject button
- `.approve`: the Approve button

```ts
const review = page.getByRole('group', { name: 'Delete 14 recordings' })
await expect(review.getByTestId('files.review.reversibility')).toHaveText('Cannot be undone.')
await review.getByRole('button', { name: 'Approve' }).click()
await expect(review).toHaveAttribute('data-status', 'approved')
await expect(review.getByRole('status')).toHaveText('Approved')
```

## States
`data-state` on the root: `idle`, `pending`, `error`, `disabled`.
- pending: `pendingChoice`: the choice is being sent. Its button says so, and neither can be pressed.
- error: `error`: the choice was not taken. The reason is announced and both buttons can be pressed again.
- disabled: Decided or expired: the buttons are gone. `data-status` says which: `waiting`, `approved`, `rejected` or `expired`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

## Notes
- The server must enforce the approval. This component only asks: anyone can call the server without it. The server decides who may approve, and refuses an action that has no approval.
- The server must check that what runs is what was shown. Keep the request on the server, send its id with the decision, and run the stored request. If the request has changed since it was shown, ask again.
- Make the server's side of the decision safe to repeat: the same request id twice is one decision. The component calls `onApprove` or `onReject` once for a press and then holds both buttons, but a request can be sent again by a retry, a second tab or another person.
- After a press both buttons are held until `pendingChoice` has come and gone, a new `error` or `status` comes, or the promise your handler returns ends. With no promise and no `pendingChoice`, they are held for five seconds at most. Return a promise or set `pendingChoice` for work that may take longer.
- Catch a failure inside the handler you pass, and set `error`. A returned promise that fails is reported as unhandled.
- Write `effects` and `reversibility` from what your system knows the action does, not from what the requester says about it. When you do not know, pass `unknown` or an empty list: both are said plainly.
- Pass the requester's words as strings. They are drawn as text, so markup in them does nothing.

Keyboard, roles and accessibility: [the full page](../src/ActionReview/README.md), also at https://brickyard.munero.co.uk/components/actionreview/.
