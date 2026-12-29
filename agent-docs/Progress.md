# Progress

How far an operation has got, in words and on a bar: running, done or stopped part-way.

Status: stable, added in 0.4.0.

## When to use
- Renders, uploads, purges, exports.

## When not to
- Loading a page or region: use Skeleton.
- A level within a range, not a task's progress: use Meter.

## Example
```tsx
import { Progress } from '@munero/brickyard/Progress'

<Progress
  label="Exporting the report"
  value={42}
  valueText="120 of 286 pages"
  testId="export.progress"
/>
```

## Props: ProgressProps
- `label`: `string`, required. What is progressing: "Exporting the report".
- `value`: `number`. 0–100 (or between minValue and maxValue). Omit for indeterminate.
- `minValue`: `number`, default `0`. The value at the start of the task.
- `maxValue`: `number`, default `100`. The value when the task is done.
- `valueText`: `string`. The value in words, beside the bar: "120 of 286 files". The percentage is added before it.
- `status`: `'running' | 'done' | 'stopped'`, default `running`. running, done, or stopped part-way (with the words saying why in valueText). aria-valuetext keeps the percentage: "Done, 100%", "Stopped at 62%: the disk is full".

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the progressbar
- `.label`: the label (names the progressbar)
- `.value`: the value in words
- `.fill`: the filled part of the track (absent while indeterminate)

```ts
await expect(page.getByRole('progressbar', { name: 'Exporting the report' })).toHaveAttribute('aria-valuenow', '100')
await expect(page.getByTestId('export.progress')).toHaveAttribute('data-state', 'success')
```

## States
`data-state` on the root: `pending` (running), `success` (done), `error` (stopped part-way); data-status carries the status prop: running, done or stopped.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

Keyboard, roles and accessibility: [the full page](../src/Progress/README.md), also at https://brickyard.munero.co.uk/components/progress/.
