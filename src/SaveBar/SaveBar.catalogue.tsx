// SaveBar in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { useState } from 'react'
import type { CatalogueEntry } from '../component-index'
import { SaveBar } from './SaveBar'

const nothing = () => undefined

/** Just saved: the save it was drawn with has ended, which is what makes it say so. */
function Saved({ testId }: { readonly testId?: string | undefined }) {
  const [isPending, setPending] = useState(true)
  if (isPending) setTimeout(() => setPending(false))
  return <SaveBar unsaved={isPending ? ['Shop name'] : []} isPending={isPending} onSave={nothing} onDiscard={nothing} testId={testId} />
}

export const states: CatalogueEntry['states'] = [
  { name: 'something to save', render: ({ testId }) => <SaveBar unsaved={['Shop name', 'Opening hours']} onSave={nothing} onDiscard={nothing} testId={testId} /> },
  { name: 'more than two changes', render: ({ testId }) => <SaveBar unsaved={['Shop name', 'Opening hours', 'Phone', 'Address', 'Logo']} onSave={nothing} onDiscard={nothing} testId={testId} /> },
  { name: 'saving', render: ({ testId }) => <SaveBar unsaved={['Shop name']} isPending onSave={nothing} onDiscard={nothing} testId={testId} /> },
  { name: 'failed', render: ({ testId }) => <SaveBar unsaved={['Shop name']} error="Not saved: the server did not answer." onSave={nothing} onDiscard={nothing} testId={testId} /> },
  { name: 'saved', render: ({ testId }) => <Saved testId={testId} /> },
  { name: 'nothing to save', render: ({ testId }) => <SaveBar unsaved={[]} onSave={nothing} onDiscard={nothing} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <SaveBar
      unsaved={['Shop name', 'Opening hours']}
      form="settings"
      onDiscard={() => undefined}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <SaveBar unsaved={['Shop name']} onSave={nothing} onDiscard={nothing} />,
}
