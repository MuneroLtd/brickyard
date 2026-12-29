# TextField

A labelled text box (or `multiline` textarea) with its hint and its error in words.

Status: stable, added in 0.4.0.

## When to use
- Free text: a name, a title, a note (multiline), an id (mono).
- A form of several short answers: `multiline grows rows={2} maxRows={8}`, so each box is as tall as its answer.

## When not to
- A number, especially with a unit: use NumberField.
- The answer is one of a known set: use Select or RadioGroup.
- Searching: use SearchField.

## Example
```tsx
import { TextField } from '@munero/brickyard/TextField'

<TextField
  name="title"
  label="Title"
  description="What is wrong, in short."
  isRequired
  errorMessage="Enter a title."
  testId="review.note-form.title"
/>
```

## Props: TextFieldProps
- `label`: `string`, required. The visible label above the box. Required: placeholder is never the label.
- `description`: `string`. The hint, under the label and before the box: the format, range or an example. Keep it short; no links.
- `errorMessage`: `ErrorMessage`. The error in words: what to type. A function gets React Aria's validation result.
- `variant`: `'text' | 'mono'`, default `text`. text: the body face. mono: ids, codes, frequencies (no spell check: they are not words).
- `multiline`: `boolean`. A textarea for several lines (notes, descriptions).
- `rows`: `number`, default `4`. Visible rows when multiline: with `grows`, the rows it starts at.
- `grows`: `boolean`. With `multiline`: the box grows with its text, from `rows` up to `maxRows`. For short answers in a long form.
- `maxRows`: `number`. With `grows`: the most rows the box shows, never fewer than `rows`. Longer text scrolls inside it. Without it the box has no limit.
- `width`: `'full' | 'xs' | 's' | 'm' | 'l'`, default `full`. How wide the box is, by what goes in it (P15): in the Munero theme xs shows 5 digits, s 11, m 25 and l 41.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required (GOV.UK marks the optional ones).
- `placeholder`: `string`. An example inside the empty box. Never the label, never needed to understand the field.
- `inputRef`: `Ref<HTMLInputElement & HTMLTextAreaElement>`. A ref to the input, or to the textarea when it takes several lines.
- From React Aria: `aria-activedescendant`, `aria-autocomplete`, `aria-controls`, `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-haspopup`, `aria-label`, `aria-labelledby`, `autoComplete`, `autoCorrect`, `autoFocus`, `defaultValue`, `enterKeyHint`, `excludeFromTabOrder`, `form`, `id`, `inputMode`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `maxLength`, `minLength`, `name`, `onBeforeInput`, `onBlur`, `onChange`, `onCompositionEnd`, `onCompositionStart`, `onCompositionUpdate`, `onCopy`, `onCut`, `onFocus`, `onFocusChange`, `onInput`, `onKeyDown`, `onKeyUp`, `onPaste`, `onSelect`, `pattern`, `spellCheck`, `type`, `validate`, `validationBehavior`, `value`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field wrapper
- `.input`: the box
- `.description`: the hint
- `.error`: the error in words (data-error-for = the input id)

```ts
await expect(page.getByTestId('review.note-form.title.error')).toHaveText(/Enter a title/)
await page.getByRole('textbox', { name: 'Title' }).fill('Sign cut off')
await expect(page.getByTestId('settings.serial')).toHaveAttribute('data-readonly', 'true')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.
- error: the root follows the validation the field shows: isInvalid, a failed required/pattern/validate check, or a server error from the Form; in a Form, as of the latest submit attempt.
- read-only: isReadOnly: the box is focusable and keeps its value; the root carries data-readonly.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/TextField/README.md), also at https://brickyard.munero.co.uk/components/textfield/.
