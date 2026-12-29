# IconButton

A square 44 px button holding only an icon; its `label` (the accessible name) is required.

Status: stable, added in 0.4.0.

## When to use
- The icon is conventional and the context names the object: close, zoom − / +, play, a row action where the row names the thing.

## When not to
- The icon is not universally understood, or it is the panel's main action: use Button.
- There is room for words beside the icon (a bigger, clearer target): use Button with icon.

## Example
```tsx
import { Icon } from '@munero/brickyard/Icon'
import { IconButton } from '@munero/brickyard/IconButton'

<IconButton
  label="Close"
  icon={<Icon name="close" />}
  onPress={close}
  testId="panel.close"
/>
```

Yours to write:
- `close`: `() => void`

## Props: IconButtonProps
- `label`: `string`, required. What the button does, read by screen readers: "Close", "Zoom in". Required.
- `icon`: `ReactNode`, required. The icon (decorative; marked aria-hidden if it is not already).
- `variant`: `'secondary' | 'quiet'`, default `secondary`. secondary: outlined. quiet: no border, for toolbars and dense rows.
- `href`: `string`. Makes it a link that looks like an icon button: it goes somewhere instead of doing something.
- `ref`: `Ref<HTMLButtonElement>`. A ref to the button element. Not set when it is a link.
- From React Aria: `aria-controls`, `aria-current`, `aria-describedby`, `aria-details`, `aria-disabled`, `aria-expanded`, `aria-haspopup`, `aria-labelledby`, `aria-pressed`, `autoFocus`, `excludeFromTabOrder`, `form`, `formAction`, `formEncType`, `formMethod`, `formNoValidate`, `formTarget`, `id`, `isDisabled`, `isPending`, `name`, `onBlur`, `onFocus`, `onFocusChange`, `onHoverChange`, `onHoverEnd`, `onHoverStart`, `onKeyDown`, `onKeyUp`, `onPress`, `onPressChange`, `onPressEnd`, `onPressStart`, `onPressUp`, `preventFocusOnPress`, `type`, `value`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `button` (`a` with href)
- `.icon`: the icon wrapper (aria-hidden)

```ts
await page.getByRole('button', { name: 'Close' }).click()
```

## States
`data-state` on the root: `idle`, `pending`, `disabled`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

Keyboard, roles and accessibility: [the full page](../src/IconButton/README.md), also at https://brickyard.munero.co.uk/components/iconbutton/.
