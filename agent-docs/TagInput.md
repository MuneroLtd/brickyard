# TagInput

Several short values of a person's own, each checked as it is added: addresses, labels, codes.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Several short values that a person types or pastes: recipients, labels, order codes.

## When not to
- Several choices from a fixed list: use CheckboxGroup.
- Values that can only be removed, such as active filters: use TagGroup.
- Free text, even with commas in it: use TextField (multiline).

## Example
```tsx
import { TagInput } from '@munero/brickyard/TagInput'

<TagInput
  name="to"
  label="Recipients"
  description="Press Enter after each one."
  defaultValue={['ada@example.com']}
  maxTags={5}
  testId="order.to"
/>
```

## Props: TagInputProps
- `label`: `string`, required. The visible label.
- `value`: `readonly string[]`. The tags, in order (controlled).
- `defaultValue`: `readonly string[]`. The tags at first (uncontrolled).
- `onChange`: `((tags: string[]) => void)`. Called with all the tags when one is added or removed.
- `validate`: `((text: string) => string | null)`. Checks a value as it is added: the reason to refuse it, in words, or null to take it.
- `maxTags`: `number`. The most tags there can be.
- `maxTagLength`: `number`. The most characters a tag can have.
- `separators`: `readonly string[]`, default `[',']`. What ends a tag as it is typed or pasted, besides Enter and a new line.
- `description`: `string`. The hint, read with the box: say how to add.
- `errorMessage`: `ErrorMessage`. The error in words when the whole field is wrong: "Add at least one address." A function gets React Aria's validation result.
- `messages`: `TagInputMessages`. The reasons a value is refused, in the app's words.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required.
- `removeLabel`: `string`, default `Remove`. The remove button's word; the tag's own words follow it.
- `addedLabel`: `string`, default `Added`. Announced before the values that were added.
- `removedLabel`: `string`, default `Removed`. Announced before the value that was removed.
- `placeholder`: `string`. An example inside the empty box. Never the label.
- `inputRef`: `Ref<HTMLInputElement>`. The input element, for a caller that moves focus to it.
- From React Aria: `aria-activedescendant`, `aria-autocomplete`, `aria-controls`, `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-haspopup`, `aria-label`, `aria-labelledby`, `autoComplete`, `autoCorrect`, `autoFocus`, `enterKeyHint`, `excludeFromTabOrder`, `form`, `id`, `inputMode`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `name`, `onBeforeInput`, `onBlur`, `onCompositionEnd`, `onCompositionStart`, `onCompositionUpdate`, `onCopy`, `onCut`, `onFocus`, `onFocusChange`, `onInput`, `onKeyUp`, `onSelect`, `spellCheck`, `validationBehavior`.

## Types
- `TagInputMessages = { duplicate?: string; tooMany?: string; tooLong?: string; notAdded?: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field
- `.label`: the label
- `.description`: hint
- `.tag`: each tag (data-key is its position, from 0)
- `.remove`: each tag's remove button (data-key is its position)
- `.input`: the text box
- `.error`: the reason a value was refused, or the field's error
- `.status`: the polite live region that says what was added, removed or refused

```ts
const box = page.getByRole('textbox', { name: 'Recipients' })
await box.fill('grace@example.com')
await box.press('Enter')
await expect(page.getByTestId('order.to.tag')).toHaveCount(2)
await page.getByRole('button', { name: 'Remove ada@example.com' }).click()
await expect(page.getByTestId('order.to.tag')).toHaveText('grace@example.com')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.
- error: a value was refused, or isInvalid, isRequired on a failed submit, words not yet added on a submit, or a server error.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- In a form each tag is submitted under `name`: read them with `formData.getAll(name)`.
- `maxTags` and `maxTagLength` are plain numbers, so a server component can set them. `validate` and `onChange` need a client component.
- `validate` gets the value without the spaces round it and returns the reason in words, or null. Do not repeat the value in the reason.
- Refuse a value through `validate`, not by leaving it out of a controlled `value`: that change is still announced as added.
- The same value twice is refused. Capitals count: Gift and gift are two values.
- Pasting text with a comma or a new line in it adds each part. Parts that are refused stay in the box.

Keyboard, roles and accessibility: [the full page](../src/TagInput/README.md), also at https://brickyard.munero.co.uk/components/taginput/.
