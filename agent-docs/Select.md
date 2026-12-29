# Select

One choice from a list too long for a segmented RadioGroup: a button that opens a listbox of 44 px options.

Status: stable, added in 0.4.0.

## When to use
- One of more than five options, or options with long labels.

## When not to
- Five or fewer short options: use RadioGroup (segmented).
- Options that each need an explanation visible at once: use RadioGroup (list).

## Example
```tsx
import { Select } from '@munero/brickyard/Select'

<Select
  label="Workspace"
  options={[
    { id: 'north', label: 'North' },
    { id: 'south', label: 'South' },
  ]}
  defaultValue="north"
  testId="top.workspace"
/>
```

## Props: SelectProps
- `label`: `string`, required. The visible label.
- `options`: `readonly SelectOption<K>[]`, required. The choices, in order.
- `value`: `K | null`. The chosen option's id (controlled).
- `defaultValue`: `K`. The id of the option chosen at first (uncontrolled).
- `onChange`: `((id: K) => void)`. Called with the id of the option chosen.
- `description`: `string`. The hint, read with the button.
- `errorMessage`: `ErrorMessage`. The error in words: what to choose. A function gets React Aria's validation result.
- `placeholder`: `string`, default `Choose…`. Shown before a choice is made.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required.
- `isReadOnly`: `boolean`, default `false`. The choice can be read, reached and submitted, not changed: a read-only text box in place of the button.
- `width`: `"full" | "m" | "l"`, default `full`. full: as wide as its container. m, l: a fixed width for short or longer options.
- From React Aria: `allowsEmptyCollection`, `aria-describedby`, `aria-details`, `aria-label`, `aria-labelledby`, `autoComplete`, `autoFocus`, `defaultOpen`, `defaultSelectedKey`, `disabledKeys`, `excludeFromTabOrder`, `form`, `id`, `isDisabled`, `isInvalid`, `isOpen`, `isRequired`, `name`, `onBlur`, `onFocus`, `onFocusChange`, `onKeyDown`, `onKeyUp`, `onOpenChange`, `onSelectionChange`, `selectedKey`, `shouldCloseOnSelect`, `validate`, `validationBehavior`.

## Types
- `SelectOption<K> = { id: K; label: string; description?: ReactNode; isDisabled?: boolean }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field
- `.button`: the trigger (aria-expanded while open)
- `.value`: the chosen label in a read-only text box, in place of the button (isReadOnly)
- `.list`: the listbox
- `.option`: each option (data-key)
- `.description`: hint
- `.error`: error

```ts
await page.getByTestId('top.workspace.button').click()
await page.getByRole('option', { name: 'South' }).click()
```

## States
`data-state` on the root: `idle`, `error`, `disabled` (the root; the trigger's aria-expanded says open).
- open: the root and the button part both say open while the list is shown.
- error: from isInvalid, isRequired on a failed submit, or a server error.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Keyboard, roles and accessibility: [the full page](../src/Select/README.md), also at https://brickyard.munero.co.uk/components/select/.
