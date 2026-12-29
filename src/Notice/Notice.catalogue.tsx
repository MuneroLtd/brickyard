// Notice in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { Notice } from './Notice'

export const states: CatalogueEntry['states'] = [
  { name: 'box, neutral', render: ({ testId }) => <Notice title="Times are UTC." testId={testId}>Every time on this page is in UTC.</Notice> },
  { name: 'banner, danger', render: ({ testId }) => <Notice variant="banner" tone="danger" title="The server is unreachable." testId={testId}>Nothing new will load until it is back.</Notice> },
  {
    name: 'banner, a body of paragraphs',
    render: ({ testId }) => (
      <Notice variant="banner" tone="warning" title="Uploads are paused." testId={testId}>
        <p>Files already sent are safe.</p>
        <p>New files wait until storage is back.</p>
      </Notice>
    ),
  },
  { name: 'inline', render: ({ testId }) => <Notice variant="inline" testId={testId}>Showing the last 30 days.</Notice> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Notice
      tone="warning"
      title="Sync paused since 14:02."
      showIcon
      actions={
        <Button size="sm">Try again</Button>
      }
      testId={testId}
    >
      Changes are kept here and sent when it
      resumes.
    </Notice>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <Notice tone="warning" title="Sync paused." showIcon>
      Changes are kept.
    </Notice>
  ),
}
