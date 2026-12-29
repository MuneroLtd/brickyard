# Switch

A setting that acts at once, with pending (no second press) and failed (reason announced) states.

Status: stable, added in 0.4.0.

## When to use
- A setting that takes effect immediately: email alerts, a morning summary.

## When not to
- A value submitted with a form: use Checkbox.

## Example
```tsx
import { Switch } from '@munero/brickyard/Switch'

<Switch
  isSelected={on}
  onChange={setOn}
  testId="settings.summary"
>
  Send me a summary each morning
</Switch>
```

Yours to write:
- `on`: `boolean`
- `setOn`: `(isSelected: boolean) => void`

## Props: SwitchProps
- `children`: `ReactNode`, required. What is on when it is on: "Send me a summary each morning".
- `description`: `ReactNode`. A line under the label.
- `isPending`: `boolean`. The change is in flight: no second press, `pendingLabel` announced, data-state="pending".
- `pendingLabel`: `string`, default `Saving…`. Said while pending.
- `errorMessage`: `string`. Why the last change failed (the caller has put the switch back). Announced.
- `errorKey`: `string | number`. Change it to announce the same error again after another failed attempt.
- `disabledReason`: `string`. Why it is disabled, shown under it.
- From React Aria: `aria-controls`, `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-label`, `aria-labelledby`, `autoFocus`, `defaultSelected`, `excludeFromTabOrder`, `form`, `id`, `inputRef`, `isDisabled`, `isReadOnly`, `isSelected`, `name`, `onBlur`, `onChange`, `onFocus`, `onFocusChange`, `onHoverChange`, `onHoverEnd`, `onHoverStart`, `onKeyDown`, `onKeyUp`, `onPress`, `onPressChange`, `onPressEnd`, `onPressStart`, `onPressUp`, `value`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the wrapper (data-state)
- `.control`: the switch
- `.reason`: the disabled reason (only while disabled)
- `.status`: the pending status region
- `.error`: the alert region

```ts
await page.getByRole('switch', { name: 'Send me a summary each morning' }).click()
await expect(page.getByRole('switch', { name: 'Send me a summary each morning' })).toBeChecked()
await expect(page.getByTestId('settings.backup.reason')).toHaveText('Connect a storage account first.')
```

## States
`data-state` on the root: `idle`, `pending`, `disabled`, `error`.
- checked: read aria-checked on the switch (getByRole("switch") toBeChecked); the control part also has React Aria's data-selected.
- pending: `isPending`: no second press; "Saving…" (pendingLabel) in a polite status region that describes the switch; full contrast kept.
- error: the caller puts the value back and passes `errorMessage`; it is announced from an alert region that is always in the page; change `errorKey` to announce the same words again.
- disabled: with `disabledReason` shown and described.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Waiting for `data-state="success"` in a test. It never has it: show a StatusLine and wait for that.

Keyboard, roles and accessibility: [the full page](../src/Switch/README.md), also at https://brickyard.munero.co.uk/components/switch/.
