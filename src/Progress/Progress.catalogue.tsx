// Progress in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Progress } from './Progress'

export const states: CatalogueEntry['states'] = [
  { name: 'running', render: ({ testId }) => <Progress label="Exporting report 3" value={42} valueText="120 of 286 pages" testId={testId} /> },
  { name: 'done', render: ({ testId }) => <Progress label="Captions" value={100} status="done" testId={testId} /> },
  { name: 'stopped', render: ({ testId }) => <Progress label="Upload" value={64} status="stopped" valueText="the connection dropped" testId={testId} /> },
  { name: 'indeterminate', render: ({ testId }) => <Progress label="Preparing the export" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Progress
      label="Exporting the report"
      value={42}
      valueText="120 of 286 pages"
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Progress label="Exporting" value={42} />,
}
