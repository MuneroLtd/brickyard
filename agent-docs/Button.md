# Button

Runs an action. Given `href`, it goes somewhere instead and renders a link with the same look.

Status: stable, added in 0.4.0.

## When to use
- An action on this page: Save note, Delete file, Ask.
- With `href`: a call to action that navigates ("Open review") and should look like a button.
- With `href` and `download`: a file to save rather than open (a brand kit's logo PNG, an export); `download` takes a suggested file name.
- With `detail` and `iconEnd`: a disclosure trigger that shows the thing it opens, as a workspace or project switcher does (picture, name, kind, chevron; AppBar README).
- With `lineClamp={1}`: text the app does not write, such as a person's name on the button that opens their account menu.
- With `disabledReason`: an action that cannot act yet and must say why ("Waits for Finance to approve: 2 of 3 approvals so far."). It keeps its tab stop and refuses the press; the reason is a line under the row.

## When not to
- Text that goes somewhere inside a sentence or a list: use Link.
- The control holds only an icon: use IconButton.
- A setting that acts at once: use Switch.
- One choice of a few: use RadioGroup (segmented).

## Example
```tsx
import { Button } from '@munero/brickyard/Button'

<Button
  variant="primary"
  testId="review.note-box.save"
  onPress={save}
>
  Save note
</Button>
```

Yours to write:
- `save`: `() => void`

## Props: ButtonProps
- `variant`: `'primary' | 'secondary' | 'danger' | 'quiet'`, default `secondary`. primary: the one main action in a panel. secondary: everything else. danger: destroys or risks something (outlined; never the primary; the safe choice sits beside it). quiet: low emphasis, in toolbars and rows.
- `size`: `'md' | 'sm'`, default `md`. Both sizes are 44 px tall (WCAG 2.5.5); sm has less padding and smaller type.
- `children`: `ReactNode`, required. The label: a verb that says what happens ("Save note", "Delete file"). While pending, what is happening.
- `icon`: `ReactNode`. An icon before the label (decorative; the label carries the meaning). An `img` here is sized like the AppBar logo.
- `detail`: `ReactNode`. A qualifier after the label, in quieter type: what kind of thing the label names ("Project", "Channel"). Part of the accessible name ("Harbour, Project"). Hidden visually when the nearest container is under 30rem (still in the name), and the label gives way first when room is short.
- `lineClamp`: `1`. Holds the label, and the detail, to one line each and cuts what does not fit with an ellipsis. Every word stays in the accessible name; what the button opens must show the whole text. Without it the label wraps.
- `iconEnd`: `ReactNode`. An icon after the label and detail (decorative, aria-hidden): a chevron on a disclosure trigger, an arrow on a link.
- `href`: `string`. Makes it a link that looks like a button: it goes somewhere instead of doing something.
- `target`: `string`. With `href`: where the link opens, as on an anchor ("_blank" for a new tab).
- `rel`: `string`. With `href`: how the link relates to this page, as on an anchor ("nofollow").
- `download`: `string | boolean`. With `href`: save the linked file instead of opening it (the anchor's download attribute). `true` keeps the file's own name; a string suggests one ("harbour-logo.png"). Browsers honour it for same-origin URLs and blob: or data: URLs only; a cross-origin file opens as usual unless its server sends Content-Disposition: attachment.
- `fullWidth`: `boolean`. Fill the width of its container.
- `disabledReason`: `string`. Why it cannot act yet, in one sentence ("Waits for Finance to approve: 2 of 3 approvals so far."). Given, the button keeps its tab stop and refuses the press (aria-disabled), and the reason shows as a line of its own under the row that describes it. Pass no `isDisabled` beside it. `isPending` wins: the reason is not shown while pending.
- `onRefusedPress`: `(() => void)`. Called on each press `disabledReason` refuses. Given, it replaces Button's own answer ("Not yet:" on the reason and its polite announcement): the caller owns the answer to a refused press and must still say why, visibly and to assistive technology, as TypedConfirm does with its alert. Never use it to make a refusal silent.
- `ref`: `Ref<HTMLButtonElement>`. A ref to the button element. Not set when it is a link.
- From React Aria: `aria-controls`, `aria-current`, `aria-describedby`, `aria-details`, `aria-disabled`, `aria-expanded`, `aria-haspopup`, `aria-label`, `aria-labelledby`, `aria-pressed`, `autoFocus`, `excludeFromTabOrder`, `form`, `formAction`, `formEncType`, `formMethod`, `formNoValidate`, `formTarget`, `id`, `isDisabled`, `isPending`, `name`, `onBlur`, `onFocus`, `onFocusChange`, `onHoverChange`, `onHoverEnd`, `onHoverStart`, `onKeyDown`, `onKeyUp`, `onPress`, `onPressChange`, `onPressEnd`, `onPressStart`, `onPressUp`, `preventFocusOnPress`, `type`, `value`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `button` (`a` with href; `span` role link with href and disabledReason)
- `.detail`: the qualifier after the label (detail prop)
- `.icon-end`: the trailing icon (iconEnd prop), aria-hidden
- `.reason`: the line saying why it cannot act yet (disabledReason prop), after the button; `data-attention` after a refused press

```ts
await page.getByRole('button', { name: 'Save note' }).click()
await expect(page.getByTestId('review.note-box.save')).toHaveAttribute('data-state', 'idle')
await expect(page.getByRole('button', { name: 'Harbour, Project' })).toHaveAttribute('aria-expanded', 'false')
await expect(page.getByRole('button', { name: 'Publish report' })).toHaveAttribute('aria-disabled', 'true')
await expect(page.getByTestId('report.actions.publish.reason')).toHaveText('Waits for Finance to approve: 2 of 3 approvals so far.')
```

## States
`data-state` on the root: `idle`, `pending`, `disabled`.
- pending: `isPending`: keeps focus, refuses a second press, `aria-disabled="true"`, in its own colours with a turning ring (on the icon's place, or before the label), at the same width; the ring stands still under reduced motion. Change the label to say what is happening ("Saving note…"). Pending wins over `disabledReason`: the reason is not shown while pending, so an app that sets both sees the row lose the line's height while pending and get it back if the action fails.
- disabled: With `disabledReason`: `aria-disabled="true"`, keeps its tab stop, refuses a click, a tap, Enter, Space and a form submit (a `type="submit"` button renders `type="button"`), and runs none of its press handlers. The reason is part `reason`, a line of its own under the row in the buttons' order (it takes the row's justification: it starts at a start-aligned row's start and ends at an end-aligned row's end), capped at the reading measure, in muted ink at AAA, and its id joins the caller's `aria-describedby`. The button is never faded as a whole: its fill and border carry the dimming, its label stays at AAA, its focus ring paints at full strength, and hover changes nothing. A refused press points at the reason: the line gains "Not yet:" in body ink, semibold (`data-attention` on the part), and the same words go to a polite live region, until the reason is met. `onRefusedPress` replaces that answer. With `href`, it renders React Aria's `<span role="link" aria-disabled="true">` in the tab order, with no href, so it cannot be followed until the reason is met; when the reason comes or goes on a focused link, focus moves to the element that replaces it (2.4.3). Plain `isDisabled` (out of the tab order, dimmed as a whole) is for a control whose reason is already on screen; prefer `disabledReason` (P12).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

Keyboard, roles and accessibility: [the full page](../src/Button/README.md), also at https://brickyard.munero.co.uk/components/button/.
