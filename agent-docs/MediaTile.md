# MediaTile

One file in a grid: its preview, name and facts, with a download.

Status: stable, added in 0.4.0.

## When to use
- An asset library, a press or brand kit, a downloads page, a file browser: like files in a Grid.

## When not to
- A picture in the flow of a page, with a caption: use Figure.
- Files where the name matters more than the look (a long list): use RowList.
- A panel of mixed content: use Card.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { MediaTile } from '@munero/brickyard/MediaTile'

<MediaTile
  title="logo-dark.png"
  meta="PNG · 2560 × 1440 · 312 KB"
  preview={{
    kind: 'image',
    src: '/files/logo-dark.png',
    alt: 'Logo for dark grounds',
    ground: 'dark',
  }}
  actions={
    <Button
      href="/files/logo-dark.png"
      size="sm"
    >
      Download
    </Button>
  }
  testId="brand.file"
/>
```

## Props: MediaTileProps
- `title`: `ReactNode`, required. The file's name: the tile's heading. Long names wrap.
- `headingLevel`: `2 | 3 | 4`, default `3`. The heading level, so the page outline stays right.
- `meta`: `ReactNode`. The facts, in mono: type, dimensions, size ("PNG · 2560 × 1440 · 312 KB").
- `preview`: `MediaTilePreview`, required. What the preview shows.
- `actions`: `ReactNode`. One or two actions (a Download Button with href).

## Types
- `MediaTilePreview = { kind: 'image'; src: string; alt: string; ground?: FigureGround } | { kind: 'font'; family: string; sample?: string } | { kind: 'file'; label: string }`
- `FigureGround = 'surface' | 'light' | 'dark' | 'checker-light' | 'checker-dark'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: article (data-kind)
- `.preview`: the Figure, specimen or file-type box
- `.title`: the file name heading
- `.meta`: the facts
- `.actions`: the actions

```ts
await page.getByTestId('brand.file').filter({ hasText: 'logo-dark.png' }).getByRole('link', { name: /Download/ }).click()
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/MediaTile/README.md), also at https://brickyard.munero.co.uk/components/mediatile/.
