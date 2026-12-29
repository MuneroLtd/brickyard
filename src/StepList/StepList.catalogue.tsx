// StepList in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
// The runs are invented and app-neutral: an order import of six steps.
import { Progress } from '../Progress'
import type { CatalogueEntry } from '../component-index'
import { Icon } from '../Icon/Icon'
import { type Step, StepList } from './StepList'
import { LoadFailure } from '../EmptyState/LoadFailure'
import styles from './StepList.module.css'

const upload: Step = { id: 'upload', name: 'Upload the file', status: 'done', meta: 'Took 4 s' }
const columns: Step = { id: 'columns', name: 'Check the columns', status: 'done', meta: '12 columns, all recognised' }
const match: Step = { id: 'match', name: 'Match customers against the existing accounts, closed accounts included', status: 'done', meta: '2,311 matched, 169 new' }
const running: Step = {
  id: 'import',
  name: 'Import 2,480 orders',
  status: 'current',
  stateText: 'Running',
  meta: <Progress label="Orders imported" value={42} valueText="1,042 of 2,480 orders" />,
}
const stock: Step = { id: 'stock', name: 'Recalculate stock levels', status: 'next', meta: 'About 1 min' }
const send: Step = { id: 'send', name: 'Send the summary to the warehouse team', status: 'next' }

const LABEL = 'Steps of the order import'

export const states: CatalogueEntry['states'] = [
  { name: 'running: done, current with its progress, not started', render: ({ testId }) => <StepList label={LABEL} steps={[upload, columns, match, running, stock, send]} testId={testId} /> },
  {
    name: 'a step that waits on a person',
    render: ({ testId }) => (
      <StepList
        label={LABEL}
        steps={[upload, columns, match, { id: 'review', name: 'Review the 169 new customers', status: 'current', stateText: 'Waiting for you', meta: 'A person approves the new accounts before the orders go in.' }, { ...stock, id: 'import', name: 'Import 2,480 orders' }]}
        testId={testId}
      />
    ),
  },
  {
    name: 'a step failed and the run stopped',
    render: ({ testId }) => <StepList label={LABEL} steps={[upload, columns, match, { id: 'import', name: 'Import 2,480 orders', status: 'failed', meta: 'Stopped at 62%: 14 rows have a date the importer cannot read.' }, stock, send]} testId={testId} />,
  },
  {
    name: 'a person stopped the run',
    render: ({ testId }) => <StepList label={LABEL} steps={[upload, columns, { id: 'import', name: 'Import 2,480 orders', status: 'stopped', meta: '1,042 orders were imported before it stopped. They are kept.' }, stock]} testId={testId} />,
  },
  {
    name: 'a step failed and a later step is running',
    render: ({ testId }) => <StepList label={LABEL} steps={[upload, columns, { id: 'images', name: 'Check the product images', status: 'failed', meta: '3 images could not be read; the import goes on without them.' }, running, stock, send]} testId={testId} />,
  },
  {
    name: 'every step done',
    render: ({ testId }) => <StepList label={LABEL} steps={[upload, columns, match, { id: 'import', name: 'Import 2,480 orders', status: 'done', meta: 'Took 4 min 12 s' }, { ...stock, status: 'done', meta: 'Took 48 s' }, { ...send, status: 'done', meta: 'Sent at 09:21' }]} testId={testId} />,
  },
  { name: 'busy: the steps are loading', render: ({ testId }) => <StepList label={LABEL} steps={[]} isBusy testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <StepList label={LABEL} steps={[]} testId={testId} /> },
  { name: 'refreshing: the steps stay', render: ({ testId }) => <StepList label={LABEL} steps={[{ id: 'read', name: 'Read the file', status: 'done' }, { id: 'import', name: 'Import 2,480 orders', status: 'next' }]} isBusy testId={testId} /> },
  { name: 'failed to load', render: ({ testId }) => <StepList label={LABEL} steps={[]} error={<LoadFailure title="The steps could not be loaded." onRetry={() => undefined} />} testId={testId} /> },
  { name: 'failed to refresh: the steps stay', render: ({ testId }) => <StepList label={LABEL} steps={[{ id: 'read', name: 'Read the file', status: 'done' }, { id: 'import', name: 'Import 2,480 orders', status: 'next' }]} error={<LoadFailure title="The steps could not be refreshed." onRetry={() => undefined} />} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  dataState: 'pending',
  fill: true,
  render: ({ testId }) => (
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
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components: the steps alone, without the line that sums them up. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <ol className={styles.list}>
      {(['done', 'current', 'next'] as const).map((status, i) => (
        <li key={status} className={styles.step} data-status={status} style={{ minBlockSize: 0, paddingBlock: 'var(--space-2)' }}>
          <span className={styles.marker}>{status === 'done' ? <Icon name="check" size="xs" /> : null}</span>
          <span className={styles.name}>{['Upload', 'Check', 'Import'][i]}</span>
        </li>
      ))}
    </ol>
  ),
}
