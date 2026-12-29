# Get started

From install to a first component and a first passing test.

## Install

```sh
npm install @munero/brickyard
```

The peer dependencies are `react ^19.0.0` and `react-dom ^19.0.0`. React Aria Components comes with the package, which needs Node `^20.19.0 || >=22.12.0`. The package page is [@munero/brickyard on npm](https://www.npmjs.com/package/@munero/brickyard).

## Use it

```tsx
import '@munero/brickyard/styles.css'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'

export function App({ save }: { save: () => void }) {
  return (
    <BrickyardProvider theme="munero" colorScheme="system">
      <Button variant="primary" testId="review.save" onPress={save}>
        Save
      </Button>
    </BrickyardProvider>
  )
}
```

Import the stylesheet once. It holds every shipped theme, the fonts and a small reset. Import each component from its own entry point, so only what you use ships. [BrickyardProvider](../src/BrickyardProvider/README.md) goes round the whole app once and sets its theme, language and router.

## Write a test

Give the app something to wait for: here a [StatusLine](../src/StatusLine/README.md) says when the save has worked. Opening the page with `?test` turns on test mode, so nothing animates and the clock stands still.

```tsx The component
import { useState } from 'react'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'
import { StatusLine } from '@munero/brickyard/StatusLine'

export function App() {
  const [saved, setSaved] = useState(false)
  const testMode = new URLSearchParams(location.search).has('test')
  return (
    <BrickyardProvider testMode={testMode}>
      <Button testId="review.save" onPress={() => setSaved(true)}>
        Save
      </Button>
      <StatusLine message={saved ? 'Saved.' : null} testId="review.status" />
    </BrickyardProvider>
  )
}
```

The Playwright test finds the button by its role and name, then waits for the line's `data-state`.

```ts The Playwright test
await page.goto('/?test')
await page.getByRole('button', { name: 'Save' }).click()
await expect(page.getByTestId('review.status'))
  .toHaveAttribute('data-state', 'success')
```

[Testing](TESTING.md) covers test IDs, test mode, the lint plugin and the test kit.

## Point an agent at it

[The llms.txt file](https://brickyard.munero.co.uk/llms.txt) lists what an agent needs: the testing rules, the test kit, the lint rules and where each component is described.

For the version you installed, put these lines in the file your agent reads at the start, such as `CLAUDE.md` or `AGENTS.md`:

```md
Build the interface with @munero/brickyard.
- Choose a component: node_modules/@munero/brickyard/agent-docs/components.md
- Before you use one, read node_modules/@munero/brickyard/agent-docs/<Name>.md
- Do not load index.json whole. It is for tools.
```

## Next

- [Every component](https://brickyard.munero.co.uk/components/), with its usage, test IDs and Playwright steps.
- [Which component to choose](INVENTORY.md), where two look alike.
- [Testing](TESTING.md): wait for a state, find an element, check the layout.
- [Next.js, or a router in the browser](OVERVIEW.md#nextjs-and-server-components): give the provider your router, so a link does not load the whole page.
- [Theming](THEMING.md): switch themes or make your own.
