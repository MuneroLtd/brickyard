# Tabs

Views of one thing that share a page, as buttons or as links with their own addresses.

Status: stable, added in 0.4.0.

## When to use
- Overview / Activity / Notes of one record.
- Link tabs when each view has its own URL: give every tab an `href` (a path or `?tab=<id>`) and `selectedKey` from the URL; choosing a tab navigates through the BrickyardProvider's router.
- `panelState` while the selected panel loads, is empty or failed; the panel's `content` shows it (Skeleton, EmptyState).
- A row that can outgrow a phone: `followSelected` (on by default) keeps the selected tab in view and `edgeFade` (on by default) fades each end that hides tabs; `followSelected={false}` leaves the row where it is, `edgeFade={false}` draws no fade.

## When not to
- Moving between pages of the app: use AppNav.
- Filtering one list rather than switching views: use RadioGroup (segmented).

## Example
```tsx
import { Tabs } from '@munero/brickyard/Tabs'

<Tabs
  label="Project views"
  tabs={[
    {
      id: 'overview',
      label: 'Overview',
      content: (
        <p>The sign goes up in March.</p>
      ),
    },
    {
      id: 'comments',
      label: 'Comments',
      badge: 3,
      content: (
        <p>Three comments to answer.</p>
      ),
    },
    {
      id: 'files',
      label: 'Files',
      content: (
        <p>Twelve drawings, one quote.</p>
      ),
    },
  ]}
  testId="project.tabs"
/>
```

## Props: TabsProps
- `tabs`: `readonly TabItem<K>[]`, required. The tabs, in order: a key, a label and the content of the panel.
- `selectedKey`: `K`. The key of the selected tab (controlled).
- `defaultSelectedKey`: `K`. The key of the tab selected at first (uncontrolled).
- `label`: `string`, required. What the tabs switch between: "Review views". Names the tab list for assistive tech.
- `panelState`: `'idle' | 'loading' | 'empty' | 'error'`, default `idle`. What the selected tab's panel is doing; its `content` shows it (a Skeleton, an EmptyState).
- `onSelectionChange`: `((key: K) => void)`. Called with the key of the tab chosen.
- `followSelected`: `boolean`, default `true`. Keep the selected tab in view: the row alone scrolls, instantly, never the page or focus. Centred on load and when the row's width changes (until the user scrolls the row); moved only as far as needed when the selection changes or the selected tab is pressed. `false` leaves the row where it is.
- `edgeFade`: `boolean`, default `true`. Fade each end of the row that hides tabs (`data-more-start` / `data-more-end` on the list part).

## Props: LinkTabsProps
- `tabs`: `readonly LinkTabItem<K>[]`, required. The tabs, in order, each with the address it goes to.
- `selectedKey`: `K`, required. The tab the current URL names.
- `label`: `string`, required. What the tabs switch between: "Review views". Names the tab list for assistive tech.
- `panelState`: `'idle' | 'loading' | 'empty' | 'error'`, default `idle`. What the selected tab's panel is doing; its `content` shows it (a Skeleton, an EmptyState).
- `onSelectionChange`: `((key: K) => void)`. Called with the key of the tab chosen.
- `followSelected`: `boolean`, default `true`. Keep the selected tab in view: the row alone scrolls, instantly, never the page or focus. Centred on load and when the row's width changes (until the user scrolls the row); moved only as far as needed when the selection changes or the selected tab is pressed. `false` leaves the row where it is.
- `edgeFade`: `boolean`, default `true`. Fade each end of the row that hides tabs (`data-more-start` / `data-more-end` on the list part).

## Types
- `TabItem<K> = { id: K; label: string; badge?: string | number; content: ReactNode; isDisabled?: boolean; href?: undefined }`
- `LinkTabItem<K> = { id: K; label: string; badge?: string | number; content: ReactNode; isDisabled?: boolean; href: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the tabs wrapper (`data-state` from `panelState`)
- `.list`: the tablist; `data-more-start` / `data-more-end` while that end's tab is hidden (edgeFade)
- `.tab`: each tab (data-key); an `<a>` with its href for link tabs
- `.panel`: the panel (data-key); `aria-busy` while loading

```ts
await page.getByRole('tab', { name: 'Comments 3' }).click()
await expect(page.getByRole('tabpanel')).toContainText('comments')
await expect(page.getByTestId('project.tabs')).toHaveAttribute('data-state', 'idle')
await expect(page.getByTestId('project.tabs.list')).toHaveAttribute('data-more-start', 'true')
```

## States
`data-state` on the root: `idle`, `loading`, `empty`, `error`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- link tabs (a tab with an href) need selectedKey: the router owns the selection, so pass the tab the URL names.

## Notes
- Fills its container, also in a parent that sizes its children to fit, such as a grid with `justify-items: start`.

Keyboard, roles and accessibility: [the full page](../src/Tabs/README.md), also at https://brickyard.munero.co.uk/components/tabs/.
