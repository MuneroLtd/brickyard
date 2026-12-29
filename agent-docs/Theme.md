# Theme

Gives part of a page its own theme, colour scheme or density. What is not set is inherited.

Status: stable, added in 0.4.0.

## When to use
- A part of a page that wears another theme (a client's or section's own look inside a neutral app frame).
- A panel that must be dark (or light) whatever the page is, e.g. a preview of the other scheme.
- A dense tool area: `density="compact"` (targets stay at least 44 px).

## When not to
- The whole app's theme: set `theme`, `colorScheme` and `density` on the provider: use BrickyardProvider.
- One component should look different everywhere in a theme (docs/THEMING.md → Component tokens): use a component token in the theme file.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Theme } from '@munero/brickyard/Theme'

<Theme
  colorScheme="dark"
  testId="account.area"
>
  <Card
    title="Autumn menu"
    actions={
      <Button variant="primary">
        Publish
      </Button>
    }
  >
    <p>
      This part of the page is dark.
      The rest keeps its own scheme.
    </p>
  </Card>
</Theme>
```

## Props: ThemeProps
- `theme`: `ThemeId | "inherit"`, default `'inherit'`. The theme for this subtree: a shipped theme, or one of the provider's `themes`.
- `colorScheme`: `ColorScheme | "inherit"`, default `'inherit'`. Light, dark, follow the system, or keep the parent's.
- `density`: `Density | "inherit"`, default `'inherit'`. Comfortable or compact spacing (targets stay at least 44 px), or keep the parent's.
- `surface`: `boolean`, default `true`. Paint the theme's ground (bg) behind the subtree, so a nested theme reads as its own area.
- `as`: `"section" | "div"`, default `div`. The element.
- `children`: `ReactNode`. The part of the page the theme covers.

## Types
- `ThemeId = "munero" | (string & {})`
- `ColorScheme = 'light' | 'dark' | 'system'`
- `Density = 'comfortable' | 'compact'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the themed element (data-by-theme, data-theme, data-density)

```ts
await expect(page.getByTestId('account.area')).toHaveAttribute('data-theme', 'dark')
await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Each of these logs a warning in development:
- Theme "…" is not listed, so its breakpoints are unknown and layout stays compact. Add { id: '…', label, breakpoints } to BrickyardProvider's themes, or correct the id. Listed: ….

## Notes
- An app's own theme: write a token file, run `npx @munero/brickyard theme`, import the CSS it writes, and list the theme in BrickyardProvider's `themes` (docs/THEMING.md → Making a theme).
- `useTheme().info` is `undefined` for an id that is neither shipped nor listed; a warning names it in development, and layout stays compact.

Keyboard, roles and accessibility: [the full page](../src/Theme/README.md), also at https://brickyard.munero.co.uk/components/theme/.
