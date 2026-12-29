// Kbd in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Kbd } from './Kbd'

export const states: CatalogueEntry['states'] = [
  { name: 'a key', render: ({ testId }) => <Kbd keys="Esc" testId={testId} /> },
  { name: 'a combination', render: ({ testId }) => <Kbd keys={['Ctrl', 'K']} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <p>
      Press{' '}
      <Kbd
        keys="/"
        testId={testId}
      />{' '}
      to search, or{' '}
      <Kbd keys={['Ctrl', 'K']} />{' '}
      for commands.
    </p>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <Kbd keys={['Ctrl', 'K']} />,
}
