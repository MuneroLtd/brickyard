// WidgetGrid in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Box } from '../../apps/catalog/src/Box'
import { KeyValue } from '../KeyValue/KeyValue'
import { Widget } from '../Widget/Widget'
import type { PageLayout } from './layout'
import { createWidgetRegistry, defineWidget } from './registry'
import { WidgetGrid } from './WidgetGrid'

const REGISTRY = createWidgetRegistry([
  defineWidget({ id: 'demo.tasks', title: 'Tasks', description: 'Open tasks.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Tasks"><p>4 open</p></Widget> }),
  defineWidget({ id: 'demo.inbox', title: 'Inbox', description: 'New messages.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Inbox" state="empty" /> }),
])
/** The same two widgets with something in them. */
const WORKING = createWidgetRegistry([
  defineWidget({ id: 'demo.tasks', title: 'Tasks', description: 'Open tasks.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Tasks" sub="this week"><KeyValue size="figure" items={[{ id: 'open', label: 'Open', value: '4' }, { id: 'done', label: 'Done', value: '11' }]} /></Widget> }),
  defineWidget({ id: 'demo.inbox', title: 'Inbox', description: 'New messages.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Inbox" sub="today"><KeyValue size="figure" items={[{ id: 'unread', label: 'Unread', value: '7' }, { id: 'waiting', label: 'Waiting for you', value: '2' }]} /></Widget> }),
])
const LAYOUT: PageLayout = {
  version: 1,
  page: 'demo.dashboard',
  columns: { compact: 4, medium: 8, expanded: 12 },
  items: [
    { id: 'tasks', type: 'demo.tasks', x: 0, y: 0, w: 6, h: 2 },
    { id: 'inbox', type: 'demo.inbox', x: 6, y: 0, w: 6, h: 2 },
  ],
}

export const states: CatalogueEntry['states'] = [
  { name: 'static', render: ({ testId }) => <WidgetGrid layout={LAYOUT} defaultLayout={LAYOUT} registry={REGISTRY} label="Dashboard widgets" testId={testId} /> },
  { name: 'editing', render: ({ testId }) => <WidgetGrid layout={LAYOUT} defaultLayout={LAYOUT} registry={REGISTRY} isEditing label="Dashboard widgets" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => <WidgetGrid layout={LAYOUT} defaultLayout={LAYOUT} registry={WORKING} label="Dashboard widgets" testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      <Box height="3rem">Tasks</Box>
      <Box height="3rem">Inbox</Box>
      <div style={{ gridColumn: '1 / -1' }}>
        <Box height="3rem">Numbers</Box>
      </div>
    </div>
  ),
}
