# NumberField

A number with its unit beside it (read with the label) and its range said in words.

Status: stable, added in 0.4.0.

## When to use
- Counts, durations, percentages, frequencies.

## When not to
- An identifier that happens to be digits (a phone number, an id): use TextField.

## Example
```tsx
import { NumberField } from '@munero/brickyard/NumberField'

<NumberField
  name="keep"
  label="Keep notes for"
  unit="days"
  minValue={1}
  maxValue={365}
  defaultValue={30}
  testId="settings.keep"
/>
```

## Props: NumberFieldProps
- `label`: `string`, required. The visible label.
- `unit`: `string`. The unit, shown beside the box and read with the label: "days", "%", "MHz".
- `description`: `string`. The hint. When minValue/maxValue are set, the range in words is added after it.
- `errorMessage`: `ErrorMessage`. The error in words: what to type. A function gets React Aria's validation result.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required.
- `commitBehavior`: `"validate" | "snap"`, default `snap`. What leaving the box does to a value outside minValue to maxValue. snap: clamps it into the range (and onto the step). validate: refuses it instead: the box keeps what was typed, it is invalid, and the error says the range in words ("Enter a number from 0 to 100 %."). Outside a Form, pair validate with validationBehavior="aria" to show the refusal as the box is left; in a Form it shows on a submit attempt (never on blur), and the submit is refused.
- `inputRef`: `Ref<HTMLInputElement>`. The input element, for a caller that moves focus to it.
- From React Aria: `aria-describedby`, `aria-details`, `aria-label`, `aria-labelledby`, `autoFocus`, `decrementAriaLabel`, `defaultValue`, `form`, `formatOptions`, `id`, `incrementAriaLabel`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `isWheelDisabled`, `maxValue`, `minValue`, `name`, `onBeforeInput`, `onBlur`, `onChange`, `onCompositionEnd`, `onCompositionStart`, `onCompositionUpdate`, `onCopy`, `onCut`, `onFocus`, `onFocusChange`, `onInput`, `onKeyDown`, `onKeyUp`, `onPaste`, `onSelect`, `step`, `validate`, `validationBehavior`, `value`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field wrapper
- `.input`: the box
- `.description`: the hint
- `.error`: the error in words (data-error-for = the input id)
- `.unit`: the unit beside the box

```ts
await page.getByRole('textbox', { name: 'Keep notes for days' }).fill('90')
await page.getByRole('textbox', { name: 'Share %' }).fill('250'); await page.keyboard.press('Tab'); await expect(page.getByTestId('budget.share.error')).toHaveText('Enter a number from 0 to 100 %.')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.
- error: the root follows the validation the field shows: isInvalid, a failed required/pattern/validate check, or a server error from the Form; in a Form, as of the latest submit attempt.
- refused: commitBehavior="validate": a value outside the range stays as typed, aria-invalid, the root's data-state error, and the error part says the range in words; in a Form the submit is refused and the summary links to it.
- read-only: isReadOnly: the root carries data-readonly; the arrow keys change nothing.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/NumberField/README.md), also at https://brickyard.munero.co.uk/components/numberfield/.
