# SaveBar

Says what is not saved on a page, with Save and Discard, and stays on screen without covering what is being edited.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- A long page of settings or a long form that is saved as a whole: the changes and the Save button are always in reach.
- In an AppShell, pass it as `actionBar`: it takes that place. Anywhere else, put it last in the element that holds the form: it sticks to the bottom of the window.

## When not to
- A form short enough to see whole: a Save button at its end is enough: use Button.
- One text that is saved by itself: use InlineEdit.

## Example
```tsx
import { SaveBar } from '@munero/brickyard/SaveBar'

<SaveBar
  unsaved={['Shop name', 'Opening hours']}
  form="settings"
  onDiscard={() => reset()}
  testId="shop.save"
/>
```

Yours to write:
- `reset`: `() => void`

## Props: SaveBarProps
- `unsaved`: `readonly string[]`, required. What is not saved, by name, as the page names it: ["Shop name", "Opening hours"]. Empty when everything is.
- `form`: `string`. The id of the form that Save submits. Give this or `onSave`.
- `onSave`: `(() => void)`. Called when Save is pressed.
- `onDiscard`: `() => void`, required. Called once the person has said yes to discarding: put back what was last saved.
- `isPending`: `boolean`. The save is under way: Save says so, and neither button can be pressed.
- `error`: `string`. Why the last save failed. Announced; Save can be pressed again.
- `words`: `Partial<SaveBarWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `SaveBarWords = { name: string; unsaved: string; more: (count: number, written: string) => string; nothing: string; save: string; saving: string; discard: string; saved: string; discarded: string; question: string; consequence: string; keep: string; confirm: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the bar, a group
- `.unsaved`: the line that names what is not saved
- `.nothing`: the line for nothing to save
- `.status`: the status region that announces the result
- `.error`: the alert region for a save that failed; empty until one does
- `.discard`: the Discard button
- `.save`: the Save button
- `.dialog`: the dialog that asks before discarding
- `.keep`: the dialog's safe choice
- `.confirm`: the dialog's button that discards

```ts
await page.getByRole('textbox', { name: 'Shop name' }).fill('Quay')
const bar = page.getByRole('group', { name: 'Changes' })
await expect(bar).toContainText('Not saved: Shop name')
await bar.getByRole('button', { name: 'Save' }).click()
await expect(bar.getByRole('status')).toHaveText('Saved')
await expect(page.getByTestId('shop.save')).toHaveAttribute('data-state', 'success')
```

## States
`data-state` on the root: `idle`, `pending`, `error`, `success`, `empty`.
- idle: Something is not saved: the bar names it and has its buttons.
- pending: `isPending`: the save is under way, and neither button can be pressed.
- error: `error`: the save failed. The changes are still there and Save can be pressed again.
- success: The last save ended with nothing left to save.
- empty: Nothing to save.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Give it `form`, the id of the form that Save submits, so the form's own checks run. Without a form, use `onSave`.
- Set `isPending` while the save is under way, also for a save that Enter in the form began. When it ends with nothing left in `unsaved` and no `error`, the bar says that it is saved. When it cannot tell that a save was asked for and has ended, it says nothing.
- It does not stop someone leaving the page. That belongs to your router and to the browser's `beforeunload` event.

Keyboard, roles and accessibility: [the full page](../src/SaveBar/README.md), also at https://brickyard.munero.co.uk/components/savebar/.
