// TagGroup in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { useRef, useState } from 'react'
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { TagGroup, type TagGroupItem } from './TagGroup'

const FILTERS: readonly TagGroupItem[] = [
  { id: 'status:open', label: 'Status: open' },
  { id: 'author:sam', label: 'Author: Sam' },
]

/** Remove both tags: focus moves to Filter, and the group renders nothing (emptyText={null}). */
function FocusFilterWhenEmptied({ testId }: { readonly testId: string | undefined }) {
  const [items, setItems] = useState(FILTERS)
  const filter = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Button ref={filter} onPress={() => setItems(FILTERS)}>
        Filter
      </Button>
      <TagGroup
        label="Active filters"
        items={items}
        onRemove={(ids) => setItems((cur) => cur.filter((i) => !ids.includes(i.id)))}
        focusWhenEmpty={filter}
        emptyText={null}
        testId={testId}
      />
    </>
  )
}

export const states: CatalogueEntry['states'] = [
  { name: 'removable', render: ({ testId }) => <TagGroup label="Active filters" items={FILTERS} onRemove={() => undefined} testId={testId} /> },
  { name: 'static', render: ({ testId }) => <TagGroup label="Topics" items={[{ id: 'design', label: 'design' }]} testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <TagGroup label="Active filters" items={[]} onRemove={() => undefined} emptyText="No filters." testId={testId} /> },
  { name: 'focus moves to Filter when emptied, then nothing renders', render: ({ testId }) => <FocusFilterWhenEmptied testId={testId} /> },
]

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <TagGroup label="Filters" items={[{ id: 'open', label: 'Open' }]} onRemove={() => undefined} />,
}
