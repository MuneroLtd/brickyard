// EmptyState in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { EmptyState } from './EmptyState'

export const states: CatalogueEntry['states'] = [
  { name: 'empty, with an action', render: ({ testId }) => <EmptyState title="No notes yet." action={<Button variant="primary">Add a note</Button>} testId={testId}>Notes you add appear here.</EmptyState> },
  { name: 'empty, announced (a search with no results)', render: ({ testId }) => <EmptyState title="No notes match “atlas”." announce testId={testId}>Try fewer words, or clear the filters.</EmptyState> },
  { name: 'error, with trace id and Try again', render: ({ testId }) => <EmptyState variant="error" title="The notes could not be loaded." traceId="4f2a9c1e" onRetry={() => undefined} testId={testId}>Nothing was lost.</EmptyState> },
  { name: 'retrying', render: ({ testId }) => <EmptyState variant="error" title="The notes could not be loaded." onRetry={() => undefined} isRetrying testId={testId}>Nothing was lost.</EmptyState> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <EmptyState
      title="No orders yet."
      action={
        <Button variant="primary">
          Add an order
        </Button>
      }
      testId={testId}
    >
      Orders you add appear here.
    </EmptyState>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <EmptyState title="No notes yet." action={<Button variant="primary">Add a note</Button>} />,
}
