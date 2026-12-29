// ActivityTrail in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState'
import type { Actor } from '../internal/oversight'
import { LoadMore } from '../LoadMore/LoadMore'
import { type ActivityEvent, ActivityTrail } from './ActivityTrail'

const mira: Actor = { kind: 'human', name: 'Mira Novak' }
const agent: Actor = { kind: 'agent', name: 'Tidy-up assistant', onBehalfOf: 'Mira Novak' }
const RAISED: ActivityEvent = { id: 'raised', at: '2026-12-26T14:02:00Z', actor: agent, action: 'Raised 12 prices', target: 'Spring price list', undo: { status: 'available' } }
const EMAILED: ActivityEvent = { id: 'emailed', at: '2026-12-26T14:03:00Z', actor: agent, action: 'Emailed 340 customers', target: 'Customers with an open order' }
const IMPORTED: ActivityEvent = { id: 'imported', at: '2026-12-25T02:00:00Z', actor: { kind: 'system', name: 'Nightly import' }, action: 'Added 48 products', target: 'Stock' }
const CHANGED: ActivityEvent = { id: 'changed', at: '2026-12-24T16:40:00Z', actor: mira, action: 'Changed the opening hours', target: 'Leith shop', details: 'From 09:00 to 08:30' }

const BASE = { label: 'Activity on the spring price list', timeZone: 'Europe/London', onUndo: () => undefined }
const run = { id: 'run-7', label: 'Update the spring prices' }

export const states: CatalogueEntry['states'] = [
  { name: 'by day', render: ({ testId }) => <ActivityTrail {...BASE} events={[EMAILED, RAISED, IMPORTED, CHANGED]} testId={testId} /> },
  { name: 'by run', render: ({ testId }) => <ActivityTrail {...BASE} groupBy="batch" events={[{ ...EMAILED, batch: run }, { ...RAISED, batch: run }, CHANGED]} testId={testId} /> },
  { name: 'an undo was asked for', render: ({ testId }) => <ActivityTrail {...BASE} events={[{ ...RAISED, undo: { status: 'pending' } }]} testId={testId} /> },
  {
    name: 'an undo failed',
    render: ({ testId }) => <ActivityTrail {...BASE} events={[{ ...RAISED, undo: { status: 'failed', reason: 'Two of the prices have changed since.', canRetry: true } }]} testId={testId} />,
  },
  {
    name: 'undone',
    render: ({ testId }) => (
      <ActivityTrail
        {...BASE}
        events={[
          { id: 'undid', at: '2026-12-26T14:10:00Z', actor: mira, action: 'Put 12 prices back', target: 'Spring price list' },
          { ...RAISED, undo: undefined, undone: { by: mira, at: '2026-12-26T14:10:00Z' } },
        ]}
        testId={testId}
      />
    ),
  },
  { name: 'with more to load', render: ({ testId }) => <ActivityTrail {...BASE} groupBy="none" events={[RAISED]} foot={<LoadMore label="Load older" onPress={() => undefined} />} testId={testId} /> },
  { name: 'loading', render: ({ testId }) => <ActivityTrail {...BASE} events={[]} isBusy testId={testId} /> },
  { name: 'refreshing: the entries stay', render: ({ testId }) => <ActivityTrail {...BASE} events={[RAISED]} isBusy testId={testId} /> },
  { name: 'no entries match the filter', render: ({ testId }) => <ActivityTrail {...BASE} events={[]} emptyText="No activity matches these filters." testId={testId} /> },
  { name: 'failed to load', render: ({ testId }) => <ActivityTrail {...BASE} events={[]} error={<LoadFailure title="The activity could not be loaded." onRetry={() => undefined} />} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <ActivityTrail
      label="Activity on the spring price list"
      timeZone="Europe/London"
      events={[
        {
          id: 'raised',
          at: '2026-12-26T14:02:00Z',
          actor: agent,
          action: 'Raised 12 prices',
          target: 'Spring price list',
          undo: { status: 'available' },
        },
        {
          id: 'imported',
          at: '2026-12-25T02:00:00Z',
          actor: { kind: 'system', name: 'Nightly import' },
          action: 'Added 48 products',
          target: 'Stock',
        },
      ]}
      onUndo={async () => undefined}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <ActivityTrail label="Activity" timeZone="Europe/London" events={[RAISED, IMPORTED]} onUndo={() => undefined} />,
}
