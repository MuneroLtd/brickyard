# Compare

Two pictures at one size and shape, each with its label: side by side when there is room, stacked when not.

Status: stable, added in 0.9.0.

## When to use
- A design against its result, a reference against a render, an old version against a new one: both whole frames visible at once.
- Two pictures that must be the same size and shape to compare: one ratio, fit and ground for both.
- A pair in a column or a sidebar: the layout follows the pair's own width, not the screen's.

## When not to
- One picture with its caption: use Figure.
- Many pictures of like things (a gallery), with no pairing: use Grid.

## Example
```tsx
import { Compare } from '@munero/brickyard/Compare'

<Compare
  before={{
    src: '/shots/12/sketch.png',
    alt: 'Sketch of shot 12',
  }}
  after={{
    src: '/shots/12/render.png',
    alt: 'Render of shot 12',
  }}
  beforeLabel="Sketch"
  afterLabel="Render"
  caption="Shot 12, the bay at sunrise."
  testId="review.compare"
/>
```

## Props: CompareProps
- `before`: `CompareImage`, required. The first picture (the reference, the old version).
- `after`: `CompareImage`, required. The second picture (the result, the new version).
- `beforeLabel`: `ReactNode`, default `Before`. The first picture's label, under its frame; it names that frame.
- `afterLabel`: `ReactNode`, default `After`. The second picture's label, under its frame; it names that frame.
- `caption`: `ReactNode`. The pair's caption, under both frames (a score or a note is the app's to write here).
- `ratio`: `CompareRatio`, default `16/9`. Both frames' shape.
- `fit`: `"contain" | "cover"`, default `contain`. contain: each whole picture, letterboxed on the ground. cover: fills the frame, cropping.
- `ground`: `'surface' | 'light' | 'dark' | 'checker-light' | 'checker-dark'`, default `surface`. The ground behind both pictures (checker-light or checker-dark for transparent images).
- `layout`: `'auto' | 'side' | 'stacked'`, default `auto`. auto: side by side when its own width reaches the theme's medium breakpoint, stacked below it.
- `loading`: `"lazy" | "eager"`, default `lazy`. Load when near the viewport.

## Types
- `CompareImage = { src: string; alt: string }`
- `CompareRatio = Exclude<FigureRatio, 'auto'>`
- `FigureRatio = '16/9' | '4/3' | '3/2' | '1/1' | '9/16' | 'auto'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: figure (data-layout side or stacked)
- `.before`: the first Figure; its parts before.media and before.caption (the label)
- `.after`: the second Figure; its parts after.media and after.caption (the label)
- `.caption`: the pair's figcaption, under both frames

```ts
await expect(page.getByRole('img', { name: 'Render of shot 12' })).toBeVisible()
await expect(page.getByTestId('review.compare')).toHaveAttribute('data-layout', 'side')
await expect(page.getByTestId('review.compare.after.caption')).toHaveText('Render')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Compare/README.md), also at https://brickyard.munero.co.uk/components/compare/.
