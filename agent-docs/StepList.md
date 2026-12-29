# StepList

The steps of one run in order, each with its state in words, under a line that says which step it is on.

Status: stable, added in 0.10.0.

## When to use
- A job or process an app runs in steps, where the reader follows which step it is on and whether one failed: an import, a report build, a deployment, a set-up checklist the app works through.

## When not to
- One operation's progress, with no steps to name; a running step's meta may hold one: use Progress.
- Like things one per row, in no order and with no run they belong to: use RowList.
- The parts of a recording or course to choose from, the current one kept in view: use ChapterList.

## Example
```tsx
import { Progress } from '@munero/brickyard/Progress'
import { StepList } from '@munero/brickyard/StepList'

<StepList
  label="Steps of the order import"
  steps={[
    {
      id: 'upload',
      name: 'Upload the file',
      status: 'done',
      meta: 'Took 4 s',
    },
    {
      id: 'import',
      name: 'Import 2,480 orders',
      status: 'current',
      stateText: 'Running',
      meta: (
        <Progress
          label="Orders imported"
          value={42}
          valueText="1,042 of 2,480"
        />
      ),
    },
    {
      id: 'stock',
      name: 'Recalculate stock levels',
      status: 'next',
    },
  ]}
  testId="import.steps"
/>
```

## Props: StepListProps
- `steps`: `readonly Step[]`, required. The steps, in order.
- `label`: `string`, default `Steps`. The list's accessible name: "Steps of the order import".
- `isBusy`: `boolean`. The steps are loading: aria-busy. With no steps yet, skeleton rows and the loading words; steps on screen stay, under a striped bar.
- `error`: `ReactNode`. The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it.
- `summaryText`: `Partial<StepListSummaryText>`. The summary line's sentences, any of them; the rest keep the English defaults (STEP_LIST_SUMMARY_TEXT).
- `emptyText`: `ReactNode`, default `No steps yet.`. What a run with no steps says.
- `loadingText`: `ReactNode`, default `Loading the steps…`. What a run loading with no steps yet says to assistive tech.

## Types
- `Step = { id: string; name: string; status: StepStatus; stateText?: string | undefined; meta?: ReactNode }`
- `StepListSummaryText = { current: (step: StepListSummaryStep, total: number) => string; stopped: (step: StepListSummaryStep, total: number) => string; failed: (step: StepListSummaryStep, total: number) => string; allDone: (total: number) => string; notStarted: (total: number) => string; partway: (done: number, total: number) => string }`
- `StepListSummaryStep = { number: number; name: string; word: string }`
- `StepStatus = 'done' | 'current' | 'next' | 'failed' | 'stopped'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: a div (`data-state`, `aria-busy` while busy) holding the summary and the list, or with no steps the empty or loading words
- `.summary`: the summary line, a paragraph above the list (`data-failed` while a step has failed, which gives it the danger edge)
- `.step`: each step, an li of the `ol` (data-key = its id, `data-status`; `aria-current="step"` on at most one)
- `.step.state`: a step's state word, on screen
- `.step.meta`: a step's meta under its word (absent with none)
- `.empty`: the words of a run with no steps (a p)
- `.loading`: the words of a run loading with no steps yet, for assistive tech (a p), over skeleton rows hidden from it
- `.error`: a failed load (EmptyState error: its parts are error.title, error.body, error.trace and error.retry), in place of the content or before it

```ts
await expect(page.getByTestId('import.steps.summary')).toHaveText('Step 4 of 6: Import 2,480 orders, Running.')
const step = page.locator('[data-testid="import.steps.step"][data-key="import"]')
await expect(step).toHaveAttribute('data-status', 'current')
await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-key', 'import')
await expect(page.getByTestId('import.steps')).toHaveAttribute('data-state', 'success')
```

## States
`data-state` on the root: `pending` (a step is current, a failed one included), `loading` (busy, no step current), `error` (a failed step, none current: the run ended on the failure; or a failed load), `success` (every step done), `empty` (no steps), `idle` (no step started, part-way with none current, or the run was stopped); data-status on each step carries its status: done, current, next, failed or stopped.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.
- Putting an item's id or place in a test ID. Every item has the same part: find one by its `data-key`, its role or its words.

## Notes
- A step is `{ id, name, status, stateText?, meta? }`: `id` the stable key (data-key), `name` the words the step and the summary show, `status` done, current, next, failed or stopped, `stateText` its own state word in place of the default, `meta` anything under the word (times, counts, a Progress, a line saying why it failed, a Link as its own line).
- The summary's sentences are `summaryText`, an object of functions (current, stopped, failed, allDone, notStarted, partway), each handed the step it names ({ number, name, word }) and the run's size; any left out keep the English defaults in STEP_LIST_SUMMARY_TEXT. The default state words are STEP_STATUS_TEXT; a step's `stateText` replaces its word.
- The root's data-state follows P7's one precedence (pending > loading > error > success > empty > idle): a failed step with a later one running leaves the root pending, the failed step's own data-status and word showing the failure, and the root turns error once the run ends on it.
- `stopped` is a step that was cut off because someone stopped the run. It is not a failure: its marker is a square and the root is idle. Set it only once your server says that the run has stopped.

Keyboard, roles and accessibility: [the full page](../src/StepList/README.md), also at https://brickyard.munero.co.uk/components/steplist/.
