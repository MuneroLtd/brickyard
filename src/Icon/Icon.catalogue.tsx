// Icon in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { Cluster } from '../Cluster/Cluster'
import { Icon } from './Icon'

export const states: CatalogueEntry['states'] = [
  { name: 'decorative', render: ({ testId }) => <Icon name="bell" testId={testId} /> },
  { name: 'with a label', render: ({ testId }) => <Icon name="bell" label="New messages" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <Button
      icon={
        <Icon
          name="download"
          size="sm"
          testId={testId}
        />
      }
    >
      Download
    </Button>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <Cluster gap="4">
      <Icon name="bell" />
      <Icon name="search" />
      <Icon name="palette" />
      <Icon name="settings" />
    </Cluster>
  ),
}
