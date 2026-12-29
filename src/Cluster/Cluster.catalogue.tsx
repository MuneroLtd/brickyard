// Cluster in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Box } from '../../apps/catalog/src/Box'
import { Button } from '../Button/Button'
import { Cluster } from './Cluster'

export const states: CatalogueEntry['states'] = [
  { name: 'wraps by content', render: ({ testId }) => <Cluster gap="2" testId={testId}><span>One</span><span>Two</span></Cluster> },
  { name: 'as a list', render: ({ testId }) => <Cluster as="ul" testId={testId}><li>One</li><li>Two</li></Cluster> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <Cluster gap="2" testId={testId}>
      <Button>Save draft</Button>
      <Button>Preview</Button>
      <Button variant="primary">
        Publish
      </Button>
    </Cluster>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <Cluster gap="2">
      <Box width="4rem" />
      <Box width="2.5rem" />
      <Box width="3rem" />
      <Box width="5rem" />
    </Cluster>
  ),
}
