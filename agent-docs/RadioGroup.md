# RadioGroup

One of several options: a list with explanations, or a segmented control for a few short choices.

Status: stable, added in 0.4.0.

## When to use
- `list`: options that need a sentence each (AI provider, what to delete).
- `segmented`: up to five short options (theme, a source filter, One / All).

## When not to
- More than five options, or long labels: use Select.
- Any number of options may be on: use Checkbox.
- Switching between views of one thing: use Tabs.

## Example
```tsx
import { RadioGroup } from '@munero/brickyard/RadioGroup'

<RadioGroup
  label="Theme"
  variant="segmented"
  options={[
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ]}
  value={theme}
  onChange={setTheme}
  testId="settings.theme"
/>
```

Yours to write:
- `theme`: `'light' | 'dark' | 'system'`
- `setTheme`: `(value: 'light' | 'dark' | 'system') => void`

## Props: RadioGroupProps
- `label`: `string`, required. The group's name: "Theme", "What to delete". Always given; hide it visually with labelVisibility="hidden".
- `labelVisibility`: `"hidden" | "visible"`, default `visible`. hidden: the label is kept for assistive technology only.
- `options`: `readonly RadioOption<T>[]`, required. The choices, in order: each one's value, its label and, in a list, its explanation.
- `variant`: `'list' | 'segmented'`, default `list`. list: options with explanations. segmented: up to five short options as one control.
- `value`: `T | null`. The chosen option's value, when the app holds it. null: none is chosen.
- `defaultValue`: `T`. The option chosen at first, when the group holds its own value.
- `onChange`: `((value: T) => void)`. Called with the new value when a person chooses an option.
- `isDisabled`: `boolean`. No option can be chosen.
- `isRequired`: `boolean`. An option must be chosen: assistive technology announces it, and a form refuses a submit until one is. validationBehavior="aria" lets the submit through.
- `description`: `ReactNode`. Hint under the label: what the choice affects. It describes the group.
- `errorMessage`: `string`. The error in words (shown when isInvalid, or when validate returns nothing of its own).
- `isInvalid`: `boolean`. The choice is not accepted: shows errorMessage and sets data-state to error.
- `orientation`: `"vertical" | "horizontal"`, default `vertical`. list only: one under another, or side by side.
- `name`: `string`. The name the value is submitted under in a form.
- From React Aria: `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-label`, `aria-labelledby`, `form`, `id`, `isReadOnly`, `onBlur`, `onFocus`, `onFocusChange`, `validate`, `validationBehavior`.

## Types
- `RadioOption<T> = { value: T; label: string; description?: ReactNode; isDisabled?: boolean }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the radiogroup
- `.description`: the group's hint; it describes the radiogroup
- `.option`: each option (with `data-key` = its value): list, the option's field (its radio and its explanation); segmented, the segment
- `.error`: the error message

```ts
await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Dark' }).check()
await expect(page.locator('[data-testid="settings.theme.option"][data-key="dark"] input')).toBeChecked()
await expect(page.getByRole('radio', { name: 'Older than 30 days' })).toHaveAccessibleDescription('Keeps the last month.')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Keyboard, roles and accessibility: [the full page](../src/RadioGroup/README.md), also at https://brickyard.munero.co.uk/components/radiogroup/.
