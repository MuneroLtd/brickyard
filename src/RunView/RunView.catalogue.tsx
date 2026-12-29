// RunView in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import type { Actor } from '../internal/oversight'
import { StepList } from '../StepList/StepList'
import { RunView } from './RunView'

const agent: Actor = { kind: 'agent', name: 'Import helper', onBehalfOf: 'Mira Novak' }
const BASE = {
  name: 'Import the March orders',
  timeZone: 'Europe/London',
  startedBy: agent,
  startedAt: '2026-12-26T14:02:00Z',
  onPause: () => undefined,
  onResume: () => undefined,
  onStop: () => undefined,
  onRetry: () => undefined,
}
const ENDED = '2026-12-26T14:06:12Z'

export const states: CatalogueEntry['states'] = [
  { name: 'queued', render: ({ testId }) => <RunView {...BASE} status="queued" startedAt={undefined} testId={testId} /> },
  {
    name: 'running, with its steps',
    render: ({ testId }) => (
      <RunView {...BASE} status="running" statusDetail="1,042 of 2,480 orders" cost="£0.42" costLimit="£2.00" testId={testId}>
        <StepList
          label="Steps of the import"
          steps={[
            { id: 'check', name: 'Check the columns', status: 'done' },
            { id: 'import', name: 'Import 2,480 orders', status: 'current' },
          ]}
        />
      </RunView>
    ),
  },
  { name: 'waiting for a person', render: ({ testId }) => <RunView {...BASE} status="waiting" statusDetail="Two orders have the same number. Choose which one to keep." testId={testId} /> },
  { name: 'asking it to stop, while a pause has no answer', render: ({ testId }) => <RunView {...BASE} status="running" pending={['pause', 'stop']} testId={testId} /> },
  { name: 'a stop that was not taken', render: ({ testId }) => <RunView {...BASE} status="running" error={{ choice: 'stop', reason: 'The server did not answer.' }} testId={testId} /> },
  { name: 'pausing', render: ({ testId }) => <RunView {...BASE} status="pausing" testId={testId} /> },
  { name: 'paused', render: ({ testId }) => <RunView {...BASE} status="paused" testId={testId} /> },
  { name: 'stopping', render: ({ testId }) => <RunView {...BASE} status="stopping" testId={testId} /> },
  { name: 'stopped', render: ({ testId }) => <RunView {...BASE} status="stopped" statusDetail="1,042 orders were imported. They are kept." endedAt={ENDED} cost="£0.42" testId={testId} /> },
  { name: 'done', render: ({ testId }) => <RunView {...BASE} status="done" endedAt={ENDED} cost="£0.97" testId={testId} /> },
  { name: 'failed', render: ({ testId }) => <RunView {...BASE} status="failed" statusDetail="The file could not be read after row 1,042." endedAt={ENDED} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  dataState: 'pending',
  fill: true,
  render: ({ testId }) => (
    <RunView
      name="Import the March orders"
      status="running"
      statusDetail="1,042 of 2,480 orders"
      timeZone="Europe/London"
      startedBy={{ kind: 'agent', name: 'Import helper', onBehalfOf: 'Mira Novak' }}
      startedAt="2026-12-26T14:02:00Z"
      cost="£0.42"
      costLimit="£2.00"
      onPause={async () => undefined}
      onStop={async () => undefined}
      testId={testId}
    >
      <StepList
        label="Steps of the import"
        steps={[
          { id: 'check', name: 'Check the columns', status: 'done' },
          { id: 'import', name: 'Import 2,480 orders', status: 'current' },
          { id: 'stock', name: 'Recalculate stock levels', status: 'next' },
        ]}
      />
    </RunView>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <RunView name="Import the March orders" status="running" statusDetail="1,042 of 2,480 orders" timeZone="Europe/London" onPause={() => undefined} onStop={() => undefined} />,
}
