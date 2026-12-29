# TypedConfirm

A typed-word confirmation for an action that must never happen in one click; the body and actions of a Dialog.

Status: stable, added in 0.4.0.

## When to use
- Irreversible, bulk or dangerous actions: purge data, close an account, delete a workspace.

## When not to
- A single undoable-or-small deletion: a plain confirm is enough: use Dialog (alertdialog).

## Example
```tsx
import { TypedConfirm } from '@munero/brickyard/TypedConfirm'

<TypedConfirm
  word="PURGE"
  actionLabel="Purge records"
  pendingLabel="Purging…"
  pending={busy}
  onConfirm={purge}
  onCancel={close}
  testId="data.purge"
>
  <p>
    Every record before 1 March is deleted.
  </p>
</TypedConfirm>
```

Yours to write:
- `busy`: `boolean`
- `purge`: `() => void`
- `close`: `() => void`

## Props: TypedConfirmProps
- `word`: `string`, required. The word to type, exactly ("PURGE").
- `actionLabel`: `string`, required. What the action's button says: "Purge 1,204 records".
- `pendingLabel`: `string`, required. What it says while in flight: "Purging…".
- `pending`: `boolean`, required. The action is in flight: its button shows `pendingLabel` and the box is read-only.
- `onConfirm`: `() => void`, required. Called when the action is pressed with the word typed exactly.
- `onCancel`: `() => void`, required. Called when Cancel is pressed: close the dialog.
- `cancelLabel`: `string`, default `Cancel`. The words on the button that leaves without acting.
- `help`: `string`, default `"Exactly as shown, in capitals." when the word is upper case, else "Exactly as shown."`. The help under the box.
- `initialFocus`: `'input' | 'cancel' | 'none'`, default `input`. What takes focus when it opens: the box, or Cancel, the least destructive action, for a confirm that is hard to undo (APG Dialog (Modal)), or none, for the body shown in a page outside a dialog, where focus stays where the user put it (WCAG 2.4.3).
- `defaultValue`: `string`, default `""`. What the box holds when it opens. Equal to the word, the action is enabled at once.
- `children`: `ReactNode`, required. What confirming does, and any failure to say, above the box.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the form
- `.input`: the word box
- `.error`: the refusal message
- `.cancel`: Cancel
- `.confirm`: the danger action
- `.confirm.reason`: the line saying why the action waits ("Enabled once the box says WORD."), under the actions; Button's `reason` part

```ts
await page.getByRole('textbox', { name: 'Type PURGE to confirm' }).fill('PURGE')
await page.getByTestId('data.purge.confirm').click()
await expect(page.getByTestId('data.purge')).toHaveAttribute('data-state', 'pending')
```

## States
`data-state` on the root: `idle` (until and after the word matches; the confirm part is aria-disabled until it does), `error` (refused), `pending`.
- idle: the action is refused with Button's `disabledReason` "Enabled once the box says WORD." (still focusable, `aria-disabled`, `data-state="disabled"` on the confirm part): a line under the actions, ending under the buttons, that describes it. A press on it before the word matches is answered by the box (marked invalid, the alert says what to type, focus back in the box), through Button's `onRefusedPress`, not by Button's "Not yet:".
- error: a submit before the word matches: nothing confirmed, the box invalid with what to type, focus back in it.
- pending: the action says what is happening, takes no second press; the box is read-only.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

Keyboard, roles and accessibility: [the full page](../src/TypedConfirm/README.md), also at https://brickyard.munero.co.uk/components/typedconfirm/.
