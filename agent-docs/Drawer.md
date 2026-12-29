# Drawer

Detail beside a list: a 560 px panel at the end edge on a window of 1000 px or more, a sheet from the bottom below that.

Status: stable, added in 0.4.0.

## When to use
- The detail of a row in a list, keeping the list in view on desktop.
- A phone "More" sheet (`placement="bottom"`).

## When not to
- A task or confirmation that must block: use Dialog.
- The detail is long, or people reach it by its own URL: use a page.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Drawer, DrawerTrigger } from '@munero/brickyard/Drawer'

<DrawerTrigger>
  <Button>Open task 4</Button>
  <Drawer
    title="Task 4"
    actions={
      <Button variant="primary">
        Resolve
      </Button>
    }
    testId="tasks.detail"
  >
    <p>The sign is cut off.</p>
  </Drawer>
</DrawerTrigger>
```

## Props: DrawerProps
- `title`: `string`, required. The heading that names it. Required: it is the drawer's accessible name.
- `isOpen`: `boolean`. Whether it is open (controlled). Leave it out inside a DrawerTrigger.
- `onOpenChange`: `((isOpen: boolean) => void)`. Called with the new value when it opens or closes.
- `placement`: `'end' | 'bottom'`, default `end`. end: beside the list from 1000 px, a sheet below. bottom: always a sheet.
- `isBusy`: `boolean`. The content is loading: the body is aria-busy and data-state="loading". Show Skeletons inside.
- `actions`: `ReactNode`. A footer of actions (the main one last).
- `closeLabel`: `string`, default `Close`. The words on the close button.
- `children`: `ReactNode`, required. The detail it shows.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the drawer dialog
- `.title`: its heading
- `.close`: the Close button
- `.body`: the scrolling body
- `.actions`: the footer of actions
- `.scrim`: the overlay

```ts
await page.getByRole('button', { name: 'Open task 4' }).click()
await expect(page.getByRole('dialog', { name: 'Task 4' })).toBeVisible()
await page.getByTestId('tasks.detail.close').click()
```

## States
`data-state` on the root: `idle` (while open, and while it animates out: closing is the scrim's inert attribute), `loading`.
- closed: while it animates out after closing (through `isOpen` or its DrawerTrigger): inert, and the control that had focus has lost it, so Enter just after Esc cannot press its action.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Drawer/README.md), also at https://brickyard.munero.co.uk/components/drawer/.
