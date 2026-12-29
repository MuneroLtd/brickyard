# Menu

A button that opens a list of actions or links, such as rename and delete.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Three or more actions on one thing, where showing each as a button would crowd the page.
- The less used actions of a row or a page, behind one icon button.

## When not to
- One or two actions, or the main one: keep it in sight: use Button.
- Choosing a value that is kept: use Select.
- Controls, fields or text: use Popover.
- The app's own navigation: use AppNav.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Menu } from '@munero/brickyard/Menu'

<Menu
  trigger={<Button>Note actions</Button>}
  items={[
    { id: 'rename', label: 'Rename' },
    {
      id: 'publish',
      label: 'Publish',
      disabledReason:
        'Waits for Finance to approve.',
    },
    {
      id: 'delete',
      label: 'Delete note',
      tone: 'danger',
    },
  ]}
  onAction={run}
  testId="notes.actions"
/>
```

Yours to write:
- `run`: `(id: "delete" | "publish" | "rename") => void`

## Props: MenuProps
- `trigger`: `ReactElement<unknown, string | JSXElementConstructor<any>>`, required. The button that opens it: a Button, or an IconButton. The menu takes its name from it.
- `label`: `string`. Names the menu, when the button's own name does not say what the actions are for.
- `items`: `readonly MenuItem<K>[]`. The actions and links, in order.
- `sections`: `readonly MenuSection<K>[]`. Groups of actions, each under its title, after `items`.
- `onAction`: `((id: K) => void)`. Called with the id of the action pressed. Not called for a link or for an item with a `disabledReason`.
- `placement`: `Placement`, default `bottom end`. Where it opens relative to the button.
- `isOpen`: `boolean`. Whether it is open (controlled).
- `defaultOpen`: `boolean`, default `false`. Whether it starts open, when uncontrolled.
- `onOpenChange`: `((isOpen: boolean) => void)`. Called with the new value when it opens or closes.

## Types
- `MenuItem<K> = { id: K; label: string; description?: string; icon?: ReactNode; href?: string; tone?: 'danger'; disabledReason?: string }`
- `MenuSection<K> = { id: string; title: string; items: MenuItem<K>[] }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the panel, while open
- `.menu`: `role="menu"`
- `.section`: a group with its title, one per section, with `data-key`
- `.item`: `role="menuitem"`, one per action, with `data-key`
- `.item-description`: the item's second line: its description, its reason

```ts
await page.getByRole('button', { name: 'Note actions' }).click()
await expect(page.getByRole('menuitem', { name: 'Publish' })).toHaveAccessibleDescription('Waits for Finance to approve.')
await page.getByRole('menuitem', { name: 'Rename' }).click()
await expect(page.getByRole('menu')).toHaveCount(0)
```

## States
`data-state` on the root: `idle`.
- disabled: On an item with a `disabledReason`: it shows the reason, can still be reached, and refuses the press.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- The menu is closed and focus is back on its button before `onAction` runs. A dialog the action opens gives focus back to that button when it closes.
- An action that destroys something still asks first, in a Dialog or a TypedConfirm.
- When an action removes the button itself (deleting the row it sits in), the app moves focus: to the next row, or to the list's heading.
- It opens from its button only, not on a right click, and has no submenus. Put a long list in `sections`.
- `trigger` and `onAction` need a client component around them on a server-rendered page.

Keyboard, roles and accessibility: [the full page](../src/Menu/README.md), also at https://brickyard.munero.co.uk/components/menu/.
