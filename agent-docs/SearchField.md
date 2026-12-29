# SearchField

A search field inside a search landmark: Enter submits, Esc clears, a 44 px clear button.

Status: stable, added in 0.4.0.

## When to use
- Searching or filtering a list by text.

## When not to
- Entering data rather than searching: use TextField.

## Example
```tsx
import { SearchField } from '@munero/brickyard/SearchField'

<SearchField
  label="Search articles"
  placeholder="Title or author"
  onSubmit={search}
  testId="top.search"
/>
```

Yours to write:
- `search`: `(value: string) => void`

## Props: SearchFieldProps
- `label`: `string`, required. The label: "Search articles". Visible on `page`, visually hidden on `toolbar`.
- `variant`: `'page' | 'toolbar'`, default `page`. page: label above, full width. toolbar: label hidden, fits a top bar.
- `description`: `string`. The hint, read with the box.
- `errorMessage`: `ErrorMessage`. The error in words: what to type. A function gets React Aria's validation result.
- `placeholder`: `string`. An example inside the empty box ("Title or author"). Never the label.
- `clearLabel`: `string`, default `Clear search`. The clear button's name.
- `inputRef`: `Ref<HTMLInputElement>`. The input element, for a caller that moves focus to it (an app-wide shortcut such as "/").
- From React Aria: `aria-activedescendant`, `aria-autocomplete`, `aria-controls`, `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-haspopup`, `aria-label`, `aria-labelledby`, `autoComplete`, `autoCorrect`, `autoFocus`, `defaultValue`, `enterKeyHint`, `excludeFromTabOrder`, `form`, `id`, `inputMode`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `maxLength`, `minLength`, `name`, `onBeforeInput`, `onBlur`, `onChange`, `onClear`, `onCompositionEnd`, `onCompositionStart`, `onCompositionUpdate`, `onCopy`, `onCut`, `onFocus`, `onFocusChange`, `onInput`, `onKeyDown`, `onKeyUp`, `onPaste`, `onSelect`, `onSubmit`, `pattern`, `spellCheck`, `type`, `validate`, `validationBehavior`, `value`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the search landmark
- `.label`: the label (visually hidden on toolbar)
- `.input`: the searchbox
- `.clear`: the clear button
- `.description`: the hint
- `.error`: the error

```ts
await page.getByRole('searchbox', { name: 'Search articles' }).fill('pricing')
await page.keyboard.press('Enter')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/SearchField/README.md), also at https://brickyard.munero.co.uk/components/searchfield/.
