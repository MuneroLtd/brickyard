# Meter

A level within a known range, with its number beside the bar. Thresholds turn it to a warning or a danger.

Status: stable, added in 0.4.0.

## When to use
- Storage used, a quota against its limit, an audio level (with `instant`).

## When not to
- How far a task has got: use Progress.

## Example
```tsx
import { Meter } from '@munero/brickyard/Meter'

<Meter
  label="Storage used"
  value={38}
  maxValue={40}
  valueText="38 of 40 GB"
  thresholds={{ warning: 30, danger: 38 }}
  testId="system.storage"
/>
```

## Props: MeterProps
- `label`: `string`, required. What is measured: "Storage used".
- `value`: `number | null`, required. The level, or null when unknown.
- `minValue`: `number`, default `0`. The value at the empty end of the bar.
- `maxValue`: `number`, default `100`. The value at the full end of the bar.
- `valueText`: `string`. The level in words beside the bar: "18.2 of 40 GB". Defaults to the percentage.
- `thresholds`: `{ readonly warning?: number | undefined; readonly danger?: number | undefined; readonly warningText?: string | undefined; readonly dangerText?: string | undefined; }`. From `warning` the meter is warning, from `danger` danger; the words for each level are added to the value so the level is never colour alone (defaults "high" and "very high").
- `unknownText`: `string`, default `Unknown`. Words for an unknown level.
- `instant`: `boolean`, default `false`. The fill moves to each new level at once, with no transition: for a level that updates many times a second (an audio level), where easing would trail behind the value.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the meter (data-tone)
- `.value`: the value in words
- `.label`: the label
- `.fill`: the bar's fill (absent while the level is unknown)

```ts
await expect(page.getByTestId('system.storage')).toHaveAttribute('data-tone', 'danger')
```

## States
`data-state` on the root: `idle`, `empty` (the value is unknown, said in words).

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Meter/README.md), also at https://brickyard.munero.co.uk/components/meter/.
