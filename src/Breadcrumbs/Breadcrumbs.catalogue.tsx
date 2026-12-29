// Breadcrumbs in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Breadcrumbs } from './Breadcrumbs'

const ORDERS = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'customers', label: 'Customers', href: '#customers' },
  { id: 'orders', label: 'Orders', href: '#orders' },
]

export const states: CatalogueEntry['states'] = [
  { name: 'three levels', render: ({ testId }) => <Breadcrumbs items={ORDERS} current="Order 1042" testId={testId} /> },
  { name: 'one level', render: ({ testId }) => <Breadcrumbs items={[{ id: 'orders', label: 'Orders', href: '#orders' }]} current="Order 1042" testId={testId} /> },
  {
    name: 'long names',
    render: ({ testId }) => (
      <Breadcrumbs
        items={[
          { id: 'home', label: 'Home', href: '#home' },
          { id: 'contracts', label: 'Supplier contracts for the northern distribution centres', href: '#contracts' },
          { id: 'review', label: 'Quarterly review of transport, storage and handling agreements', href: '#review' },
        ]}
        current="Amendment to the refrigerated transport agreement of 12 March"
        testId={testId}
      />
    ),
  },
  {
    name: 'folded, in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '18rem' }}>
        <Breadcrumbs items={ORDERS} current="Order 1042" testId={testId} />
      </div>
    ),
  },
  { name: 'the top page', render: ({ testId }) => <Breadcrumbs items={[]} current="Home" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Breadcrumbs
      items={[
        { id: 'home', label: 'Home', href: '#home' },
        { id: 'orders', label: 'Orders', href: '#orders' },
      ]}
      current="Order 1042"
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Breadcrumbs items={ORDERS.slice(0, 1)} current="Orders" />,
}
