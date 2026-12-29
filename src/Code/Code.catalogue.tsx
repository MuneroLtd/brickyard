// Code in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Code } from './Code'

export const states: CatalogueEntry['states'] = [
  {
    name: 'in a sentence',
    render: ({ testId }) => (
      <p>
        Run <Code testId={testId}>npm run dev</Code> to start the preview.
      </p>
    ),
  },
]

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <p>
      Run <Code>npm test</Code>.
    </p>
  ),
}
