# Icon

One glyph from Brickyard's named set, in the colour of the text around it. Decorative unless given a label.

Status: stable, added in 0.4.0.

## When to use
- Navigation items (AppNav), a Button's icon, a file type beside its name: always next to words.
- A glyph that means something on its own and has no control: give it a label.

## When not to
- An icon-only control (its label is required): use IconButton.
- A status: words, with a dot or pattern: use Tag.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Icon } from '@munero/brickyard/Icon'

<Button
  icon={
    <Icon
      name="download"
      size="sm"
      testId="files.download-icon"
    />
  }
>
  Download
</Button>
```

## Props: IconProps
- `name`: `"type" | "home" | "dashboard" | "grid" | "filter" | "list" | "video" | "play" | "film" | "image" | "palette" | "file" | "chart" | "calendar" | "clock" | "bell" | "alert" | "info" | "circle-check" | "message" | "user" | "users" | "folder" | …`, required. Which glyph (see ICON_NAMES).
- `size`: `'xs' | 'sm' | 'md'`, default `md`. xs 16 px, sm 18 px, md 20 px (the theme's icon sizes).
- `label`: `string`. Words for an icon that means something on its own (role img). Leave out when words sit beside it.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: svg (data-name = the glyph)

```ts
await expect(page.getByTestId('nav.home-icon')).toHaveAttribute('data-name', 'home')
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Icon/README.md), also at https://brickyard.munero.co.uk/components/icon/.
