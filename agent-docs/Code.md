# Code

A piece of computer code inside a sentence or a label: a command, a file name, a setting or a value as typed.

Status: stable, added in 0.5.0.

## When to use
- A command, a file name, a setting or a value someone types, inside running text or a Notice: "Run npm run dev to start the preview."

## When not to
- A key or key combination the person presses: use Kbd.
- A block of code over several lines (a pre in Prose, which scrolls sideways): use Prose.
- A status or category: use Tag.

## Example
```tsx
import { Code } from '@munero/brickyard/Code'

<p>
  Run{' '}
  <Code testId="help.start-command">
    npm run dev
  </Code>{' '}
  to start the preview.
</p>
```

## Props: CodeProps
- `children`: `ReactNode`, required. The code as it is typed or shown: "npm run dev", "config.yaml", "retry_after".

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: code

```ts
await expect(page.getByTestId('help.start-command')).toHaveText('npm run dev')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- The `code` element has the ARIA role code. A key someone presses is a Kbd.

Keyboard, roles and accessibility: [the full page](../src/Code/README.md), also at https://brickyard.munero.co.uk/components/code/.
