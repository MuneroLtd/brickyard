# Kbd

A keyboard key, or a key combination, named in help text.

Status: stable, added in 0.4.0.

## When to use
- Help text and shortcut lists: "Press / to search", Ctrl + K.

## When not to
- A status or category: use Tag.

## Example
```tsx
import { Kbd } from '@munero/brickyard/Kbd'

<p>
  Press{' '}
  <Kbd
    keys="/"
    testId="help.search-key"
  />{' '}
  to search, or{' '}
  <Kbd keys={['Ctrl', 'K']} />{' '}
  for commands.
</p>
```

## Props: KbdProps
- `keys`: `string | readonly string[]`, required. One key ("/", "Esc", "M") or a combination (["Ctrl", "K"]).

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: kbd

```ts
await expect(page.getByTestId('help.search-key')).toHaveText('/')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Kbd/README.md), also at https://brickyard.munero.co.uk/components/kbd/.
