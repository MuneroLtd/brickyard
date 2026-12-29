# Tag

A short fact in words: a square `chip` on a record, or a round `pill` for the state of the whole app.

Status: stable, added in 0.4.0.

## When to use
- `chip`: facts on a record (service, class, status, share): "published", "express", "25% off".
- `pill`: the state of the whole app in a top bar or status row: "3 devices online", "Listening".
- `pill` with `announce` and `label`: a state whose change is news ("Connection: offline"); it becomes `role="status"`.
- `pill` with `href`: a status that leads somewhere ("2 warnings" opens the list); the pill keeps its size inside a 44 px link.

## When not to
- The user can remove it (active filters): use TagGroup.
- A sentence rather than a label: use Notice.
- It does something when pressed (a link pill only goes somewhere): use Button.

## Example
```tsx
import { Tag } from '@munero/brickyard/Tag'

<Tag
  tone="success"
  testId="article.status"
>
  published
</Tag>
```

## Props: TagProps
- `children`: `ReactNode`, required. The words: short, lower case except proper names ("published", "2 workers online"). Never blank.
- `shape`: `'chip' | 'pill'`, default `chip`. chip: square and mono, labels a record. pill: round with a dot, the state of the whole app.
- `tone`: `'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'special'`, default `neutral`. neutral, info (outlined), success (tinted), warning, danger (data-state="error"), special (a category set apart).
- `pattern`: `'solid' | 'hatched'`, default `solid`. hatched: a share of time or capacity. chip only.
- `dot`: `boolean | "hollow"`, default `true for pill`. pill only: the status dot (the part `dot`); "hollow" for idle or unknown.
- `pulse`: `boolean`, default `false`. pill only, tone neutral only: the dot pulses (live activity). Stops under reduced motion and in test mode, pauses while the page is hidden.
- `announce`: `boolean`, default `false`. pill only, with `label`: role="status", so a change of words is announced (it is news).
- `label`: `string`. The status pill's name ("Connection"), read before its words. Only with `announce`.
- `href`: `string`. pill only: the pill is a link to this place (the part `link`, at least the theme's target size), named by its words. Not with `announce`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: span (with data-tone; role="status" named by `label` when `announce`)
- `.link`: the link round a pill with `href` (an `a`, at least the target size; data-pressed, data-focus-visible, data-hovered)
- `.dot`: the pill's status dot (decorative, aria-hidden)

```ts
await expect(page.getByTestId('article.status')).toHaveText('published')
await expect(page.getByTestId('article.status')).toHaveAttribute('data-tone', 'success')
await expect(page.getByRole('status', { name: 'Connection' })).toHaveText('online')
await page.getByRole('link', { name: '2 warnings' }).click()
```

## States
`data-state` on the root: `idle`, `error`.
- error: tone `danger` sets `data-state="error"` (as Notice does), so a test waits on the state, not the colour.
- announced: nothing is announced unless `announce` (a pill only, with `label`): the pill is then `role="status"` named by the label, and a change of words is read as news (4.1.3). Opt-in, because a row of status pills announced on mount would interrupt (2.2.4).
- pressed: a link pill's `link` part carries React Aria's `data-pressed` while pressed (the pill scales to 0.97), `data-focus-visible` when focused from the keyboard and `data-hovered` under a pointer.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Each of these throws an error in development:
- give it words ("published", "2 waiting"); a tag is never colour alone (WCAG 1.4.1).
- announce is a pill's (shape="pill"): a chip labels a record and is not news.
- announce needs a label, the status region's name ("Connection").
- label names a status pill; add announce, or leave label out (a plain tag is named by its words).
- href is a pill's (shape="pill"): a chip labels a record; link the record itself instead.
- href and announce do not mix: a link is named by its words, a status region announces them; leave one out.
- pulse is the neutral dot's (live activity); a … pill stays still, so the alarm is the words, not the motion.

Keyboard, roles and accessibility: [the full page](../src/Tag/README.md), also at https://brickyard.munero.co.uk/components/tag/.
