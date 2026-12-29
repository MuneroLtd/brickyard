# Split

A side part beside the main part, stacked when the main part would have less than half the width.

Status: stable, added in 0.4.0.

## When to use
- A player with its notes beside it.
- Filters beside results.
- A page whose side holds the page's action on wide screens: `sideSticky` keeps the side, and its `sideAction`, on screen as the page scrolls.

## When not to
- Page-level secondary content beside the whole main area: use AppShell aside.
- More than two parts: use Grid.

## Example
```tsx
import { Card } from '@munero/brickyard/Card'
import { Split } from '@munero/brickyard/Split'

<Split
  side={
    <Card title="Notes">
      <p>Two notes wait for an answer.</p>
    </Card>
  }
  sideAs="aside"
  sideLabel="Notes"
  sideWidth="sm"
  testId="article.split"
>
  <Card title="Article">
    <p>
      The main part takes the rest of the
      width. The notes move under it when
      it would have less than half.
    </p>
  </Card>
</Split>
```

## Props: SplitProps
- `side`: `ReactNode`, required. The sidebar (it keeps its width while side by side).
- `sidePosition`: `"start" | "end"`, default `end`. Which end the sidebar sits at; when stacked, the start side comes first.
- `sideWidth`: `"md" | "sm" | "lg" | "xl"`, default `md`. The sidebar's width while side by side (theme sizes grid-sm … grid-xl).
- `gap`: `'none' | 'px' | '0-5' | '1' | '1-5' | '2' | '2-5' | '3' | '4' | '4-5' | '5' | '6' | '7' | '8' | 'gutter' | 'section'`, default `gutter`. The gap, a step of the space scale.
- `sideLabel`: `string`. Accessible name for the side part when it is a complementary region (`sideAs` aside).
- `sideAs`: `"section" | "div" | "aside"`, default `div`. The side part's element.
- `sideSticky`: `boolean`, default `false`. While side by side, the side sticks to the top of the window, held to its height; when it is taller, only the part below `sideAction` scrolls, on its own. Stacked, it never sticks. Inside an AppShell it tells the shell when its side is pinned, so the shell's action bar leaves while the side holds the action.
- `sideAction`: `ReactNode`. The page's action, at the top of the side, outside the part that scrolls. Left out wherever the enclosing AppShell renders its action bar (give the bar the same action), so it shows only while the side is pinned.
- `sideBodyLabel`: `string`, default `sideLabel, else Side details`. The name of the side's scrolling part, announced when it takes focus (a tab stop only while it overflows).
- `children`: `ReactNode`, required. The main content.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the pair
- `.main`: the main part
- `.side`: the sidebar
- `.side-action`: the side's action (sideAction), at the top of the side, outside the part that scrolls; left out wherever an AppShell renders its action bar
- `.side-body`: the rest of the side (with sideSticky or sideAction); scrolls on its own while pinned; a named group and tab stop only while it overflows

```ts
await expect(page.getByTestId('article.split.side')).toBeVisible()
await expect(page.getByTestId('report.split')).toHaveAttribute('data-pinned', 'true')
await expect(page.getByTestId('report.split.side-action')).toBeVisible()
```

## States
`data-state` on the root: `idle` (data-side-width; data-side-sticky with sideSticky, data-pinned while its side is pinned side by side).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Split/README.md), also at https://brickyard.munero.co.uk/components/split/.
