// Link in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Link } from './Link'

export const states: CatalogueEntry['states'] = [
  { name: 'inline', render: ({ testId }) => <p>Open <Link href="/catalogue" testId={testId}>the spring catalogue</Link>.</p> },
  { name: 'back', render: ({ testId }) => <Link href="/projects" variant="back" testId={testId}>Projects</Link> },
  { name: 'disabled', render: ({ testId }) => <Link href="/review" variant="standalone" isDisabled testId={testId}>Review</Link> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <p>
      Packed in{' '}
      <Link
        href="/orders/1042"
        testId={testId}
      >
        Order 1042
      </Link>.
    </p>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <p>
      Read <Link href="/catalogue">the report</Link>.
    </p>
  ),
}
