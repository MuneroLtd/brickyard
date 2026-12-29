// Pagination in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Pagination } from './Pagination'

export const states: CatalogueEntry['states'] = [
  { name: 'links, in the middle', render: ({ testId }) => <Pagination page={6} pageCount={12} href="#page-{page}" testId={testId} /> },
  { name: 'the first page', render: ({ testId }) => <Pagination page={1} pageCount={12} href="#page-{page}" testId={testId} /> },
  { name: 'the last page', render: ({ testId }) => <Pagination page={12} pageCount={12} href="#page-{page}" testId={testId} /> },
  { name: 'a few pages', render: ({ testId }) => <Pagination page={2} pageCount={3} href="#page-{page}" testId={testId} /> },
  { name: 'buttons', render: ({ testId }) => <Pagination defaultPage={3} pageCount={12} testId={testId} /> },
  { name: 'thousands of pages', render: ({ testId }) => <Pagination page={2480} pageCount={12500} href="#page-{page}" testId={testId} /> },
  {
    name: 'in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '18rem' }}>
        <Pagination page={3} pageCount={12} href="#page-{page}" testId={testId} />
      </div>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => <Pagination page={3} pageCount={12} href="/orders?page={page}" label="Order pages" testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Pagination page={3} pageCount={12} href="#page-{page}" />,
}
