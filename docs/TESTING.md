# Testing

Each component puts its state in `data-state`. A Playwright test waits for that state.

## Wait for a state

The root element of a component has one `data-state`. When several could apply, the first in this list wins.

Selected and expanded are not in it. Read them from `aria-checked`, `aria-expanded`, `aria-current` or `data-selected`.

A list that has loaded its rows is `idle`, so wait until it is no longer `loading`.

| data-state | Meaning |
|---|---|
| `pending` | An action is in flight. |
| `disabled` | The control cannot be used. |
| `loading` | The content is loading. The root is also `aria-busy`. |
| `error` | The value is invalid, or the last action failed. |
| `success` | The last action succeeded. Only ChangeSet, CopyButton, FileField, Progress, RunView, SaveBar, StatusLine and StepList have it. |
| `empty` | It has loaded, with nothing to show. |
| `idle` | None of these. |

## Find an element

Use the role and the accessible name first. Press a control by its role, not by its test ID: a field's root can be wider than the control in it.

Where a role is not enough, give the component a `testId` in the form `area.component.element`. Its parts take their IDs from it.

An ID never holds a data value, an index or translated text. In a list every item has the same ID, and `data-key` says which record it is.

| data-testid | Element |
|---|---|
| `orders.card.ref` | The field |
| `orders.card.ref.description` | The hint |
| `orders.card.ref.input` | The box |
| `orders.card.ref.error` | The error in words |

```ts Finding elements in Playwright
page.getByRole(
  'button', { name: 'Approve' }
)
page.getByTestId('orders.card.ref.error')
page.locator(
  '[data-testid="note.list.row"]' +
  '[data-key="n2"]'
)
```

## Turn on test mode

Test mode turns off animation, transitions and smooth scrolling. It also fixes the time and the random seed that `useBrickyard()` gives. Your own `new Date()` and `Math.random()` stay real.

Set it on the [provider](../src/BrickyardProvider/README.md), or on the page before the app loads. The provider keeps what the page set.

```tsx Test mode in the app
<BrickyardProvider testMode={isTest}>
  <App />
</BrickyardProvider>
```

```ts Test mode from Playwright
await page.addInitScript(() => {
  document.addEventListener(
    'readystatechange',
    () => document.documentElement
      .setAttribute('data-test-mode', ''),
    { once: true }
  )
})
await page.goto('/')
```

## Check the code with ESLint

`testid-scheme` refuses a test ID that is off the scheme or built from data.

`interactive-needs-handle` refuses a Button, IconButton, Link, RadioGroup, JsonView or Tree with no accessible name and no `testId`.

Five more rules warn in `recommended` and are errors in `strict`:

- `prefer-component`: a raw `button`, `input`, `select`, `textarea`, `dialog` or `table` where Brickyard has the component.
- `no-hard-coded-style`: a colour, a spacing or a text size written in a `style` prop.
- `no-hard-coded-class`: a Tailwind class with a colour or a length written in it, or a colour of the default palette.
- `no-internal-class`: a selector on a class inside Brickyard, such as `.by-Button-root`.
- `exception-needs-reason`: a comment that turns a rule off and does not say why.

Each message names what to use instead. ESLint does not read stylesheets: the [overview](OVERVIEW.md#ai-native-testability) has a Stylelint config for them.

The example needs `eslint` 9.22.0 or later, and `typescript-eslint` to read `.tsx` files. Install both as dev dependencies.

```js eslint.config.js
// eslint.config.js
import brickyard
  from '@munero/brickyard/eslint'
import { defineConfig }
  from 'eslint/config'
import tseslint
  from 'typescript-eslint'

export default defineConfig([
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    extends: [
      brickyard.configs.recommended,
    ],
    languageOptions: {
      parser: tseslint.parser,
    },
  },
])
```

## Write unit tests in Vitest

The test kit ties each simulated user to its test. When the test ends or times out, the user stops, so it never types into the next test.

Install `vitest` 3.2.0 or later and `@testing-library/user-event` ^14.5.0 as dev dependencies. The example also uses `@testing-library/react`.

```ts The test kit's setup file
// a file in vitest's test.setupFiles
import { installTestKit }
  from '@munero/brickyard/test-kit'

installTestKit()
```

```ts A test with the test kit
import { screen }
  from '@testing-library/react'
import { setupUser }
  from '@munero/brickyard/test-kit'

const user = setupUser()
await user.click(
  screen.getByRole(
    'button', { name: 'Save' }
  )
)
```

## Check the layout

The visual audit runs on your own pages, in your own Playwright tests. Each problem it returns names the check, the nearest test ID and what is wrong.

| Check | What it finds |
|---|---|
| `clipped` | Text or a box that is cut off, or a scrolling part the keyboard cannot reach |
| `overflow` | A box wider than the window |
| `page-overflow` | A page that scrolls sideways |
| `focus-ring` | A focus ring that is missing, faint or cut off |
| `overlap` | Text drawn over other text or a control |
| `target` | A target smaller than `minTarget` |
| `field-font` | Field text under 16 px, which makes an iPhone zoom the page |
| `forced-colours` | A field with no border, when `forcedColors` is on |
| `prose-leak` | A component that Prose restyles, from `proseTwins()` |

```ts The visual audit
import { audit }
  from '@munero/brickyard/visual-audit'

await page.keyboard.press('Tab')
const problems = await page.evaluate(
  audit,
  {
    roots: ['main'],
    focus: true,
    minTarget: 44,
  }
)
expect(problems).toEqual([])
```

## Files for tools and agents

[index.json](https://brickyard.munero.co.uk/components/index.json) lists each component's props, states, test IDs, roles, keys and Playwright steps.

[llms.txt](https://brickyard.munero.co.uk/llms.txt) holds the testing rules and links to the rest.
