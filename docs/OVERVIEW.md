# How Brickyard is built

How Brickyard's components are built, the accessibility standard they are built to and how an agent tests them. To install
Brickyard and render a first component, see [Get started](https://brickyard.munero.co.uk/start/).

## How components are built

- **Behaviour** comes from React Aria Components: focus, keyboard and ARIA.
- **Styles** are CSS Modules that read a theme's tokens. Each theme is a set of CSS custom properties, and light and
  dark follow `data-theme` or the user's system setting. See [Theming](THEMING.md).
- **Overrides** go in the `app` cascade layer, which comes after `reset`, `tokens` and `components`.
- **Layout** follows the space a component is given, through container queries, from phone to desktop width.
- **Motion** is short, 100 to 320 ms in the shipped themes, and moves things with `transform` and `opacity`. It follows `prefers-reduced-motion`.
- **Data** comes in as props, with a state: loading, empty, error or refused. The app fetches it.
- **Imports** are one entry point per component, so an app ships the components it uses. The [inventory](INVENTORY.md)
  lists every component and which one to choose.

Brickyard works in any React 19 app, such as one built with Vite, Next.js or Inertia. It is tested in Chromium, Firefox
and WebKit (Safari's engine), in light and dark.

## Next.js and server components

Import a component in a server component as anywhere else. The modules that need a browser carry `"use client"`; the
others, and plain values such as `THEMES` and `validateLayout()`, run on the server.

The provider takes your router, which is a function of the browser, so it goes in a client file of your own. Without
`navigate`, a Brickyard link loads the whole page.

```tsx
// app/providers.tsx
'use client'
import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter()
  return <BrickyardProvider navigate={(href) => router.push(href)}>{children}</BrickyardProvider>
}

// app/layout.tsx
import type { ReactNode } from 'react'
import '@munero/brickyard/styles.css'
import { Providers } from './providers'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

// app/orders/page.tsx, a server component
import { Button } from '@munero/brickyard/Button'

export default function Page() {
  return <Button href="/orders/new">New order</Button>
}
```

A server component can pass text, numbers, plain objects, elements and Server Functions (`'use server'`). ActionReview's
`onApprove` and `onReject` and InlineEdit's `onSave` can be Server Functions. Any other function, such as an `onPress` that
opens something, is set in a client file. These components always need one:

| Component | Because of |
|---|---|
| CommandPalette | `onAction` |
| FilterBar | its children, a function of the filters set, and `onChange` |
| SaveBar | `onDiscard` |
| Table | `rowKey` and each column's `cell`; DataTable takes plain rows |
| Toast | `createToasts()`, called in the browser |
| TypedConfirm | `onConfirm` and `onCancel` |
| WidgetGrid | `registry`, whose widgets have a `render` function |

Render `Card` and its `CardSection` children in the same file. Card finds its sections by their type, and an element
that crosses from a server component to a client component does not keep it.

The root entry, `@munero/brickyard`, works the same way. A Next.js page that imports from it sends the same JavaScript
as one that imports from the components' own entries.

## Accessibility: WCAG 2.2 AAA

Components are built to WCAG 2.2 Level AAA. Where one cannot meet a criterion, its README and its page name the
criterion and say what the app must do.

| Criterion | What a component does |
|---|---|
| Contrast (1.4.6) | Text is at least 7:1 at every size. A script checks every theme. |
| Target size (2.5.5) | Controls are at least 44 by 44 px. |
| Focus appearance (2.4.13) | Keyboard focus has a visible ring. |
| Timing and interruptions (2.2.3, 2.2.4) | Nothing has a time limit, and results are announced politely. |
| Animation (2.3.3) | Under `prefers-reduced-motion`, a movement becomes an instant change. |
| Error prevention (3.3.6) | Confirm, review and undo patterns are components. |

Your app covers what depends on its content: reading level (3.1.5), pronunciation (3.1.6), section headings (2.4.10),
and sign language and audio description for video (1.2.6, 1.2.7).

Tests run axe-core, and each component's README lists its keys. The
[accessibility page](https://brickyard.munero.co.uk/accessibility/) shows what was tested in each version, the screen
reader tests and the known gaps.

## AI-native testability

How a person or an AI agent finds, drives and checks a component with Playwright.

- **Roles and names first.** Because React Aria gives every control a correct role and accessible name, tests use
  `getByRole('button', { name: 'Approve' })` and `getByLabel(...)` before anything else. A control with no stable
  accessible name is a bug (it fails AAA too). Press a control by its role, label or words, not by its root's test ID:
  a field's root can be wider than the control in it, and a click in its empty middle changes nothing and gives no
  error. The root's test ID is there to read `data-state` from.
- **Stable test IDs as the fallback contract.** Every interactive element and every region a test needs takes a
  `data-testid` with a fixed scheme: `<area>.<component>.<element>` in kebab-case, e.g. `review.note-box.save`,
  `orders.card.refund`. Components accept a `testId` prop and derive their parts' IDs from it
  (`${testId}.input`, `${testId}.error`), so one ID at the call site names the whole tree. IDs never contain data
  values, indexes or translated text; lists use `data-testid` on the item plus `data-key="<stable id>"`.
  The scheme is enforced: segments start with a letter and a root has two or more, and outside
  production an off-scheme root or part throws. React Aria renders a few test IDs of its own (`underlay`,
  `hidden-select-container`, `hidden-dateinput-container`, `loadMoreSentinel`, `cursor-overlay`); they are named
  (`REACT_ARIA_TEST_IDS`), left as React Aria renders them, and no other `data-testid` renders without a `testId`.
- **State is visible to tests.** Components expose their state as attributes, not only as styles: `data-state`
  (`idle|pending|success|error|empty|loading|disabled`), `aria-busy`, `aria-invalid`, `aria-pressed`, `aria-current`.
  After an action, a test waits for the StatusLine, Progress, StepList, SaveBar, FileField, CopyButton, ChangeSet or RunView that reports it to be `success`, never
  for a timeout. No other component is ever `success`: a Button or a Form goes from `pending` back to `idle`. A list that has
  loaded its rows is `idle` too, so wait until it is no longer loading:
  `await expect(page.getByTestId('orders.list')).not.toHaveAttribute('data-state', 'loading')`.
  Every root carries `data-state`, from one `dataStateFrom` with one precedence (pending > disabled > loading > error > success > empty > idle) fed by the props
  the component hands React Aria; what React Aria already renders (`data-selected`, `data-open`, `aria-checked`,
  `aria-expanded`) is not repeated on it.
- **Deterministic rendering for tests.** A `data-test-mode` attribute on the root (set by the app in test runs, or by
  the page before the app loads, e.g. a Playwright init script, which `BrickyardProvider` keeps) turns off animation,
  transitions and smooth scrolling, fixes the time and the random seed that `useBrickyard()` gives. The time is 2026-01-01T12:00:00Z unless `testMode` names another. An app's own `new Date()` and
  `Math.random()` stay real: take `now` and `random` from `useBrickyard()`, or fix the clock with Playwright's
  `page.clock`.

  An init script runs before the page has an `<html>` element, so it sets the attribute at the first
  `readystatechange`:

  ```ts
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => document.documentElement.setAttribute('data-test-mode', ''), { once: true })
  })
  ```

- **Machine-readable map.** The component index (`index.json`) lists, per component: its props, states, test-ID parts, the roles it renders, and example Playwright steps. `keyboard` lists the keys it answers to and what each does, written
  as Playwright's `press()` takes them, modifiers first (`Shift + Tab`); it is `[]` when the component handles no key
  beyond Tab. `apgPattern` links the WAI-ARIA Authoring Practices pattern it follows, and is absent when none fits.
  `status` is `stable`, `experimental` or `deprecated` ([what each means](CONTRIBUTING.md#stable-and-experimental)); a
  deprecated one has a `deprecation` saying why and what to use.
  `addedIn` is the release that first shipped it. `measured` is read from the rendered component: the root's role, every
  role, test-ID part, `data-state` value (each part's too, `measured.partDataStates`) and React Aria state attribute.
  Its JSON Schema is at https://brickyard.munero.co.uk/components/index.schema.json.
- **llms.txt: where an agent starts (0.7.0).** https://brickyard.munero.co.uk/llms.txt holds the version, the rules a
  test needs, the component list, and links to `components/index.json`, the catalogue, `catalogue/?test` and a page per
  topic of this section. The package ships the same file (`@munero/brickyard/llms.txt`).
- **One small file per component (0.14.1).** `@munero/brickyard/agent-docs/<Name>.md` holds what an agent needs to
  use a component: what it is for, when to use another, an example that type-checks, its props and their types, test IDs,
  states and common mistakes. Each is under 8 KB. `@munero/brickyard/agent-docs/components.md` lists every component in one
  line. An agent reads these, and leaves `index.json` to tools.
- **The same base for an app's own components.** `@munero/brickyard/testing` exports the scheme (`TEST_ID_PATTERN`,
  `TEST_ID_PART_PATTERN`, `isTestId`, `tid`, `itemIds`, and `keyedTid(base, key)` for an ID ending in a stable code key
  such as a widget type: `widget.<id>`; a key off the scheme is escaped one to one, `2fa.status` as `k02faqdstatus`;
  `testIdKey` and `fromTestIdKey` map a key and read one back), the state (`DATA_STATES`, `dataStateFrom`,
  `stateAttributes`), `REACT_ARIA_TEST_IDS` and `TEST_MODE_ATTRIBUTE`; `@munero/brickyard/component-index` (test
  runners only: Testing Library ^16.3.0 and TypeScript 5.0.0 or later, checked when it loads) measures an app's own
  component folder the same way (`measureCatalogues`, `readProps`, `staleComponents`).
- **Relative links.** `BrickyardProvider` resolves a relative `href` (`?tab=history`, `../1042`) against
  `currentHref` (default: the page address) before the app's `navigate` gets it, so Link, Button `href` and link
  tabs work with relative targets.
- **Lint (0.6.0): `@munero/brickyard/eslint`**, an ESLint plugin (flat config; ESLint 9.10.0 or later, checked when it loads)
  that holds an app to the test-ID scheme, the components and the theme.

  `testid-scheme`: a `testId` or `data-testid` written as a string is on the
  scheme with the configured number of segments (`segments`: a number, or `{ min, max }`; default two or more, as
  `TEST_ID_PATTERN`), and one built in code comes from a test-ID value (`testId` or a name ending in `TestId`,
  `frame.testId`, `tid(...)`, `keyedTid(...)`) with fixed kebab parts; a data value, an index, translated text, a part
  held in a variable or a key written into a template string is refused. `interactive-needs-handle`: a component whose
  measured root role (`index.json` → `measured.rootRoles`) is a control a user operates (WAI-ARIA 1.2's widget roles)
  needs `label`, `aria-label`, `aria-labelledby`, text or a `testId`. Among Brickyard's own components that is Button, IconButton, Link, RadioGroup, JsonView and Tree; `folders` registers an app's own component folder with its index, so one rule holds both. Checkbox, Switch, TextField,
  Select, NumberField, SearchField and Tabs measure a `generic` or `search` root (the field or wrapper around the
  control), so this rule does not reach them; the fields' `label` is a required prop.

  The example uses `defineConfig` with `extends`, which ESLint has from 9.22.0, and `typescript-eslint` to read `.tsx`
  files.

  ```ts
  // eslint.config.js
  import brickyard from '@munero/brickyard/eslint'
  import { defineConfig } from 'eslint/config'
  import tseslint from 'typescript-eslint'

  export default defineConfig([
    {
      files: ['src/**/*.{ts,tsx}'],
      ignores: ['**/*.test.{ts,tsx}'],
      extends: [brickyard.configs.recommended],
      languageOptions: { parser: tseslint.parser },
      rules: {
        'brickyard/testid-scheme': ['error', { segments: 3 }], // <area>.<component>.<element>, exactly
        'brickyard/interactive-needs-handle': ['error', { folders: [{ from: '@/ui', index: 'src/ui/index.json' }] }],
      },
    },
    {
      // Tests render odd DOM on purpose, but a selector on a class inside Brickyard breaks in any of them.
      files: ['**/*.{test,spec}.{ts,tsx}'],
      plugins: { brickyard },
      languageOptions: { parser: tseslint.parser },
      rules: { 'brickyard/no-internal-class': 'error' },
    },
  ])
  ```

  Five more rules (0.14.1) keep an app on the components and the theme. Each message names what to use instead, and none
  has an autofix: the replacement has other props, or a value that differs between themes.

  | Rule | Reports | Leaves alone |
  |---|---|---|
  | `prefer-component` | A raw `button`, `input`, `select`, `textarea`, `dialog` or `table` | `<input type="hidden">` and the types no component replaces (`color`, `image`, `time`, `month`, `week`); a `table` written inside Prose |
  | `no-hard-coded-style` | In a `style` prop: a colour, and a `px`, `rem` or other fixed length in a margin, a padding, a gap or a font size | `var(...)`, `0`, `auto`, percentages, `em`, `currentColor`, `transparent`; widths, heights and positions |
  | `no-hard-coded-class` | Tailwind classes with a colour or a fixed length written in them (`p-[13px]`, `bg-[#fff]`), and the default palette (`text-gray-500`, `bg-white`), in `className` and in `clsx`, `cn`, `cx`, `cva`, `tv`, `twMerge` and `twJoin` | `p-[var(--space-4)]`, `bg-(--surface)`, `grid-cols-[1fr_auto]` |
  | `no-internal-class` | A selector or class name that uses a class inside Brickyard (`.by-Button-root`) | An app's own `by-` classes |
  | `exception-needs-reason` | A comment that turns off a Brickyard rule, or every rule, with no reason | Comments about other rules |

  `configs.recommended` has the first two rules as errors and these five as warnings. `configs.strict` has all seven as
  errors.

  An exception gives its reason after two hyphens:

  ```tsx
  // eslint-disable-next-line brickyard/prefer-component -- the map library draws into its own button
  <button ref={mapButton} />
  ```

  A length with an exact match in the Munero theme gets that token by name: `padding: 12` gets `var(--space-3)`. Another
  theme may give the token another size.

  ESLint reads one JavaScript or TypeScript file at a time. These rules do not see a stylesheet, a value held in a
  variable or imported from another file, a class name built from parts (`p-${size}`), or an element made with
  `createElement`. For stylesheets, run [Stylelint](https://stylelint.io) with its own rules (tested with 17.16.0):

  ```js
  // stylelint.config.mjs
  const fixed = ['px', 'rem', 'pt', 'cm', 'mm']

  export default {
    rules: {
      'color-no-hex': true,
      'color-named': 'never',
      'function-disallowed-list': [
        '/^(rgb|hsl)a?$/', 'hwb', '/^(ok)?(lab|lch)$/',
      ],
      'declaration-property-unit-disallowed-list': {
        '/^(margin|padding|gap|row-gap|column-gap)/': fixed,
        'font-size': fixed,
      },
      'selector-disallowed-list': [
        '/\\.by-[A-Za-z]+-/', '/\\[class.?="?by-/',
      ],
    },
  }
  ```

  For the rest, run the visual audit below on the app's pages: it checks the page as drawn, whatever wrote it. It does
  not check that a colour or a length comes from a token.

- **Test kit (0.6.0): `@munero/brickyard/test-kit`** for Vitest and Testing Library (Vitest 3.2.0 or later and
  `@testing-library/user-event` ^14.5.0, checked when it loads). `setupUser(options?)` is `userEvent.setup()` tied to the test
  that called it: when the test ends, or the moment it times out (Vitest aborts its signal), the user stops before its
  next key or pointer step, so a timed-out test never types into the next one. `installTestKit()` in a setup file runs
  `beginTest(signal)` before each test and `endTest(signal)` after it, so each test keeps its own lifetime. A test that
  runs concurrently passes its context, `setupUser(options, context)`, since Vitest's global hooks cannot tell
  concurrent tests apart; `setupUser()` without one refuses while tests run concurrently. Await every call: one still
  running when the test ends is dropped.

  ```ts
  // a file in vitest's test.setupFiles
  import { installTestKit } from '@munero/brickyard/test-kit'
  installTestKit()

  // a test
  const user = setupUser()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  ```

- **What the Node-side subpaths run inside (0.6.1).** `@munero/brickyard` has two peer dependencies, `react` and
  `react-dom`. The lint plugin, the test kit and the component index run inside an app's own dev tools, which the app
  installs as devDependencies, at these floors:

  | Subpath | Needs, as devDependencies of the app |
  |---|---|
  | `@munero/brickyard/eslint` | `eslint` >=9.10.0 |
  | `@munero/brickyard/test-kit` | `vitest` >=3.2.0 and `@testing-library/user-event` ^14.5.0 |
  | `@munero/brickyard/component-index` | `@testing-library/react` ^16.3.0 and `typescript` >=5.0.0 |

  Each subpath checks its floors when it loads. It looks for each package beside Brickyard (where Node finds its imports) and in the
  app (`process.cwd()`, for an isolated layout such as pnpm's); the lint plugin reads the app's ESLint first, as that
  is the one running it. A version below its floor throws one error naming what it needs, what it found and where, and
  the command that fixes it:

  ```text
  @munero/brickyard/eslint needs eslint >=9.10.0 (found 9.9.0 in /app/node_modules/eslint). Install it as a
  devDependency of your app: npm install --save-dev "eslint@>=9.10.0"
  ```

  A package found in neither place never blocks a setup that works: the subpath warns once, naming the floor and the
  folders it searched, and runs. Where there is no file system to read (the test kit in Vitest's browser mode), the test
  kit checks user-event's API instead (`setup()`, and the named `userEvent` export 14.5.0 added), and every test it
  begins refuses a context with no `signal`, which Vitest 3.2.0 added.

## The visual audit for apps

`@munero/brickyard/visual-audit` (`audit`, `pageOverflow`, `proseTwins`, with their types) holds the layout checks
Brickyard runs on its own components in Chromium, Firefox and WebKit, so an app runs the same checks on its own pages in
its own Playwright tests. Each function runs inside the page from its own source (`page.evaluate` sends only the
function's text). Load the page, press Tab once so focus rings draw, then:

```ts
import { audit, pageOverflow } from '@munero/brickyard/visual-audit'

const problems = await page.evaluate(audit, { roots: ['main'], focus: true, minTarget: 44 })
expect(problems).toEqual([])
expect(await page.evaluate(pageOverflow)).toBeNull()
```

`roots` are the subtrees to check (an open overlay is portalled to `body`: audit it while it is open); `frame`
optionally names boxes the content must stay inside; `forcedColors: true` under emulated forced colours. Each problem
names its check (clipped, overflow, focus-ring, overlap, target, field-font, forced-colours), where it is (the nearest
test ID) and what is wrong.

