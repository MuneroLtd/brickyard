// LoadMore in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { Row, RowList } from '../RowList/RowList'
import { LoadMore } from './LoadMore'

export const states: CatalogueEntry['states'] = [
  { name: 'more to load', render: ({ testId }) => <LoadMore label="Load older" onPress={() => undefined} testId={testId} /> },
  { name: 'loading', render: ({ testId }) => <LoadMore label="Load older" isBusy busyText="Loading older errors…" testId={testId} /> },
  {
    name: 'failed',
    render: ({ testId }) => (
      <LoadMore
        label="Load older"
        error={<LoadFailure title="The older errors could not be loaded.">Check the connection, then press Load older again.</LoadFailure>}
        testId={testId}
      />
    ),
  },
  { name: 'nothing more', render: ({ testId }) => <LoadMore label="Load older" hasMore={false} endText="No older errors." announcement="3 more loaded." testId={testId} /> },
  { name: 'a link', render: ({ testId }) => <LoadMore label="Load older" href="#older" testId={testId} /> },
  {
    name: 'under a list',
    render: ({ testId }) => (
      <div>
        <RowList label="Errors">
          <Row id="e1" title="Upload failed" meta="14:02" />
          <Row id="e2" title="The export stopped" meta="13:40" />
        </RowList>
        <LoadMore label="Load older" testId={testId} />
      </div>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <LoadMore label="Load older" onPress={() => undefined} busyText="Loading older errors…" endText="No older errors." testId={testId} />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div>
      <RowList label="Errors">
        <Row id="e1" title="Upload failed" meta="14:02" />
      </RowList>
      <LoadMore label="Load older" />
    </div>
  ),
}
