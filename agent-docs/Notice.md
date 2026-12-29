# Notice

A message box: a screen-level banner, a note or alert inside a panel, or a muted one-liner.

Status: stable, added in 0.4.0.

## When to use
- `banner`: a condition that changes what the whole screen can show (offline, paused, planned maintenance). Bold first line: what happened and since when; then what still works and what happens next.
- `box`: a note explaining something, a refusal or a row's failure with its reason, inside a panel.
- `inline`: a muted one-liner under a control or a heading.

## When not to
- Saying what the last action did ("Saved."): use StatusLine.
- A load failed and the content cannot be shown: use EmptyState (error).
- A field's own error: use TextField errorMessage.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { Notice } from '@munero/brickyard/Notice'

<Notice
  tone="warning"
  title="Sync paused since 14:02."
  showIcon
  actions={
    <Button size="sm">Try again</Button>
  }
  testId="inbox.sync-banner"
>
  Changes are kept here and sent when it
  resumes.
</Notice>
```

## Props: NoticeProps
- `variant`: `'banner' | 'box' | 'inline'`, default `box`. banner: changes what the whole screen can show. box: inside a panel. inline: a muted one-liner.
- `tone`: `'neutral' | 'info' | 'success' | 'warning' | 'danger'`, default `neutral`. What kind of message it is. danger also sets data-state="error".
- `title`: `ReactNode`. The bold first line: what happened, and since when.
- `children`: `ReactNode`. What still works, what happens next, or the reason: words, or paragraphs and lists of them (banner and box).
- `actions`: `ReactNode`. Actions under the text (Buttons or Links), e.g. "Try again".
- `announce`: `boolean`, default `false`. Announce its arrival (it is news): danger becomes role="alert", other tones role="status".
- `showIcon`: `boolean`, default `false`. Show the tone's icon before the title (decorative; adds a second, non-colour cue).

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `div` (`p` for inline)
- `.title`: the bold first line
- `.body`: the words under it: a block (`div`) in banner and box, so it may hold paragraphs and lists; a `span` inside the inline paragraph

```ts
await expect(page.getByRole('alert')).toContainText('offline')
await expect(page.getByTestId('inbox.sync-banner.title')).toHaveText(/since/)
await expect(page.getByTestId('inbox.sync-banner.body').locator('p')).toHaveCount(2)
```

## States
`data-state` on the root: `idle`, `error`.
- announced: nothing is announced unless `announce` (it arrived as news): danger becomes role="alert", other tones role="status". Opt-in so a list of row failures does not interrupt on mount (2.2.4). For "what just happened", prefer StatusLine.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Notice/README.md), also at https://brickyard.munero.co.uk/components/notice/.
