# Checkbox

On/off choices inside a form or a filter; CheckboxGroup for several with one label and one error.

Status: stable, added in 0.4.0.

## When to use
- A form value that is on or off ("I have read the terms").
- Filters where any number can be on (CheckboxGroup).

## When not to
- A setting that acts at once: use Switch.
- Exactly one of several: use RadioGroup.

## Example
```tsx
import { Checkbox } from '@munero/brickyard/Checkbox'

<Checkbox
  isSelected={showResolved}
  onChange={setShowResolved}
  testId="notes.show-resolved"
>
  Show resolved notes
</Checkbox>
```

Yours to write:
- `showResolved`: `boolean`
- `setShowResolved`: `(isSelected: boolean) => void`

## Props: CheckboxProps
- `children`: `ReactNode`, required. The label: what being checked means ("Show resolved notes"). It alone names the checkbox.
- `description`: `ReactNode`. A line under the label that describes the checkbox (read after its name, not as part of it).
- `errorMessage`: `string`. What is wrong, in words, under the checkbox while it is invalid. Without it, the browser's or the server's own words show.
- From React Aria: `aria-controls`, `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-label`, `aria-labelledby`, `autoFocus`, `defaultSelected`, `excludeFromTabOrder`, `form`, `id`, `inputRef`, `isDisabled`, `isIndeterminate`, `isInvalid`, `isReadOnly`, `isRequired`, `isSelected`, `name`, `onBlur`, `onChange`, `onFocus`, `onFocusChange`, `onHoverChange`, `onHoverEnd`, `onHoverStart`, `onKeyDown`, `onKeyUp`, `onPress`, `onPressChange`, `onPressEnd`, `onPressStart`, `onPressUp`, `validate`, `validationBehavior`, `value`.

## Props: CheckboxGroupProps
- `label`: `string`, required. The group's label: "Show notes that are".
- `options`: `readonly CheckboxGroupOption[]`, required. The checkboxes, in order: each one's value, its label and, if it needs one, a description.
- `description`: `string`. Hint under the label. It describes the group.
- `errorMessage`: `ErrorMessage`. The error in words, shown under the group while it is invalid.
- `orientation`: `"vertical" | "horizontal"`, default `vertical`. One under another, or side by side.
- From React Aria: `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-label`, `aria-labelledby`, `defaultValue`, `form`, `id`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `name`, `onBlur`, `onChange`, `onFocus`, `onFocusChange`, `validate`, `validationBehavior`, `value`.

## Types
- `CheckboxGroupOption = { value: string; label: string; description?: ReactNode; isDisabled?: boolean }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the checkbox's field (data-state, data-selected; data-key = value in a group) or the group wrapper (CheckboxGroup)
- `.option`: each Checkbox in a group (data-key)
- `.description`: a checkbox's description, under its label; it describes the checkbox (not part of its name)
- `.error`: the error in words (a group's, or a single checkbox's with errorMessage)

```ts
await page.getByRole('checkbox', { name: 'Show resolved notes' }).check()
await expect(page.getByRole('checkbox', { name: 'Show resolved notes' })).toHaveAccessibleDescription('Kept for 30 days.')
await expect(page.getByTestId('notes.show-resolved')).toHaveAttribute('data-selected', 'true')
```

## States
`data-state` on the root: `idle` (the checkbox's root; React Aria's data-selected and data-indeterminate on the same root say checked and mixed, aria-checked says it to assistive tech), `error` (the checkbox's root, while invalid), `disabled` (the checkbox's root), `idle` / error / disabled (CheckboxGroup root, following validation).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Keyboard, roles and accessibility: [the full page](../src/Checkbox/README.md), also at https://brickyard.munero.co.uk/components/checkbox/.
