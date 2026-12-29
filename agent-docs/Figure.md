# Figure

A picture, video or embed in a box of fixed shape, on a chosen ground, with an optional caption.

Status: stable, added in 0.4.0.

## When to use
- An image in an article or a docs page, with its caption.
- Thumbnails, video frames and previews in an app: the box keeps its shape while the picture loads.
- A logo or asset drawn for a light or dark ground: the ground stays fixed in both schemes.
- An embed whose height the app knows (an iframe that reports its content height): ratio="auto" with mediaHeight, so the app writes no style.

## When not to
- A file in a grid with its name, facts and a download: use MediaTile.
- A small glyph beside words: use Icon.

## Example
```tsx
import { Figure } from '@munero/brickyard/Figure'

<Figure
  src="/frames/0-41.jpg"
  alt="The frame at 0:41: a low sun"
  caption="The ridge path at dusk."
  ratio="16/9"
  testId="note.frame"
/>
```

## Props: FigureProps
- `caption`: `ReactNode`. The caption, under the picture (figcaption).
- `ratio`: `'16/9' | '4/3' | '3/2' | '1/1' | '9/16' | 'auto'`, default `16/9`. The box's shape; auto follows the picture.
- `fit`: `"contain" | "cover"`, default `contain`. contain: the whole picture, letterboxed on the ground (logos, frames). cover: fills the box, cropping (photos).
- `ground`: `'surface' | 'light' | 'dark' | 'checker-light' | 'checker-dark'`, default `surface`. The ground behind the picture.
- `loading`: `"lazy" | "eager"`, default `lazy`. Load when near the viewport (images).

## Props: FigureImageProps
- `src`: `string`, required. The image URL.
- `alt`: `string`, required. What the image shows, for people who cannot see it; "" only for a purely decorative image.
- `children`: `undefined`. Not with an image: `src` is what the figure shows.
- `caption`: `ReactNode`. The caption, under the picture (figcaption).
- `ratio`: `'16/9' | '4/3' | '3/2' | '1/1' | '9/16' | 'auto'`, default `16/9`. The box's shape; auto follows the picture.
- `fit`: `"contain" | "cover"`, default `contain`. contain: the whole picture, letterboxed on the ground (logos, frames). cover: fills the box, cropping (photos).
- `ground`: `'surface' | 'light' | 'dark' | 'checker-light' | 'checker-dark'`, default `surface`. The ground behind the picture.
- `loading`: `"lazy" | "eager"`, default `lazy`. Load when near the viewport (images).

## Props: FigureMediaProps
- `children`: `ReactNode`, required. The media: fills the box.
- `mediaHeight`: `string | number`. With ratio="auto": the media's height (a number is px, a string any CSS length), for an embed whose height the app knows, such as an iframe that reports its content height. Set on the media box as --by-figure-media-height, which an app may set in its own CSS instead; without either an auto-ratio iframe is 16:9.
- `src`: `undefined`. Not with other media: pass the media as children.
- `alt`: `undefined`. Not with other media: the media carries its own accessible name.
- `caption`: `ReactNode`. The caption, under the picture (figcaption).
- `ratio`: `'16/9' | '4/3' | '3/2' | '1/1' | '9/16' | 'auto'`, default `16/9`. The box's shape; auto follows the picture.
- `fit`: `"contain" | "cover"`, default `contain`. contain: the whole picture, letterboxed on the ground (logos, frames). cover: fills the box, cropping (photos).
- `ground`: `'surface' | 'light' | 'dark' | 'checker-light' | 'checker-dark'`, default `surface`. The ground behind the picture.
- `loading`: `"lazy" | "eager"`, default `lazy`. Load when near the viewport (images).

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: figure
- `.media`: the media box (data-ratio, data-ground, data-fit)
- `.caption`: figcaption

```ts
await expect(page.getByRole('img', { name: 'The frame at 0:41' })).toBeVisible()
await expect(page.getByTestId('note.frame.media')).toHaveAttribute('data-ratio', '16/9')
await expect(page.getByTestId('review.player.media')).toHaveAttribute('data-ratio', 'auto')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Each of these throws an error in development:
- an image needs alt (say what it shows, or "" if purely decorative).

Keyboard, roles and accessibility: [the full page](../src/Figure/README.md), also at https://brickyard.munero.co.uk/components/figure/.
