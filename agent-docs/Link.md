# Link

Text that goes somewhere; routes through the provider's router.

Status: stable, added in 0.4.0.

## When to use
- Navigation inside text or lists: "Open order 1042".
- A sub-page's back link (`variant="back"`).
- A download (`download`).

## When not to
- It does something rather than going somewhere: use Button.
- A navigating call to action that must look like a button: use Button with href.

## Example
```tsx
import { Link } from '@munero/brickyard/Link'

<p>
  Packed in{' '}
  <Link
    href="/orders/1042"
    testId="orders.row.open"
  >
    Order 1042
  </Link>.
</p>
```

## Props: LinkProps
- `children`: `ReactNode`, required. Words that say where it goes.
- `variant`: `'inline' | 'standalone' | 'back'`, default `inline`. inline: inside text. standalone: on its own line, 44 px tall. back: a sub-page's back link with its chevron.
- `download`: `string | boolean`. Opens a download instead of navigating (a filename, or true).
- From React Aria: `aria-current`, `aria-describedby`, `aria-details`, `aria-label`, `aria-labelledby`, `autoFocus`, `href`, `hrefLang`, `id`, `isDisabled`, `onBlur`, `onFocus`, `onFocusChange`, `onHoverChange`, `onHoverEnd`, `onHoverStart`, `onKeyDown`, `onKeyUp`, `onPress`, `onPressChange`, `onPressEnd`, `onPressStart`, `onPressUp`, `ping`, `referrerPolicy`, `rel`, `routerOptions`, `target`.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: `a`

```ts
await page.getByRole('link', { name: 'Order 1042' }).click()
await expect(page).toHaveURL(/orders\/1042/)
```

## States
`data-state` on the root: `idle`, `disabled`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Link/README.md), also at https://brickyard.munero.co.uk/components/link/.
