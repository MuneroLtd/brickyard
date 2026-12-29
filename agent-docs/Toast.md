# Toast

A message in a corner about work that ended after the person moved on. It stays until it is closed.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Work that goes on in the background and ends when the person may be on another page: an export, an import, an upload.
- Put one `ToastRegion` at the root of the app. Call `toasts.show` from wherever the end of the work is heard of; it needs no hook.

## When not to
- What a press just did ("Note saved."): say it beside the button: use StatusLine.
- A failure of something on this page, or a condition that lasts: use Notice.
- The person must answer before they go on: use Dialog.

## Example
```tsx
import { Button } from '@munero/brickyard/Button'
import { ToastRegion, createToasts } from '@munero/brickyard/Toast'

const toasts = createToasts()

const exportMarch = () =>
  toasts.show({
    id: 'export-march',
    title: 'The March export is ready.',
    tone: 'success',
  })

function App() {
  return (
    <>
      <Button onPress={exportMarch}>
        Export March
      </Button>
      <ToastRegion
        toasts={toasts}
        testId="app.messages"
      />
    </>
  )
}
```

## Props: ToastRegionProps
- `toasts`: `Toasts`, required. The messages, made once with `createToasts()` in a module of the app.
- `label`: `string`, default `Messages`. The region's name, which a screen reader lists among the page's parts.
- `closeLabel`: `string`, default `Close`. The name of a message's close button, before the message's title.
- `closeAllLabel`: `string`, default `Close all`. The words of the button that closes them all, there when there is more than one.

## Types
- `Toasts = { show: (message: ToastMessage) => string; close: (id: string) => void; closeAll: () => void; list: () => ShownToast[]; subscribe: (onChange: () => void) => () => void }`
- `ToastMessage = { id?: string; title: string; text?: string; tone?: ToastTone; action?: ToastAction }`
- `ToastAction = { label: string; href: string } | { label: string; onPress: () => void }`
- `ShownToast = { id: string; title: string; text?: string; tone: ToastTone; action?: ToastAction; turn: number }`
- `ToastTone = 'neutral' | 'success' | 'danger'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `role="region"` while there are messages
- `.toast`: one message, `role="group"` named by its title, with `data-key`; `data-state` is error for danger, else idle
- `.action`: its action, a button or a link
- `.close`: its close button
- `.close-all`: the button that closes them all, with two or more messages

```ts
await page.getByRole('button', { name: 'Export March' }).click()
await expect(page.getByRole('status')).toContainText('The March export is ready.')
await page.keyboard.press('F6')
await expect(page.getByRole('region', { name: 'Messages' })).toBeFocused()
await page.getByRole('button', { name: 'Close: The March export is ready.' }).click()
await expect(page.getByRole('region', { name: 'Messages' })).toHaveCount(0)
```

## States
`data-state` on the root: `empty`, `idle`.
- empty: no messages: the two live regions are in the page, and there is nothing to see or to reach.
- same work: a message with the `id` of one that is shown takes its place, and is announced again.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- A message: `toasts.show({ id, title, text, tone, action })`. Only `title` is required. `action` is `{ label, href }` or `{ label, onPress }`. It gives back the id for `toasts.close(id)`; `toasts.closeAll()` closes them all.
- The page that shows the work should say how it ended too. A toast is lost when the page is loaded again.
- Give each piece of work an `id`. Its next message then replaces its last one, so messages do not pile up.
- `toasts.show` does nothing on a server, where one person's message could reach another.
- An action closes its message, then runs. Offer the same action on a page too.

Keyboard, roles and accessibility: [the full page](../src/Toast/README.md), also at https://brickyard.munero.co.uk/components/toast/.
