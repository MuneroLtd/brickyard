# Cluster

Buttons, tags or links side by side, going on to the next line when space runs out.

Status: stable, added in 0.4.0.

## When to use
- A row of actions under a player.
- Tags, filters or links side by side.
- A header bar: `justify="between"`.

## When not to
- Items should line up in columns: use Grid.
- One under another: use Stack.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Cluster } from '@munero/brickyard/Cluster'

<Cluster gap="2" testId="editor.actions">
  <Button>Save draft</Button>
  <Button>Preview</Button>
  <Button variant="primary">
    Publish
  </Button>
</Cluster>
```

## Props: ClusterProps
- `gap`: `'none' | 'px' | '0-5' | '1' | '1-5' | '2' | '2-5' | '3' | '4' | '4-5' | '5' | '6' | '7' | '8' | 'gutter' | 'section'`, default `2`. The gap between items (both directions), a step of the space scale.
- `justify`: `"start" | "center" | "end" | "between"`, default `start`. Main-axis distribution. between pushes the first and last items to the ends.
- `align`: `"start" | "center" | "end" | "baseline" | "stretch"`, default `center`. Cross-axis alignment.
- `as`: `"div" | "ul" | "ol" | "nav"`, default `div`. The element. Use ul/ol for a list (children are li).
- `label`: `string`. Accessible name (needed when `as` is nav).
- `noWrap`: `boolean`, default `false`. Never wrap (a toolbar that scrolls instead).
- `children`: `ReactNode`. The items in the row. They wrap when it is full.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the row

```ts
await page.getByTestId('editor.actions').getByRole('button', { name: 'Publish' }).click()
```

## States
`data-state` on the root: `idle` (data-gap, data-justify, data-align).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Cluster/README.md), also at https://brickyard.munero.co.uk/components/cluster/.
