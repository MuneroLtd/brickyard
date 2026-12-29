// PageHeader in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { Tag } from '../Tag/Tag'
import { PageHeader } from './PageHeader'

export const states: CatalogueEntry['states'] = [
  { name: 'page, with back link and actions', render: ({ testId }) => <PageHeader title="Order 1042" sub="placed 12 March · 3 items" back={{ href: '/orders', label: 'Orders' }} actions={<Button variant="primary">Refund</Button>} testId={testId} /> },
  { name: 'page, a sub-line and one action (under 30rem the action goes under the identity)', render: ({ testId }) => <PageHeader title="Proofs" sub="Spring catalogue · 12 pages · in preview" actions={<Button variant="primary">Edit</Button>} testId={testId} /> },
  { name: 'display, for a landing page', render: ({ testId }) => <PageHeader size="display" title="Components that agents can drive" sub="Accessible by default." testId={testId} /> },
  { name: 'entity, with kind and tags', render: ({ testId }) => <PageHeader variant="entity" kind="Project" title="Atlas" tags={<Tag tone="success">on track</Tag>} testId={testId} /> },
  { name: 'narrowTitle label: a long title in the label role under 37.5rem of the container, wrapping in full', render: ({ testId }) => <PageHeader narrowTitle="label" title="Quarterly review of supplier contracts for the northern distribution centres" sub="12 contracts · due Friday" actions={<Button variant="primary">Export</Button>} testId={testId} /> },
  {
    name: 'display, in a narrow place: the title gets smaller before a word breaks',
    render: ({ testId }) => (
      <div style={{ maxWidth: '14rem' }}>
        <PageHeader size="display" title="Accessible components" testId={testId} />
      </div>
    ),
  },
  {
    name: 'in a column as wide as its content',
    render: ({ testId }) => (
      <div style={{ display: 'inline-block' }}>
        <PageHeader title="Order 1041" sub="2 items" testId={testId} />
      </div>
    ),
  },
]

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <PageHeader title="Orders" sub="12 open" />,
}
