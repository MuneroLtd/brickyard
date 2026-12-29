# SecretField

A masked box for a password or a key, with a button that shows it.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Signing in (`purpose="current-password"`) or choosing a password (`new-password`).
- An API key or a token a person pastes in (`secret`).

## When not to
- A code or an id that others may read: use TextField.
- A word typed to confirm an action: use TypedConfirm.
- A key that is already saved: say "Saved" and offer Replace, and never send the value back: use Tag.

## Example
```tsx
import { SecretField } from '@munero/brickyard/SecretField'

<SecretField
  name="password"
  label="Password"
  purpose="current-password"
  isRequired
  errorMessage="Enter your password."
  testId="sign-in.password"
/>
```

## Props: SecretFieldProps
- `label`: `string`, required. The visible label above the box: "Password", "API key".
- `purpose`: `'current-password' | 'new-password' | 'secret'`, required. What the box takes. current-password: signing in. new-password: choosing one. secret: a key or a token. It sets `autocomplete`, so a password manager fills and saves the right one; it is off for a secret.
- `description`: `string`. The hint, under the label and before the box: the rules a new password must meet, or where to find the key.
- `errorMessage`: `ErrorMessage`. The error in words: what to type. A function gets React Aria's validation result. Never repeat the value in it.
- `canReveal`: `boolean`. Offer the button that shows the value. By default a password has it and a `secret` does not.
- `revealLabel`: `string`. The button's words while the value is hidden. By default "Show password", or "Show value" for a `secret`.
- `hideLabel`: `string`. The button's words while the value is shown. By default "Hide password", or "Hide value" for a `secret`.
- `width`: `"full" | "m" | "l"`, default `full`. full: as wide as its container. m, l: a fixed width, to match the fields beside it.
- `markOptional`: `boolean`. Adds "(optional)" to the label of a field that is not required.
- `inputRef`: `Ref<HTMLInputElement>`. A ref to the input.
- From React Aria: `aria-activedescendant`, `aria-autocomplete`, `aria-controls`, `aria-describedby`, `aria-details`, `aria-errormessage`, `aria-haspopup`, `aria-label`, `aria-labelledby`, `autoFocus`, `defaultValue`, `enterKeyHint`, `excludeFromTabOrder`, `form`, `id`, `inputMode`, `isDisabled`, `isInvalid`, `isReadOnly`, `isRequired`, `maxLength`, `minLength`, `name`, `onBeforeInput`, `onBlur`, `onChange`, `onCompositionEnd`, `onCompositionStart`, `onCompositionUpdate`, `onCopy`, `onCut`, `onFocus`, `onFocusChange`, `onInput`, `onKeyDown`, `onKeyUp`, `onPaste`, `onSelect`, `pattern`, `validate`, `validationBehavior`, `value`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the field wrapper (data-revealed while the value is shown)
- `.label`: the label
- `.description`: the hint
- `.input`: the box
- `.reveal`: the button that shows or hides the value
- `.error`: the error in words (data-error-for = the input id)

```ts
await page.getByLabel('Password', { exact: true }).fill('tin-lamp-harbour')
await page.getByRole('button', { name: 'Show password' }).click()
await expect(page.getByTestId('sign-in.password')).toHaveAttribute('data-revealed', 'true')
await page.getByRole('button', { name: 'Hide password' }).click()
await expect(page.getByTestId('sign-in.password.input')).toHaveAttribute('type', 'password')
```

## States
`data-state` on the root: `idle`, `error`, `disabled`.
- error: as TextField: isInvalid, a failed check, or a server error from the Form; in a Form, as of the latest submit attempt.
- shown: `data-revealed` on the root. It hides again when the form is submitted or reset.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- Masking hides a value from someone looking at the screen. It does not protect a value already sent to the browser: anyone who can open the page's tools, and every script on the page, can read it. Never send a saved secret back.
- The value is in no attribute, test ID, error or log of this component, and not in the server's HTML. Keep it out of `errorMessage` and `validate` too.
- `purpose="secret"` asks the browser not to fill or save the value (`autocomplete="off"`). A browser may still offer to save it.
- There is no copy button. Show a new key once, in a page made for it.

Keyboard, roles and accessibility: [the full page](../src/SecretField/README.md), also at https://brickyard.munero.co.uk/components/secretfield/.
