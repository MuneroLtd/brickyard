# StatusLine

What the last action did, in one line that stays until the next.

Status: stable, added in 0.4.0.

## When to use
- Confirm an action next to where it happened: "Note saved.", "Copied the test ID."
- In a Card's `footer`, first, before the actions it reports on: use `variant="plain"` there, since the footer pads the row (`card` would pad it twice).

## When not to
- A failure, or a condition that persists: use Notice.
- Work that ended after the person moved on to another page: use Toast.

## Example
```tsx
import { StatusLine } from '@munero/brickyard/StatusLine'

<StatusLine
  message={saved ? 'Note saved.' : null}
  messageKey={saveCount}
  testId="review.note-box.status"
/>
```

Yours to write:
- `saved`: `boolean`
- `saveCount`: `string | number`

## Props: StatusLineProps
- `message`: `string | null`. What changed, in words: "Note saved." Never "Success". Null or empty clears it.
- `messageKey`: `string | number`. Change it to announce the same message again (e.g. a counter or timestamp of the action).
- `variant`: `'plain' | 'card'`, default `plain`. plain: a line of text. card: the line padded as a card's edge, for a card drawn without Card's `footer`. In Card's `footer` use plain: the footer already pads its row.
- `tone`: `'success' | 'neutral'`, default `success`. success shows a check in the success colour before the words.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `div role="status"`
- `.message`: the current message

```ts
await expect(page.getByTestId('review.note-box.status')).toHaveText('Note saved.')
await expect(page.getByTestId('review.note-box.status')).toHaveAttribute('data-state', 'success')
```

## States
`data-state` on the root: `empty`, `success`.
- empty: present and visually hidden (never display:none), so the live region exists before the first message.
- repeat: change `messageKey` to have the same words read again.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/StatusLine/README.md), also at https://brickyard.munero.co.uk/components/statusline/.
