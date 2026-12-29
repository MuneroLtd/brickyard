// LogView in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { type LogLine, LogView } from './LogView'

const BUILD: readonly LogLine[] = [
  { id: 1, time: '09:41:07', level: 'info', text: 'Build 1042 started' },
  { id: 2, time: '09:41:08', level: 'debug', text: 'Cache read in 212 ms' },
  { id: 3, time: '09:41:12', level: 'warning', text: 'image-tools 2.1 is no longer maintained. Move to image-tools 3 before March.' },
  { id: 4, time: '09:41:15', level: 'info', text: '418 files checked' },
  { id: 5, time: '09:41:19', level: 'error', text: 'Type error in src/orders/total.ts, line 48:\n    expected a number, got a string\n        at checkTotal (src/orders/total.ts:48:12)' },
  { id: 6, time: '09:41:19', level: 'info', text: 'Build 1042 stopped after 12 s' },
]
const MANY: readonly LogLine[] = Array.from({ length: 100_000 }, (_, i) => ({ id: i + 1, text: `Row ${i + 1} imported` }))

const failure = (
  <LoadFailure title="The log stopped." onRetry={() => undefined}>
    The connection was lost.
  </LoadFailure>
)

export const states: CatalogueEntry['states'] = [
  { name: 'a log that has ended, with every level', render: ({ testId }) => <LogView label="Build log" lines={BUILD} testId={testId} /> },
  { name: 'following a stream', render: ({ testId }) => <LogView label="Build log" lines={BUILD.slice(0, 4)} isStreaming testId={testId} /> },
  { name: 'a stream, paused', render: ({ testId }) => <LogView label="Build log" lines={BUILD.slice(0, 4)} isStreaming defaultFollowing={false} testId={testId} /> },
  { name: '100,000 lines', render: ({ testId }) => <LogView label="Import log" lines={MANY} testId={testId} /> },
  {
    name: 'in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '18rem' }}>
        <LogView label="Build log" lines={BUILD} isStreaming testId={testId} />
      </div>
    ),
  },
  { name: 'loading', render: ({ testId }) => <LogView label="Build log" lines={[]} isBusy testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <LogView label="Build log" lines={[]} emptyText="The build has not started." testId={testId} /> },
  { name: 'failed to load', render: ({ testId }) => <LogView label="Build log" lines={[]} error={failure} testId={testId} /> },
  { name: 'a stream that broke off', render: ({ testId }) => <LogView label="Build log" lines={BUILD.slice(0, 4)} error={failure} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <LogView
      label="Build log"
      lines={[
        {
          id: 1,
          time: '09:41:07',
          level: 'info',
          text: 'Build started',
        },
        {
          id: 2,
          time: '09:41:12',
          level: 'warning',
          text: 'Cache is full',
        },
        {
          id: 3,
          time: '09:41:19',
          level: 'error',
          text: 'Build stopped',
        },
      ]}
      isStreaming
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <LogView label="Build log" lines={BUILD.slice(0, 4)} />,
}
