// JsonView in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { JsonView } from './JsonView'

const ORDER = {
  id: 1042,
  paid: true,
  note: null,
  customer: { name: 'Mira Okafor', city: 'Leeds' },
  items: [{ name: 'Mug', price: 12.5 }],
}
const LONG = 'The parcel was left with a neighbour. '.repeat(320)

export const states: CatalogueEntry['states'] = [
  { name: 'one level open', render: ({ testId }) => <JsonView label="Order" value={ORDER} testId={testId} /> },
  { name: 'every level folded', render: ({ testId }) => <JsonView label="Order" value={ORDER} defaultOpenLevels={0} testId={testId} /> },
  { name: 'markup and unusual names, drawn as text', render: ({ testId }) => <JsonView label="Message" value={{ '<b>name</b>': '<script>alert(1)</script>', 'two\nlines': 'a\tb', '': '' }} testId={testId} /> },
  { name: 'a long text, folded', render: ({ testId }) => <JsonView label="Message" value={{ body: LONG }} testId={testId} /> },
  { name: 'a long list, folded into ranges', render: ({ testId }) => <JsonView label="Readings" value={{ readings: Array.from({ length: 450 }, (_, i) => i * 60) }} testId={testId} /> },
  { name: 'a single value', render: ({ testId }) => <JsonView label="Answer" value="done" testId={testId} /> },
  { name: 'an empty list', render: ({ testId }) => <JsonView label="Answer" value={[]} testId={testId} /> },
  {
    name: 'many levels in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '18rem' }}>
        <JsonView label="Address" value={{ shop: { address: { street: { name: 'A-street-name-with-no-place-to-break-it' } } } }} defaultOpenLevels={4} testId={testId} />
      </div>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <JsonView
      label="Order"
      value={{
        id: 1042,
        paid: true,
        customer: {
          name: 'Mira Okafor',
          city: 'Leeds',
        },
        items: [{ name: 'Mug' }],
      }}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <JsonView label="Order" value={{ id: 1042, paid: true, items: ['Mug'] }} />,
}
