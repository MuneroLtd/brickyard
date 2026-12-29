# Popover

A small panel anchored to its button, holding a few controls, such as an account menu.

Status: stable, added in 0.4.0.

## When to use
- A few controls or a short read-out tied to one trigger.
- More than one group (who is signed in, a setting, Sign out): one `PopoverSection` per group, ruled off from the next.

## When not to
- A task with fields: use Dialog.
- Choosing one value from a list: use Select.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Popover, PopoverSection } from '@munero/brickyard/Popover'

<Popover
  trigger={<Button>Account</Button>}
  title="Account"
  testId="top.account"
>
  <PopoverSection
    testId="top.account.who"
  >
    <p>Signed in as Sam</p>
  </PopoverSection>
  <PopoverSection>
    <Button variant="quiet">
      Sign out
    </Button>
  </PopoverSection>
</Popover>
```

## Props: PopoverProps
- `trigger`: `ReactElement<unknown, string | JSXElementConstructor<any>>`, required. The trigger: a Button or IconButton. It gets aria-expanded and opens the popover.
- `title`: `string`. A heading inside the popover that names it ("Account"). Give `label` instead if no heading is shown.
- `label`: `string`. The accessible name when there is no visible title.
- `placement`: `Placement`, default `bottom end`. Where it opens relative to the trigger.
- `isOpen`: `boolean`. Whether it is open (controlled).
- `defaultOpen`: `boolean`, default `false`. Whether it starts open, when uncontrolled (a page that opens on a menu, a catalogue showing it open).
- `onOpenChange`: `((isOpen: boolean) => void)`. Called with the new value when it opens or closes.
- `children`: `ReactNode | ((opts: { close: () => void; }) => ReactNode)`, required. The content, or a function given `close`. Group it with PopoverSection when it has more than one part.

## Props: PopoverSectionProps
- `children`: `ReactNode`, required. One group of the popover's content: who is signed in, a setting, an action.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the popover
- `.dialog`: the dialog inside it

```ts
await page.getByRole('button', { name: 'Account' }).click()
await expect(page.getByRole('dialog', { name: 'Account' })).toBeVisible()
await expect(page.getByTestId('top.account.who')).toHaveText('Signed in as Sam')
```

## States
`data-state` on the root: `idle` (on the dialog part, while open).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Popover/README.md), also at https://brickyard.munero.co.uk/components/popover/.
