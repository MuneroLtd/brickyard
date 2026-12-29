# Container

A centred column with the theme's maximum width and gutters. `text` keeps running text to a readable measure.

Status: stable, added in 0.4.0.

## When to use
- The content of every page (inside AppShell main).
- Long text: `width="text"`.

## When not to
- Only vertical spacing is needed inside an already padded area: use Stack.

## Example
```tsx
import { Card } from '@munero/brickyard/Card'
import { Container } from '@munero/brickyard/Container'

<Container
  width="text"
  testId="brand.page"
>
  <Card title="In a container">
    <p>
      It keeps lines short enough to read
      and stays in the middle of a wide
      window. Its gutters keep the content
      off the edge of a narrow one.
    </p>
  </Card>
</Container>
```

## Props: ContainerProps
- `width`: `"full" | "text" | "page" | "wide"`, default `page`. text: the reading measure. page: the theme's page width. wide: wider. full: no maximum.
- `gutters`: `boolean`, default `true`. Side padding (the theme's gutter). Off when the container sits inside something already padded.
- `as`: `"main" | "section" | "article" | "div"`, default `div`. The element.
- `label`: `string`. The accessible name, for a section or article that needs one.
- `children`: `ReactNode`. What it holds at that width.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the column

```ts
await expect(page.getByTestId('brand.page')).toBeVisible()
```

## States
`data-state` on the root: `idle` (data-width, data-gutters).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Container/README.md), also at https://brickyard.munero.co.uk/components/container/.
