// Widget in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { KeyValue } from '../KeyValue/KeyValue'
import { Row, RowList } from '../RowList/RowList'
import { Button } from '../Button/Button'
import { Widget } from './Widget'

export const states: CatalogueEntry['states'] = [
  { name: 'ready', render: ({ testId }) => <Widget title="Open tasks" sub="4" testId={testId}><p>4 tasks need a review.</p></Widget> },
  { name: 'loading', render: ({ testId }) => <Widget title="Open tasks" state="loading" testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <Widget title="Inbox" state="empty" emptyText="Messages from your team show here." testId={testId} /> },
  { name: 'error', render: ({ testId }) => <Widget title="Numbers" state="error" error={{ reason: 'The stats service did not answer.', traceId: 'a1b2c3', onRetry: () => undefined }} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Widget
      title="Orders"
      sub="2 to pack"
      flush
      actions={
        <Button size="sm">Add an order</Button>
      }
      testId={testId}
    >
      <RowList label="Orders">
        <Row
          id="1042"
          title="Order 1042"
          meta="Mira Okafor · 3 items"
        />
        <Row
          id="1041"
          title="Order 1041"
          meta="Harbour Lane · 12 items"
        />
      </RowList>
    </Widget>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <Widget title="Open tasks">
      <KeyValue size="figure" items={[{ id: 'today', label: 'Due today', value: '4' }]} />
    </Widget>
  ),
}
