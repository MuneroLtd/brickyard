// StatusLine in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { StatusLine } from './StatusLine'

export const states: CatalogueEntry['states'] = [
  { name: 'empty', render: ({ testId }) => <StatusLine testId={testId} /> },
  { name: 'a message', render: ({ testId }) => <StatusLine message="Copied the test ID." testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  dataState: 'success',
  render: ({ testId }) => <StatusLine message="Note saved." testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <StatusLine message="Note saved." />,
}
