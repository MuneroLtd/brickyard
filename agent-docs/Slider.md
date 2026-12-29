# Slider

A value set along a track, with its label before it and the value and unit after it.

Status: stable, added in 0.9.0.

## When to use
- A level a person tunes by feel within a known range: a volume, a threshold, a brightness.
- When the change can be sent as the person lets go (onChangeEnd) and seeing it move matters more than typing an exact number.

## When not to
- An exact number the person types or already knows (a count, a duration, a price): use NumberField.
- A level the person reads but does not set: use Meter.
- A few named steps rather than a continuous range: use RadioGroup.

## Example
```tsx
import { Slider } from '@munero/brickyard/Slider'

<Slider
  label="Threshold"
  unit="dB"
  minValue={-60}
  maxValue={0}
  value={threshold}
  onChange={setThreshold}
  onChangeEnd={sendThreshold}
  testId="listen.threshold"
/>
```

Yours to write:
- `threshold`: `number`
- `setThreshold`: `(value: number) => void`
- `sendThreshold`: `(value: number) => void`

## Props: SliderProps
- `label`: `string`, required. The visible label, which names the slider: "Threshold".
- `unit`: `string`. The unit written after the value and read with it: "dB", "kHz", "%".
- `value`: `number`. The value now (controlled); it snaps to the nearest step from minValue.
- `defaultValue`: `number`. The value it starts at (uncontrolled).
- `minValue`: `number`, default `0`. The lowest value (Home).
- `maxValue`: `number`, default `100`. The highest value (End).
- `step`: `number`, default `1`. The step the arrow keys move by.
- `fractionDigits`: `number`, default `0`. The digits after the point, the same in the output and the thumb's value text.
- `onChange`: `((value: number) => void)`. Called with every new value while it moves.
- `onChangeEnd`: `((value: number) => void)`. Called once when a drag, a track click or a key press ends, with the value it ended on: send the change here.
- `isDisabled`: `boolean`. The value cannot be changed now.
- `isReadOnly`: `boolean`, default `false`. The value can be read, reached and submitted, not changed.
- `name`: `string`. The name the value is submitted under in a form.

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the slider (a group named by its label)
- `.label`: the visible label, which names the slider
- `.track`: the track: a click on it sets the value
- `.fill`: the rail filled from the minimum to the value
- `.thumb`: the 44 px thumb around the knob; React Aria marks it data-dragging while dragged
- `.value`: the value with its unit, an output tied to the thumb that describes it

```ts
await page.getByRole('slider', { name: 'Threshold' }).press('ArrowRight')
await expect(page.getByTestId('listen.threshold.value')).toHaveText('−51 dB')
await expect(page.getByRole('slider', { name: 'Gain' })).toHaveAttribute('aria-readonly', 'true')
```

## States
`data-state` on the root: `idle`, `disabled`.
- disabled: isDisabled: the row at 0.55, the root group aria-disabled, the thumb input disabled, the keys and the track change nothing, data-state disabled.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Slider/README.md), also at https://brickyard.munero.co.uk/components/slider/.
