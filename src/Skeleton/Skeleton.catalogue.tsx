// Skeleton in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Card } from '../Card/Card'
import { Skeleton } from './Skeleton'

export const states: CatalogueEntry['states'] = [
  { name: 'text', render: ({ testId }) => <Skeleton variant="text" lines={3} label="Loading…" testId={testId} /> },
  { name: 'block', render: ({ testId }) => <Skeleton variant="block" height="5rem" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Card title="Recent orders" isBusy>
      <Skeleton
        variant="text"
        lines={4}
        label="Loading orders…"
        testId={testId}
      />
    </Card>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Skeleton variant="text" lines={3} />,
}
