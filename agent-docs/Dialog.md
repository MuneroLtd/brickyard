# Dialog

Asks for a decision or a short task before the page goes on.

Status: stable, added in 0.4.0.

## When to use
- A short task that must finish before the page continues (rename, add).
- `role="alertdialog"`: confirm an action that cannot be undone; its own confirm button is danger.

## When not to
- Detail beside a list, where the list should stay in view: use Drawer.
- A few controls anchored to a trigger: use Popover.
- The action must never happen in one click: use TypedConfirm (inside Dialog).

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Dialog, DialogActions, DialogBody, DialogTrigger } from '@munero/brickyard/Dialog'

<DialogTrigger>
  <Button>Delete note…</Button>
  <Dialog
    title="Delete this note?"
    role="alertdialog"
    describedBy="why"
    testId="review.delete-note"
  >
    {({ close }) => (
      <>
        <DialogBody>
          <p id="why">
            The note is removed for
            everyone.
          </p>
        </DialogBody>
        <DialogActions>
          <Button onPress={close}>
            Keep it
          </Button>
          <Button
            variant="danger"
            onPress={() =>
              remove().then(close)
            }
          >
            Delete note
          </Button>
        </DialogActions>
      </>
    )}
  </Dialog>
</DialogTrigger>
```

Yours to write:
- `remove`: `() => Promise<void>`

## Props: DialogProps
- `title`: `string`, required. The heading that names it ("Delete this note?"). Required: it is the dialog's accessible name.
- `role`: `"dialog" | "alertdialog"`, default `dialog`. dialog: a task. alertdialog: a confirmation that interrupts; pass `describedBy` with the consequence.
- `describedBy`: `string`. The id of the element saying what it is about (an alertdialog's consequence).
- `isOpen`: `boolean`. Open state when controlled. Leave undefined inside a DialogTrigger.
- `onOpenChange`: `((isOpen: boolean) => void)`. Called with false when Esc, Cancel or the scrim (if allowed) closes it.
- `closesOnScrim`: `boolean`, default `false`. Whether a press on the scrim closes it. Off by default, so typed entries are not lost to a stray tap.
- `size`: `'md' | 'lg'`, default `md`. md: 560 px. lg: 760 px, for a task with a table or two columns.
- `children`: `ReactNode | ((opts: { close: () => void; }) => ReactNode)`, required. The body and actions (DialogBody, DialogActions), or a function given `close`.

## Props: DialogBodyProps
- `children`: `ReactNode`, required. What the dialog says or asks, between its title and its actions.

## Props: DialogActionsProps
- `children`: `ReactNode`, required. The actions: the safe choice first, at most one primary, the main one last.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the dialog element
- `.title`: its heading
- `.scrim`: the overlay behind it

```ts
await page.getByRole('button', { name: 'Delete note…' }).click()
const dialog = page.getByRole('alertdialog', { name: 'Delete this note?' })
await dialog.getByRole('button', { name: 'Delete note' }).click()
await expect(dialog).toBeHidden()
```

## States
`data-state` on the root: `idle` (while open, and while it animates out: closing is the scrim's inert attribute).
- open: present while open; a dialog closed through `isOpen` leaves the page after its exit motion (1 ms in test mode), so wait for it to be hidden, not for a state.
- closed: while it animates out after closing (through `isOpen` or its DialogTrigger): inert, and the control that had focus has lost it, so nothing pressed then reaches it.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Dialog/README.md), also at https://brickyard.munero.co.uk/components/dialog/.
