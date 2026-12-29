# AppNav

The app's main navigation: a rail on a wide screen, a tab bar on a phone, each item an icon with its label.

Status: stable, added in 0.4.0.

## When to use
- Once per app shell, for the top-level pages.

## When not to
- Views within one page: use Tabs.
- Secondary navigation inside a page: use Link list in a Card.

## Example
```tsx
import { AppNav } from '@munero/brickyard/AppNav'
import { Icon } from '@munero/brickyard/Icon'

<AppNav
  layout="rail"
  items={[
    {
      id: 'home',
      label: 'Home',
      href: '/',
      icon: <Icon name="home" />,
    },
    {
      id: 'reports',
      label: 'Reports',
      href: '/reports',
      icon: <Icon name="chart" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      href: '/settings',
      icon: <Icon name="settings" />,
    },
  ]}
  currentId="reports"
  testId="app.nav"
/>
```

## Props: AppNavProps
- `items`: `readonly AppNavItem[]`, required. The places it links to, in order.
- `currentId`: `string`. The id of the current page's item.
- `label`: `string`, default `Main`. The landmark's name.
- `layout`: `'auto' | 'rail' | 'tabbar'`, default `auto`. auto: inside an AppShell, whatever the shell says: a rail from its medium size class (600 px of the shell's own width in the shipped themes), a tab bar below. Elsewhere a rail from 1000 px of window and a tab bar below. rail or tabbar: always that.
- `railSize`: `AppNavRailSize`, default `wide`. The rail's width. wide: icon beside label, as wide as the labels. compact: a narrow column (the theme's --size-rail-compact, about 96 px), each item an icon over a short label that wraps. No effect on the tab bar.
- `header`: `ReactNode`. Shown at the top of the rail (the app's mark). Hidden in the tab bar.
- `moreLabel`: `string`, default `More`. The More tab's words.
- `isMoreOpen`: `boolean`. Whether the More sheet is open, when the app holds that state (to close it on a route change, or open it from a shortcut). Leave it out and AppNav keeps it. Only acts when there is a More tab (more than five items).
- `onMoreOpenChange`: `((isOpen: boolean) => void)`. Called when the More sheet asks to open or close: the More tab, Esc, the scrim, Close, or a picked link.

## Types
- `AppNavItem = { id: string; label: string; href: string; icon: ReactNode; detail?: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: nav
- `.item`: each link (data-key)
- `.more`: the More tab (phone, > 5 items)
- `.more-sheet`: the More sheet (Drawer)
- `.more-item`: each link in the sheet
- `.more-item-detail`: a sheet link's detail line (its description), when the item has a detail

```ts
await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Reports' }).click()
await expect(page.getByRole('link', { name: 'Reports' })).toHaveAttribute('aria-current', 'page')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Keyboard, roles and accessibility: [the full page](../src/AppNav/README.md), also at https://brickyard.munero.co.uk/components/appnav/.
