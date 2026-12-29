# Avatar

A small mark beside a name: its initials or its picture. Screen readers skip it and read the name.

Status: stable, added in 0.12.0.

## When to use
- Before the name of a person, team, place or supplier, to help the eye find it in a list or a heading.
- In a RowList: pass it to Row's `start` slot, which holds it before the title and meta, centred against both, so a wrapped name and the meta line stay under the name.
- In a Card heading: put it inside `title` in your own wrapper, a flex row with an 8 px gap (`gap: var(--space-2)`), the Avatar in its own box before the name, so a long title wraps under the name and a whole-card link underlines the name only. Card has no Avatar prop.
- With `src` when the thing has a picture: the initials show until it loads and stay if it fails.
- With a `src` your app chose or checked, never an address a user typed. Every viewer's browser requests it: an address on your own site is sent with the viewer's cookies, and another host learns who viewed the page and when. The request carries no referrer.

## When not to
- A named glyph (a file type, a section of the app): use Icon.
- A picture that is content, with its own alt text: use Figure.
- A fact in words (a status, a role): use Tag.

## Example
```tsx
import { Avatar } from '@munero/brickyard/Avatar'
import { Row, RowList } from '@munero/brickyard/RowList'

<RowList label="People and suppliers">
  <Row
    id="mira"
    start={
      <Avatar
        initials="M"
        testId="people.mira-avatar"
      />
    }
    title="Mira"
    meta="Owner"
  />
  <Row
    id="harbour"
    start={
      <Avatar
        initials="HL"
        src="/pictures/harbour.png"
        testId="places.harbour-avatar"
      />
    }
    title="Harbour Lane"
    meta="Supplier"
  />
</RowList>
```

## Props: AvatarProps
- `initials`: `string`, required. The initials, as the app gives them ("TW"). At most the first two graphemes are shown.
- `src`: `string`. A picture to show instead of the initials once it has loaded; the initials stay if it fails. Every viewer's browser requests it, so pass a URL your app chose or checked.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: span (aria-hidden="true")
- `.initials`: span with at most two graphemes of `initials`
- `.image`: img with alt="", only with `src`; hidden until it has loaded and after an error

```ts
await expect(page.getByTestId('people.mira-avatar.initials')).toHaveText('M')
await expect(page.getByTestId('places.harbour-avatar')).toHaveAttribute('data-state', 'idle')
await expect(page.getByTestId('places.kiln-avatar')).toHaveAttribute('data-state', 'error')
```

## States
`data-state` on the root: `idle`, `loading`, `error`.
- idle: no `src`, or the picture has loaded and covers the initials.
- loading: `src` is set and the picture has not loaded yet: the initials show meanwhile.
- error: the picture failed, including a failure before hydration (read from the image once after mount): the initials stay, with no broken-image icon.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Avatar/README.md), also at https://brickyard.munero.co.uk/components/avatar/.
