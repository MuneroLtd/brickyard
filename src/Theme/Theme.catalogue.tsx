// Theme in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Cluster } from '../Cluster/Cluster'
import { Card } from '../Card/Card'
import { Button } from '../Button/Button'
import { Theme } from './Theme'

export const states: CatalogueEntry['states'] = [
  { name: 'a named theme', render: ({ testId }) => <Theme theme="munero" testId={testId}><p>Themed.</p></Theme> },
  { name: 'a dark, compact subtree', render: ({ testId }) => <Theme colorScheme="dark" density="compact" as="section" testId={testId}><p>Themed.</p></Theme> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Theme
      colorScheme="dark"
      testId={testId}
    >
      <Card
        title="Autumn menu"
        actions={
          <Button variant="primary">
            Publish
          </Button>
        }
      >
        <p>
          This part of the page is dark.
          The rest keeps its own scheme.
        </p>
      </Card>
    </Theme>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <Cluster gap="2">
      <Theme colorScheme="light">
        <Button variant="primary">Save</Button>
      </Theme>
      <Theme colorScheme="dark">
        <Button variant="primary">Save</Button>
      </Theme>
    </Cluster>
  ),
}
