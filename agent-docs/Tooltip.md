# Tooltip

A short extra note on a button or link, shown on keyboard focus and mouse hover.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- A short extra on a control people can already use without it: when it last ran, a keyboard shortcut.
- On a Button, an IconButton or a Link: something that takes focus.

## When not to
- Anything people need to know. A finger never opens a tooltip: use text on the page.
- How to fill in a field: use the field's `description`.
- Why a button cannot act yet: use Button with `disabledReason`.
- A link, a control, or more than a sentence: use Popover.

## Example
```tsx
import { Icon } from '@munero/brickyard/Icon'
import { IconButton } from '@munero/brickyard/IconButton'
import { Tooltip } from '@munero/brickyard/Tooltip'

<Tooltip
  trigger={
    <IconButton
      label="Export"
      icon={<Icon name="download" />}
    />
  }
  text="Runs every night at 02:00 too."
  testId="reports.export-note"
/>
```

## Props: TooltipProps
- `trigger`: `ReactElement<{ 'aria-describedby'?: string | undefined; }, string | JSXElementConstructor<any>>`, required. What the note is about: a Button, an IconButton or a Link. It keeps its own name; the note is its description.
- `text`: `string`, required. The note, one short sentence. Words only, and never the only place for something people need.
- `placement`: `Placement`, default `top`. Where it opens relative to the trigger.
- `isOpen`: `boolean`. Whether it is open (controlled).
- `defaultOpen`: `boolean`, default `false`. Whether it starts open, when uncontrolled.
- `onOpenChange`: `((isOpen: boolean) => void)`. Called with the new value when it opens or closes.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `role="tooltip"`, while open

```ts
await page.getByRole('button', { name: 'Export' }).focus()
await expect(page.getByRole('tooltip')).toHaveText('Runs every night at 02:00 too.')
await page.keyboard.press('Escape')
await expect(page.getByRole('tooltip')).toHaveCount(0)
await expect(page.getByRole('button', { name: 'Export' })).toHaveAccessibleDescription('Runs every night at 02:00 too.')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- On a touch screen the note never shows. Put the same words on the page the button leads to, in a `description`, or in the text beside the button.
- An IconButton's `label` stays its name: a tooltip adds to it and never replaces it. A button people cannot name from its icon needs words, so use a Button.
- The mouse rests on the trigger for half a second before the note opens, so a pointer passing over opens nothing.
- A button with `isDisabled` takes no focus, so its tooltip never opens.

Keyboard, roles and accessibility: [the full page](../src/Tooltip/README.md), also at https://brickyard.munero.co.uk/components/tooltip/.
