# JsonView

JSON data to read, folded and opened by press or by keys.

Status: experimental, added in 0.13.0. It may change in any release.

## When to use
- Data as it was sent or stored: a request, a response, a webhook, an event.
- Large data: only what is open is read and drawn.

## When not to
- A few lines to copy, or a file of code: use Code.
- Facts for people, each with a name in words: use KeyValue.
- Items to choose or open, not data: use Tree.

## Example
```tsx
import { JsonView } from '@munero/brickyard/JsonView'

<JsonView
  label="Order"
  value={{
    id: 1042,
    paid: true,
    customer: {
      name: 'Mira Okafor',
      city: 'Leeds',
    },
    items: [{ name: 'Mug' }],
  }}
  testId="order.data"
/>
```

## Props: JsonViewProps
- `label`: `string`. Its name: "Response". Give this or `labelledBy`.
- `labelledBy`: `string`. The id of a visible heading that names it.
- `value`: `unknown`, required. The data, parsed: what `JSON.parse` returns.
- `defaultOpenLevels`: `number`, default `1`. How many levels are open at first. 0: every list and object is folded.
- `words`: `Partial<JsonViewWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `JsonViewWords = { items: string; item: string; fields: string; field: string; characters: string; range: string }`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the tree
- `.entry`: a name and its value; `data-key` is its place ("3.0"), never its name
- `.toggle`: the button that opens and closes a list, an object or a long text
- `.text`: a piece of a long text that is open
- `.range`: a range of a long list, object or text: "0 to 49"

```ts
const order = page.getByRole('treegrid', { name: 'Order' })
await expect(order.getByRole('row', { name: 'id: 1042' })).toBeVisible()
await order.getByRole('row', { name: 'customer:' }).click()
await expect(order.getByRole('row', { name: 'customer:' })).toHaveAttribute('aria-expanded', 'false')
await expect(order.getByRole('row', { name: 'city: "Leeds"' })).toBeHidden()
```

## States
`data-state` on the root: `idle`.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

Each of these throws an error in development:
- name it with a label or labelledBy, one of the two.

## Notes
- `value` is parsed data: pass what `JSON.parse` returns, not its text. Parse where a mistake in the text can be shown.
- Names and values are drawn as text, never as HTML, and none goes into an id or an attribute.
- A list or an object of more than a hundred entries is folded into ranges, so any entry is a few steps away. Text over 200 characters is folded, and opens in pieces.
- A name that is empty, or has a space or a quote in it, is drawn in quotes.
- `defaultOpenLevels` opens levels at first, until about 100 rows are drawn. Ranges stay folded.
- When `value` changes from `null`, a text or an empty value to data, its first levels open. When one document replaces another, the same places stay open: give a new document a new `key`.
- It shows everything it is given. Take out secrets and personal data before you pass it.

Keyboard, roles and accessibility: [the full page](../src/JsonView/README.md), also at https://brickyard.munero.co.uk/components/jsonview/.
