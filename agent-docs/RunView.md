# RunView

Shows work that runs by itself: where it stands, who started it, what it cost, and Pause, Stop and Try again.

Status: experimental, added in 0.14.1. It may change in any release.

## When to use
- An agent, an import or a build runs for a while, and a person may pause or stop it.
- A stop takes time or can fail, and the page must not say Stopped until the work has halted.

## When not to
- Only the steps are shown and nobody can stop the work: use StepList.
- The work is short and needs only how far it has come: use Progress.
- One action waits for a person before it starts: use ActionReview.

## Example
```tsx
import { RunView } from '@munero/brickyard/RunView'
import { StepList } from '@munero/brickyard/StepList'

<RunView
  name="Import the March orders"
  status="running"
  statusDetail="1,042 of 2,480 orders"
  timeZone="Europe/London"
  startedBy={{
    kind: 'agent',
    name: 'Import helper',
    onBehalfOf: 'Mira Novak',
  }}
  startedAt="2026-12-26T14:02:00Z"
  cost="£0.42"
  costLimit="£2.00"
  onPause={() => pause(runId)}
  onStop={() => stop(runId)}
  testId="orders.run"
>
  <StepList
    label="Steps of the import"
    steps={steps}
  />
</RunView>
```

Yours to write:
- `pause`: `(runId: unknown) => Promise<unknown>`
- `runId`: `string`
- `stop`: `(runId: unknown) => Promise<unknown>`
- `steps`: `readonly Step[]`

## Props: RunViewProps
- `name`: `string`, required. What the run does: "Import the March orders". It names the run.
- `status`: `'queued' | 'running' | 'waiting' | 'pausing' | 'paused' | 'stopping' | 'stopped' | 'done' | 'failed'`, required. Where it stands, from the server. Set `stopped` only when the server says that the work has halted.
- `timeZone`: `string`, required. The time zone of its times, as an IANA name: Europe/London.
- `statusDetail`: `ReactNode`. A line under the status: what a stop leaves behind, why it failed, what it waits for.
- `startedBy`: `Actor`. Who started it.
- `startedAt`: `string`. When it started, as an ISO instant: 2026-12-26T14:02:00Z.
- `endedAt`: `string`. When it ended, as an ISO instant. How long it took is said once it is there.
- `cost`: `string`. What it has cost, as you write it: "£0.42". Change it at each step, not each second.
- `costLimit`: `string`. The most it may cost, as you write it. Your server keeps it.
- `onPause`: `(() => void | Promise<unknown>)`. Without it there is no Pause. Return the request's promise: the button waits until it ends. Without a promise it is held for five seconds at most.
- `onResume`: `(() => void | Promise<unknown>)`. Without it there is no Resume.
- `onStop`: `(() => void | Promise<unknown>)`. Without it there is no Stop. It is there while the run is queued, running, waiting, pausing or paused.
- `onRetry`: `(() => void | Promise<unknown>)`. Without it there is no Try again. It is there once the run has failed or stopped.
- `pending`: `readonly RunViewChoice[]`. The requests that are on their way, when your app keeps them itself.
- `error`: `{ readonly choice: RunViewChoice; readonly reason: string; }`. The request that was not taken, and why. Announced at once; its button can be pressed again.
- `children`: `ReactNode`. What shows the work: a StepList, a LogView.
- `headingLevel`: `2 | 3 | 4`, default `3`. The level of the name's heading, so the page's outline stays right.
- `words`: `Partial<RunViewWords>`. Replaces any of the component's own words; the rest keep their defaults.

## Types
- `Actor = { kind: ActorKind; name: string; onBehalfOf?: string | undefined }`
- `RunViewWords = { queued: string; running: string; waiting: string; pausing: string; paused: string; stopping: string; stopped: string; done: string; failed: string; stoppingDetail: string; pause: string; askingPause: string; resume: string; askingResume: string; stop: string; askingStop: string; retry: string; askingRetry: string; notPaused: string; notResumed: string; notStopped: string; notRetried: string; stillRunning: string; startedBy: string; startedAt: string; took: string; costSoFar: string; cost: string; costLimit: string }`
- `ActorKind = 'human' | 'agent' | 'system'`
- `RunViewChoice = 'pause' | 'resume' | 'stop' | 'retry'`

## Test IDs
Pass `testId="<area>.<component>"`, in kebab-case. The root gets it as `data-testid`, and each part adds its own name: `<testId>.<part>`.
- root: the run, a group named by `name`, with `data-status` (the exact `status`)
- `.name`: the heading
- `.status`: the word for where it stands
- `.status-detail`: the line under it, from `statusDetail`
- `.facts`: who started it, when, how long it took, the cost and its limit
- `.pause`: the Pause button
- `.resume`: the same button while it is paused
- `.stop`: the Stop button
- `.retry`: the Try again button
- `.error`: the live region that says a request was not taken, and why
- `.body`: your content
- `.announced`: the polite live region: the newest status
- `.announced-failure`: the live region for a run that failed

```ts
const run = page.getByRole('group', { name: 'Import the March orders' })
await run.getByRole('button', { name: 'Stop' }).click()
await expect(run).toHaveAttribute('data-status', 'stopping')
await expect(run).toHaveAttribute('data-status', 'stopped')
```

## States
`data-state` on the root: `idle`, `pending`, `success`, `error`.
- pending: It is queued, running, pausing or stopping, or a request is on its way.
- idle: It is waiting for a person, paused or stopped.
- success: `status` is done.
- error: `status` is failed. A request that was not taken is said in the part `error` and leaves the state as it was.

## Common mistakes
- Passing `className` or `style`. It takes neither: use its props, and the theme for its look.

## Notes
- The server stops the work, keeps the cost limit and checks who may stop or retry. This component only shows a run and asks.
- Set `status` to `stopping` when the server has taken the stop, and to `stopped` only when the work has halted. The component never says Stopped by itself.
- Treat a second stop as one: a person who sees no answer presses again.
- Say in `statusDetail` what a stopped run leaves behind: "1,042 orders were imported. They are kept."
- Change `cost` at each step, not each second.
- With no answer from the server, the run goes on saying what was last known. Reload its status when the connection is back.

Keyboard, roles and accessibility: [the full page](../src/RunView/README.md), also at https://brickyard.munero.co.uk/components/runview/.
