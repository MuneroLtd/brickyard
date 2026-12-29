# BrickyardProvider

Wraps the whole app and sets its theme, light or dark, density, language, router and test mode.

Status: stable, added in 0.4.0.

## When to use
- Once, at the app root. In tests and screenshot runs, with `testMode`.
- Set `locale` when the app knows the page's language (a user setting, a route prefix): React Aria then formats and reads in that locale and right-to-left languages flip the layout.
- Pass `themes` when the app has a theme of its own: its id, label and breakpoints, as `npx @munero/brickyard theme` prints them (docs/THEMING.md → Making a theme). `<Theme>` and AppShell's `mainTheme` read the same list.

## Example
```tsx
import '@munero/brickyard/styles.css'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'

<BrickyardProvider
  colorScheme={scheme}
  navigate={router.navigate}
  testMode={
    import.meta.env.MODE === 'test'
  }
>
  <Card
    title="Your app"
    actions={
      <Button variant="primary">
        Save
      </Button>
    }
  >
    <p>
      Everything inside takes the theme,
      the language and the router from the
      provider.
    </p>
  </Card>
</BrickyardProvider>
```

Yours to write:
- `scheme`: `ColorScheme`
- `router`: `{ navigate: (path: string) => void }`

## Props: BrickyardProviderProps
- `theme`: `ThemeId`, default `'munero'`. The theme: a shipped theme, or one of `themes`.
- `themes`: `readonly ThemeEntry[]`. The app's own themes: each one's id, label and breakpoints, as `npx
- `colorScheme`: `'light' | 'dark' | 'system'`. Light, dark, or follow the user's system setting (the default).
- `density`: `'comfortable' | 'compact'`. Comfortable (the default) or compact spacing; pointer targets stay at least 44 px either way.
- `testMode`: `boolean | TestMode`. Test mode (an app sets it in test runs): no animation, transition or smooth scrolling, a fixed clock and seed, so screenshots and Playwright steps are deterministic. `true` uses the defaults. A `data-test-mode` the page put on <html> before the app loaded (a Playwright init script) also turns it on, and the provider keeps it.
- `reduceMotion`: `boolean`. An app-level "reduce motion" setting, on top of the system's prefers-reduced-motion (WCAG 2.3.3).
- `navigate`: `((path: string, routerOptions: undefined) => void)`. The app router's navigate, so every Brickyard Link and Button with `href` routes client-side. It gets an in-app path with its search and hash: a relative href (`?tab=history`, `../1042`) is first resolved against `currentHref`, as the browser would resolve it against the page.
- `currentHref`: `(() => string)`. Where the router is now (`/orders/1041?tab=items`), read when a relative href is followed. Defaults to the page address (path, search and hash); a router with a base path or its own location (a memory router) passes its own.
- `useHref`: `((href: string) => string)`. Turns a route into an href (for routers with a base path).
- `locale`: `string`. The page's language as a BCP 47 tag ("en-GB", "de", "ar"). Sets `lang` and `dir` on `<html>` and tells every component the reading direction, so arrow keys, sheets and chevrons follow it in right-to-left languages. Unset, the browser's language is used and `<html>` is left as the app wrote it.
- `children`: `ReactNode`, required. The app.

## Types
- `ThemeId = "munero" | (string & {})`
- `ThemeEntry = { id: string; label: string; breakpoints: { medium: number; expanded: number; large: number; xlarge: number } }`
- `TestMode = { now?: string; seed?: number }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: no element of its own; attributes go on <html> so portalled overlays share them

```ts
// Render the app with <BrickyardProvider testMode> in test builds, then:
await expect(page.locator('html')).toHaveAttribute('data-test-mode', '')
```

## States
`data-state` on the root: (none: sets data-theme, data-test-mode and data-reduce-motion on <html>, and lang and dir when locale is set).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Keep the `themes` array outside the component, so it is the same array on every render.

Keyboard, roles and accessibility: [the full page](../src/BrickyardProvider/README.md), also at https://brickyard.munero.co.uk/components/brickyardprovider/.
