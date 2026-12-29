// Tag in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Cluster } from '../Cluster/Cluster'
import { Tag } from './Tag'

export const states: CatalogueEntry['states'] = [
  { name: 'chip', render: ({ testId }) => <Tag tone="success" testId={testId}>published</Tag> },
  { name: 'danger chip', render: ({ testId }) => <Tag tone="danger" testId={testId}>failed</Tag> },
  { name: 'pill with a dot', render: ({ testId }) => <Tag shape="pill" tone="warning" dot testId={testId}>2 waiting</Tag> },
  {
    name: 'link pill',
    render: ({ testId }) => (
      <Tag shape="pill" href="#devices" pulse testId={testId}>
        3 devices
      </Tag>
    ),
  },
  {
    name: 'status pill',
    render: ({ testId }) => (
      <Tag shape="pill" tone="success" announce label="Connection" testId={testId}>
        online
      </Tag>
    ),
  },
]

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <Cluster gap="2">
      <Tag tone="success">published</Tag>
      <Tag tone="danger">failed</Tag>
    </Cluster>
  ),
}
