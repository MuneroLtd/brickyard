# Brickyard

React 19 components built to WCAG 2.2 AAA, which AI agents can test. Behaviour comes from React Aria Components;
styles are CSS Modules that read design tokens, so a theme restyles every component.

## Install

```sh
npm install @munero/brickyard
```

Peer dependencies: `react` and `react-dom` `^19.0.0`. Node.js `^20.19.0 || >=22.12.0`.

## Use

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

Import the stylesheet once. Import each component from its own entry point, so only what you use ships.

## Themes

One theme ships, Munero. A theme sets colour, type, spacing, density, radius, shadows,
breakpoints and motion, and passes AAA contrast in light and dark. `BrickyardProvider` sets the theme, colour scheme
and density; `<Theme>` changes them for a subtree at runtime.

To make your own, copy its token file, change its values and run one command. It checks the theme and writes the
CSS to import:

```sh
npx @munero/brickyard theme src/theme/harbour.tokens.json
```

The steps are in [Making a theme](https://brickyard.munero.co.uk/docs/theming/#making-a-theme).

## AI-native testability

- Every interactive part takes a test ID from one `testId` prop, on a fixed scheme (`<area>.<component>.<element>`).
- Each component's root carries `data-state` (`idle`, `pending`, `success`, `error`, `empty`, `loading`, `disabled`),
  so a test can wait for it.
- Test mode (`<BrickyardProvider testMode>`) turns off animation and fixes the clock and random seed.
- `@munero/brickyard/llms.txt` is where an agent starts. `agent-docs/components.md` lists every component in one line, and
  `agent-docs/<Name>.md` holds what an agent needs to use one, in under 8 KB.
- `@munero/brickyard/index.json` is for tools: every component's props, states, test-ID parts, roles and keyboard keys.
- `@munero/brickyard/eslint` checks test IDs, raw elements and hard-coded styles in your code.
- `@munero/brickyard/test-kit` stops each user-event user when its test ends, so a timed-out test never types into the
  next one.

Details: [How Brickyard is built](https://brickyard.munero.co.uk/docs/overview/).

## Links

- Documentation and a page per component: https://brickyard.munero.co.uk/
- Whole screens made of the components: https://brickyard.munero.co.uk/examples/
- [Issues](https://github.com/MuneroLtd/brickyard/issues) and [how to contribute](https://brickyard.munero.co.uk/docs/contributing/)

## Licence

MIT. See [LICENSE](LICENSE).
