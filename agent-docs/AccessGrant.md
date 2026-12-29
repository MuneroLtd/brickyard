# AccessGrant

Asks a person what an agent or a person may do, to what, and until when, and lets them take it back.

Status: experimental, added in 0.14.1. It may change in any release.

## When to use
- An agent, an app or a person asks for access, and a person decides which parts of it to allow.
- Access that was granted is shown, and can be taken back.

## When not to
- One action waits for approval, not access that lasts: use ActionReview.
- Several changes are proposed and each needs a decision: use ChangeSet.
- A person changes a setting of their own and nobody asks for anything: use Switch.

## Example
```tsx
import { AccessGrant } from '@munero/brickyard/AccessGrant'

<AccessGrant
  requestedBy={{
    kind: 'agent',
    name: 'Refund helper',
    onBehalfOf: 'Mira Novak',
  }}
  reason="To refund late parcels"
  permissions={[
    {
      id: 'read',
      label: 'Read orders',
      target: 'All orders',
      risk: { level: 'standard' },
    },
    {
      id: 'refund',
      label: 'Refund orders',
      target: 'Orders under £50',
      risk: {
        level: 'high',
        reason: 'Money leaves the account.'
      },
    },
  ]}
  periods={[
    { id: 'hour', label: 'For 1 hour' },
    {
      id: 'open',
      label: 'Until I remove it',
      isOpenEnded: true,
    },
  ]}
  timeZone="Europe/London"
  revokeEffect={
    'It ends at once. Past refunds stay.'
  }
  onGrant={({ permissions, period }) =>
    grant(permissions, period)
  }
  onDeny={() => deny()}
  onRevoke={() => revoke()}
  testId="orders.access"
/>
```

Yours to write:
- `grant`: `(permissions: readonly string[], period: string) => Promise<unknown>`
- `deny`: `() => Promise<unknown>`
- `revoke`: `() => Promise<unknown>`

## Props: AccessGrantProps
- `requestedBy`: `Actor`, required. Who asks. Its name and its kind are in the heading's place and in the facts.
- `permissions`: `readonly AccessPermission[]`, required. What it asks for. Each one is ticked by the person: none is ticked at the start.
- `periods`: `readonly AccessPeriod[]`, required. How long it may last. None is chosen at the start. One with no end is drawn last.
- `timeZone`: `string`, required. The time zone of the end, as an IANA name: Europe/London.
- `revokeEffect`: `ReactNode`, required. What revoking does, and how soon: "It stops within a minute. Changes it has made stay."
- `onGrant`: `(choice: { readonly permissions: readonly string[]; readonly period: string; }) => void | Promise<unknown>`, required. Called with the ids that were ticked, in the order they are shown, and the period. Return the request's promise.
- `onDeny`: `() => void | Promise<unknown>`, required. Called on one press of Deny. Return the request's promise.
- `onRevoke`: `() => void | Promise<unknown>`, required. Called on one press of Revoke.
- `reason`: `string`. Why it asks, in its own words. Drawn as text.
- `status`: `'waiting' | 'granted' | 'denied' | 'expired' | 'revoked'`, default `waiting`. Where the grant stands, from the server.
- `granted`: `readonly string[]`. The ids of the permissions that were granted, from the server.
- `endsAt`: `string | null`. When it ends, as an ISO instant, from the server. null: it has no end.
- `statusDetail`: `ReactNode`. A line under the status: who decided, and when.
- `pendingChoice`: `'grant' | 'deny' | 'revoke'`. The choice that is being sent, when your app keeps it itself.
- `error`: `{ readonly choice: AccessGrantChoice; readonly reason: string; }`. The choice that was not taken, and why. Announced at once; its button can be pressed again.
- `headingLevel`: `2 | 3 | 4`, default `3`. The level of the heading, so the page's outline stays right.
- `words`: `Partial<AccessGrantWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `Actor = { kind: ActorKind; name: string; onBehalfOf?: string | undefined }`
- `AccessPermission = { id: string; label: string; target: string; risk: Risk; description?: string | undefined }`
- `Risk = { level: 'standard' } | { level: 'high'; reason: string } | { level: 'unknown' }`
- `AccessPeriod = { id: string; label: string; isOpenEnded?: boolean | undefined }`
- `AccessGrantWords = { heading, requestedBy, reason and 31 more, each a string }`
- `ActorKind = 'human' | 'agent' | 'system'`
- `AccessGrantChoice = 'grant' | 'deny' | 'revoke'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the request or the grant, a group named by its heading, with `data-status` (waiting, granted, denied, expired, revoked)
- `.requested-by`: who asks, and the word for its kind
- `.reason`: why, from `reason`
- `.permissions`: holds the question of what is allowed
- `.permission`: the checkboxes, a group
- `.period`: the choice of until when, a radio group
- `.high-risk-count`: how many of the ticked permissions are a high risk, or not known
- `.deny`: the Deny button
- `.grant`: the Grant button
- `.granted`: what it may do, and what was not granted
- `.status`: the words for where it stands
- `.ends`: when it ends
- `.status-detail`: the line under it, from `statusDetail`
- `.revoke`: the Revoke button
- `.revoke-effect`: what revoking does, from `revokeEffect`
- `.error`: the live region that says a choice was not taken, and why
- `.announced`: the polite live region: the newest status

```ts
const access = page.getByRole('group', { name: 'Refund helper asks for access' })
await access.getByRole('checkbox', { name: 'Read orders' }).check()
await access.getByRole('radio', { name: 'For 1 hour' }).check()
await access.getByRole('button', { name: 'Grant' }).click()
await expect(access).toHaveAttribute('data-status', 'granted')
```

## States
`data-state` on the root: `idle`, `pending`, `error`, `disabled`.
- pending: A choice is being sent.
- error: A choice was not taken: `error` says which and why.
- disabled: It was denied, has expired or was revoked: nothing is left to decide.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

## Notes
- The server enforces the grant. This component only asks and shows: the server checks each permission on every call and refuses a grant wider than what was asked for.
- The server sets the end and ends the access. `endsAt` shows what it set; an end that has passed is not Expired until you set `status`.
- Nothing is chosen at the start and no prop can choose. There is no button that allows everything.
- Say in `revokeEffect` how soon access stops and what stays.
- When a permission's words or its risk change, its tick is cleared, because the person agreed to the old words.
- Set `granted` to what the server granted, not to what was ticked.

Keyboard, roles and accessibility: [the full page](../src/AccessGrant/README.md), also at https://brickyard.munero.co.uk/components/accessgrant/.
