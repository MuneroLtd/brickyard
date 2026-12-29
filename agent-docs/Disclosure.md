# Disclosure

A section, a row or a short answer that folds open and shut in place. DisclosureGroup holds several.

Status: stable, added in 0.10.0.

## When to use
- Variant `section`: a part of a card or page that most people can leave closed (advanced settings), beside the parts that are always open (CardSection).
- Variant `row`: rows that open to show more, on RowList's metrics, as a DisclosureGroup of row Disclosures.
- Variant `inline`: a short answer under the line it answers ("Why these?"), a link-sized button in the text flow with no heading.
- With `summary`: what the panel holds at a glance ("MP4 · H.264 · 1920 × 1080", a Tag), shown open or closed.
- With `foldBelow`: a section that is closed while its own width is under a size class (a phone, a narrow pane) and open from it.
- With `reason`: a part that cannot open yet; it keeps its tab stop and says why.

## When not to
- A part of a card everyone needs to see: content that all users need is never folded: use CardSection.
- Rows that go somewhere or only list: a RowList Row never holds a Disclosure; rows that open are a DisclosureGroup of row Disclosures: use RowList.
- Views of the same content a person switches between, one at a time: use Tabs.
- Detail for a row that needs room or its own actions, beside the list: use Drawer.
- A few controls or a short note that should float over the page, not push it down: use Popover.

## Example
```tsx
import { Disclosure, DisclosureGroup } from '@munero/brickyard/Disclosure'

<DisclosureGroup
  defaultExpandedKeys={['video']}
>
  <Disclosure
    id="video"
    title="Video"
    summary="MP4 · H.264 · 1920 × 1080"
    testId="export.video"
  >
    <p>25 frames a second.</p>
  </Disclosure>
  <Disclosure
    title="Advanced"
    summary="2 settings"
    testId="export.advanced"
  >
    <p>Keyframe every 2 seconds.</p>
  </Disclosure>
  <Disclosure
    title="Audio"
    reason="this preset has no sound"
    testId="export.audio"
  >
    <p>Two channels, 192 kbit/s.</p>
  </Disclosure>
</DisclosureGroup>
```

## Props: DisclosureProps
- `title`: `ReactNode`, required. The name: the trigger's words and its accessible name ("Advanced", "Main website", "Why these?").
- `summary`: `ReactNode`. A short summary of what the panel holds, shown open or closed beside the name (section), as the row's meta line (row) or after the trigger (inline), and read after the name (aria-describedby). Text and Tags only, never a link or button: the whole head is the trigger's target, so a control in it could not be pressed.
- `variant`: `'section' | 'inline' | 'row'`, default `section`. section: a ruled part of a card or page, its name in the label role, the whole width one target. row: RowList's row (48 px, the name bold, the summary as its meta line). inline: a link-sized answer under the line it answers, a button in the text flow with no heading.
- `headingLevel`: `2 | 3 | 4`, default `3`. The heading level of the section and row variants, so the page outline stays right (inline has no heading).
- `reason`: `string`. Why it cannot open, in one sentence. Given, the Disclosure is disabled: the trigger keeps its tab stop (aria-disabled), refuses a press, Enter and Space, and the reason shows after "Not available:", read after the name and summary; a refused press puts the line in ink and says it politely. Its closed panel cannot be found.
- `id`: `Key`. Its key inside a DisclosureGroup (the group's expandedKeys name it).
- `defaultExpanded`: `boolean`. Open at first (uncontrolled); with `foldBelow`, the state before the first measurement (a server render). Not inside a DisclosureGroup.
- `isExpanded`: `boolean`. Open or closed (controlled). Not inside a DisclosureGroup.
- `onExpandedChange`: `((isExpanded: boolean) => void)`. Called with the new state on each press, on find in page, and at a `foldBelow` crossing.
- `foldBelow`: `'medium' | 'expanded'`. Closed while the Disclosure's own width is under this size class (medium: under 600 px on Munero; expanded: under 840 px) and open from it, measured on itself, not the window. Each crossing sets the real state until the reader presses; from then on their choice holds. Controlled, a crossing calls onExpandedChange with the class's state. Once wide, it reads as narrow again only 24 px under the class's start. Not inside a DisclosureGroup.
- `children`: `ReactNode`, required. The panel's content.

## Props: DisclosureGroupProps
- `allowsMultipleExpanded`: `boolean`, default `true`. Several members open at once (the default), or one: opening one closes the one that was open, and the trigger just pressed keeps its place on screen. One open is the app's opt-in, for short panels read one at a time.
- `expandedKeys`: `Iterable<Key>`. The ids of the open members (controlled).
- `defaultExpandedKeys`: `Iterable<Key>`. The ids of the members open at first (uncontrolled).
- `onExpandedChange`: `((keys: Set<Key>) => void)`. Called with the ids of the open members after each change.
- `children`: `ReactNode`, required. Disclosures (each with an `id` when the group names it in expandedKeys).

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the Disclosure's `div` (data-variant, data-expanded); a DisclosureGroup's own testId names its `div`
- `.trigger`: the button (aria-expanded, aria-controls), in an `h2`–`h4` for section and row
- `.summary`: the summary beside the name, outside the button (in the trigger's aria-describedby)
- `.reason`: a disabled Disclosure's reason line, "Not available: …" (in the trigger's aria-describedby; data-refused after a refused press)
- `.panel`: the panel (role group, named by the trigger)

```ts
await page.getByRole('button', { name: 'Advanced' }).click()
await expect(page.getByTestId('export.advanced.trigger')).toHaveAttribute('aria-expanded', 'true')
await expect(page.getByTestId('export.advanced')).toHaveAttribute('data-expanded', 'true')
await expect(page.getByTestId('export.audio.reason')).toHaveText('Not available: this preset has no sound')
await expect(page.getByTestId('export.audio')).toHaveAttribute('data-state', 'disabled')
```

## States
`data-state` on the root: `idle`, `disabled`.
- open: `data-expanded` on the root and `aria-expanded="true"` on `x.trigger`; never a `data-state` value. Closed, the panel is `hidden="until-found"`, so find in page opens it where the browser supports that.
- disabled: Given `reason`: `data-state="disabled"`, the trigger `aria-disabled="true"` and still in the tab order, the summary kept, `x.reason` after it starting with "Not available:". A press, Enter or Space opens nothing, sets `data-refused` on the reason (the line in ink) and says "<name>: Not available: <reason>" in a polite live region. Its closed panel is plain `hidden`, so find in page cannot open it.
- foldBelow: Closed while the Disclosure's own width is under the class (medium: 600 px on Munero; expanded: 840 px), open from it.
- in a DisclosureGroup: The group decides which members are open (`expandedKeys`, `defaultExpandedKeys` by each member's `id`). `foldBelow`, `defaultExpanded` and `isExpanded` on a member are unsupported: a development warning says so, and they are ignored.
- printed: Every panel shows, closed or not, and the chevrons go.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Each of these logs a warning in development:
- foldBelow, defaultExpanded and isExpanded have no effect inside a DisclosureGroup; the group's expandedKeys or defaultExpandedKeys decide which members are open.

## Notes
- Fills its container, in every variant. The root is an inline-size container, so the summary can go under the name below 30rem. It does so in a parent that sizes its children to fit, too. A DisclosureGroup fills its container too, since its members fill it.

Keyboard, roles and accessibility: [the full page](../src/Disclosure/README.md), also at https://brickyard.munero.co.uk/components/disclosure/.
