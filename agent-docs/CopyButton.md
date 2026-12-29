# CopyButton

Copies a text to the clipboard and says beside the button whether it worked.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Beside a value people paste somewhere else: an id, a command, a link, an address.
- Keep the text itself on the page, where it can be selected: a browser may refuse to copy.

## When not to
- A saved password or key: say that it is saved, and do not show it again: use no copy at all.
- The press does more than copy, such as creating a link first: use Button.

## Example
```tsx
import { CopyButton } from '@munero/brickyard/CopyButton'

<CopyButton
  value="npm run build"
  label="Copy command"
  showLabel
  testId="build.command.copy"
/>
```

## Props: CopyButtonProps
- `value`: `string`, required. The text a press copies. It goes to the clipboard only, never into the page.
- `label`: `string`, required. What the button does, naming what is copied: "Copy trace id". The accessible name, also when only the icon shows.
- `showLabel`: `boolean`, default `false`. Show the label beside the icon.
- `copiedText`: `string`, default `Copied`. What it says once the text is on the clipboard.
- `failedText`: `string`, default `Not copied. Select the text and copy it.`. What it says when the browser refuses: that nothing was copied, and what to do instead.
- `variant`: `'secondary' | 'quiet'`, default `quiet`. quiet: a light edge, beside a value or in a row. secondary: outlined, on its own.
- `onCopy`: `(() => void)`. Called each time the text has been copied. Not called when the browser refuses.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `span` around the button and its status
- `.button`: `button`
- `.status`: `span role="status"`, empty until a press

```ts
await page.getByRole('button', { name: 'Copy command' }).click()
await expect(page.getByTestId('build.command.copy')).toHaveAttribute('data-state', 'success')
await expect(page.getByTestId('build.command.copy.status')).toHaveText('Copied')
```

## States
`data-state` on the root: `idle`, `success` (copied), `error` (the browser refused).
- success: `copiedText` beside the button and a check in place of the icon, until focus leaves the button.
- error: `failedText` beside the button and an alert icon, until focus leaves the button.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Other programs and browser extensions can read the clipboard, and some systems keep its history or share it between devices. Do not offer to copy a text that must stay secret.
- `value` goes to the clipboard only. It is in no attribute, test ID, message or log.
- Browsers allow copying on pages served over HTTPS and on localhost. On any other page a press shows `failedText`.
- On a server-rendered page, `value` and the words can come from a server component. `onCopy` is a function, so it needs a client component around it.

Keyboard, roles and accessibility: [the full page](../src/CopyButton/README.md), also at https://brickyard.munero.co.uk/components/copybutton/.
