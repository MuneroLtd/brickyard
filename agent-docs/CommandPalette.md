# CommandPalette

The app's actions in a dialog, found by typing, each with its keyboard shortcut.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- An app with many actions, for people who use it every day and know what they want.

## When not to
- The few actions of one thing: use Menu.
- Searching records or pages: use SearchField.
- The only way to an action: a person who does not know its name would never find it: use a Button on the screen as well.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { CommandPalette } from '@munero/brickyard/CommandPalette'

<CommandPalette
  trigger={<Button>Actions</Button>}
  title="Search actions"
  shortcut="actions"
  actions={[
    {
      id: 'new-invoice',
      label: 'New invoice',
      binding: 'new-invoice',
    },
    { id: 'theme', label: 'Change theme' },
  ]}
  onAction={run}
  testId="app.actions"
/>
```

Yours to write:
- `run`: `(id: string) => void`

## Props: CommandPaletteProps
- `title`: `string`, required. The heading, which also names the box: "Search actions".
- `actions`: `readonly CommandAction[]`, required. The actions, in the order they are shown.
- `onAction`: `(id: string) => void`, required. Called with the id of the action to run. The palette is closed and focus is back where it was.
- `trigger`: `ReactElement<unknown, string | JSXElementConstructor<any>>`. The button that opens it. Leave it out only when a control elsewhere on the page sets `isOpen`.
- `shortcut`: `string`. The id of the binding in the app's Keymap table that opens it.
- `isOpen`: `boolean`. Open state when controlled.
- `onOpenChange`: `((isOpen: boolean) => void)`. Called when it opens or closes.
- `placeholder`: `string`. An example inside the empty box.
- `emptyText`: `string`, default `No action found.`. What the list says when nothing matches; announced too.
- `foundLabel`: `string`, default `Actions found`. Announced before the number of actions that match.
- `closeLabel`: `string`, default `Close`. The words of the button that closes it.
- `keyNames`: `Readonly<Record<string, string>>`. Names of keys in the app's words, by their `key`: { Shift: 'Umschalt', ArrowLeft: 'Pfeil links' }.

## Types
- `CommandAction = { id: string; label: string; description?: string; words?: string[]; binding?: BindingId; disabledReason?: string }`
- `BindingId = string`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the dialog, while open
- `.scrim`: the page behind it
- `.title`: the heading
- `.input`: the text box
- `.close`: the button that closes it
- `.list`: the list of actions, with a data-state of its own: idle or empty
- `.option`: each action (data-key is its id)
- `.keys`: an action's shortcut (a Kbd)
- `.empty`: the words in a list with nothing that matches
- `.status`: the polite live region that says how many actions match

```ts
await page.getByRole('button', { name: 'Actions' }).click()
await page.getByRole('textbox', { name: 'Search actions' }).fill('theme')
await page.getByRole('option', { name: 'Change theme' }).click()
await expect(page.getByTestId('app.actions')).toHaveCount(0)
await page.keyboard.press('k') // the key of the 'actions' binding
await expect(page.getByTestId('app.actions.option')).toHaveCount(2)
```

## States
`data-state` on the root: `idle`, `empty` (on the list part: nothing matches).
- empty: on the list part: nothing matches what is typed.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- `shortcut` and each action's `binding` are ids of the table that KeymapProvider has. A key is written there once: the palette opens by it and shows it. An id the table does not have shows nothing.
- The palette shows a binding's keys and registers no handler for it: the screen that owns the action does, with `useKeyBinding`.
- Keymap leaves keys with Ctrl, Alt or Cmd to the browser, so `shortcut` is a plain key. It waits while a person types in a field.
- The palette is closed and focus is back before `onAction` runs. A dialog the action opens gives focus back to the same place.
- An action is found by any of its words, in any order: its label, its second line, its reason and its `words`.
- An action that destroys something still asks first, in a Dialog or a TypedConfirm.
- `trigger` and `onAction` need a client component around them on a server-rendered page.

Keyboard, roles and accessibility: [the full page](../src/CommandPalette/README.md), also at https://brickyard.munero.co.uk/components/commandpalette/.
