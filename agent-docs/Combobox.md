# Combobox

One choice from a long list, found by typing: a text box that opens a list of matching options.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- One choice from a list too long to read through: a person, a product, a country.
- One choice from records that a server searches.

## When not to
- Five or fewer short options: use RadioGroup (segmented).
- A list short enough to read through: use Select.
- Free search, whose words are not a choice: use SearchField.

## Example
```tsx
import { Combobox } from '@munero/brickyard/Combobox'

<Combobox
  name="assignee"
  label="Assignee"
  options={[
    { id: 'ada', label: 'Ada Lovelace' },
    { id: 'grace', label: 'Grace Hopper' },
  ]}
  emptyText="Nobody has that name."
  testId="task.assignee"
/>
```

## Props: ComboboxProps
- `label`: `string`, required. The visible label.
- `options`: `readonly SelectOption<K>[]`, required. The choices, in order. With `filter="none"`, the ones the last search brought.
- `value`: `K | null`. The chosen option's id, or null for none (controlled).
- `defaultValue`: `K`. The id of the option chosen at first (uncontrolled).
- `valueLabel`: `string`. The words for `value` or `defaultValue` while its option is not in `options`: a choice saved before, from records a server searches.
- `onChange`: `((id: K | null) => void)`. Called with the id of the option chosen, and with null when the choice is cleared.
- `inputValue`: `string`. The words in the box (controlled).
- `defaultInputValue`: `string`. The words in the box at first, when they are not an option's: a value typed before, with `allowsCustomValue`.
- `onInputChange`: `((text: string) => void)`. Called with the words in the box each time they change, by typing or by a choice.
- `filter`: `"none" | "contains"`, default `contains`. contains: shows the options whose label holds what is typed. none: shows `options` as they come; the app or its server filters.
- `isBusy`: `boolean`, default `false`. Options are loading. Those on screen stay.
- `loadingText`: `string`, default `Loading…`. What the list says while the first options load: "Looking for people…".
- `emptyText`: `string`, default `Nothing found.`. What the list says when no option matches: "Nobody has that name."
- `error`: `ReactNode`. The options could not be loaded: a `<LoadFailure>` (from EmptyState), shown under the box in place of the list.
- `allowsCustomValue`: `boolean`, default `false`. Words that are no option are kept, and are what is submitted.
- `description`: `string`. The hint, read with the box.
- `errorMessage`: `ErrorMessage`. The error in words: what to choose. A function gets React Aria's validation result.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required.
- `openLabel`: `string`, default `Show options`. The name of the button that opens the list; the label is read after it.
- `clearLabel`: `string`, default `Clear, then the label`. The clear button's name.
- `width`: `"full" | "m" | "l"`, default `full`. full: as wide as its container. m, l: a fixed width for short or longer options.
- `inputRef`: `Ref<HTMLInputElement>`. The input element, for a caller that moves focus to it.
- From React Aria: `aria-describedby`, `aria-details`, `aria-label`, `aria-labelledby`, `autoFocus`, `form`, `id`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `name`, `onBlur`, `onFocus`, `onFocusChange`, `onKeyDown`, `onKeyUp`, `onOpenChange`, `shouldFocusWrap`, `validationBehavior`.

## Types
- `SelectOption<K> = { id: K; label: string; description?: ReactNode; isDisabled?: boolean }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field
- `.label`: the label
- `.description`: hint
- `.input`: the text box (role combobox; aria-expanded while the list is open)
- `.clear`: the button that empties the box, while there is something in it
- `.open`: the button that opens the list
- `.list`: the listbox, with a data-state of its own: idle, loading or empty
- `.option`: each option (data-key)
- `.loading`: the words in a list whose first options are loading
- `.empty`: the words in a list with nothing that matches
- `.status`: the polite live region that says loadingText and emptyText
- `.failure`: the failure (a LoadFailure), under the box
- `.error`: error

```ts
await page.getByRole('combobox', { name: 'Assignee' }).fill('gr')
await page.getByRole('option', { name: 'Grace Hopper' }).click()
await expect(page.getByTestId('task.assignee.input')).toHaveValue('Grace Hopper')
await page.getByTestId('task.assignee.clear').click()
await expect(page.getByTestId('task.assignee.input')).toHaveValue('')
```

## States
`data-state` on the root: `idle`, `loading`, `error`, `disabled`, `empty` (on the list part: nothing matches).
- loading: isBusy. On the list, options stay under a striped bar; with none yet, it says loadingText.
- error: from isInvalid, isRequired on a failed submit, a server error, or a failure in `error`.
- empty: on the list part: nothing matches what is typed.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- In a form it submits the chosen id under `name`. With `allowsCustomValue` it submits the words in the box, a chosen option's too.
- Searching a server: set `filter="none"`, search in `onInputChange`, and set `isBusy` from the first key, before any delay, or the list says that nothing was found before it has looked.
- `onInputChange` also hears the words a choice puts in the box.
- The chosen option must be in `options` once, or `valueLabel` must say its words. With neither the box is empty, and the choice is neither submitted nor enough for `isRequired`. Once the option is in `options`, its own words are used.
- A choice keeps its words when later options no longer include it.
- Fixed `options` can come from a server component. `onChange`, `onInputChange` and a retry need a client component.

Keyboard, roles and accessibility: [the full page](../src/Combobox/README.md), also at https://brickyard.munero.co.uk/components/combobox/.
