// KeyValue in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Card } from '../Card/Card'
import { KeyValue } from './KeyValue'

const FACTS = [
  { id: 'model', label: 'Model', value: 'RX-8 Pro' },
  { id: 'firmware', label: 'Firmware', value: '4.12.0' },
]

export const states: CatalogueEntry['states'] = [
  { name: 'grid, one value missing', render: ({ testId }) => <KeyValue items={[{ id: 'duration', label: 'Duration', value: '3 min 41 s' }, { id: 'views', label: 'Views', value: null }]} testId={testId} /> },
  {
    name: 'grid in four columns (columns={4})',
    render: ({ testId }) => (
      <KeyValue
        columns={4}
        items={[
          { id: 'model', label: 'Model', value: 'RX-8 Pro' },
          { id: 'serial', label: 'Serial', value: 'A7-30-1142' },
          { id: 'firmware', label: 'Firmware', value: '4.12.0' },
          { id: 'location', label: 'Location', value: null },
        ]}
        testId={testId}
      />
    ),
  },
  { name: 'figures', render: ({ testId }) => <KeyValue size="figure" items={[{ id: 'visitors', label: 'Visitors today', value: '1,284' }, { id: 'signups', label: 'Sign-ups', value: '37' }]} testId={testId} /> },
  { name: 'an item with its own missing words', render: ({ testId }) => <KeyValue items={[{ id: 'last-sign-in', label: 'Last sign-in', value: null, missingText: 'Never signed in' }, { id: 'role', label: 'Role', value: 'Editor' }]} testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <KeyValue items={[]} testId={testId} /> },
  {
    name: 'in a padded Card: the words start under its title',
    render: ({ testId }) => (
      <Card title="Receiver">
        <KeyValue layout="rows" items={FACTS} testId={testId} />
      </Card>
    ),
  },
  {
    name: 'in a parent as wide as its content',
    render: ({ testId }) => (
      <div style={{ display: 'inline-block' }}>
        <KeyValue items={FACTS} testId={testId} />
      </div>
    ),
  },
  {
    name: 'long labels and values in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '14rem' }}>
        <KeyValue
          layout="rows"
          items={[
            { id: 'checksum', label: 'Checksum of the last file received', value: '9f86d081884c7d659a2feaa0c55ad015' },
            { id: 'contact', label: 'Contact', value: 'Northern distribution centre' },
          ]}
          testId={testId}
        />
      </div>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <KeyValue
      items={[
        {
          id: 'duration',
          label: 'Duration',
          value: '3 min 41 s',
        },
        {
          id: 'size',
          label: 'Picture size',
          value: '1920 × 1080',
        },
        {
          id: 'published',
          label: 'Published',
          value: '12 March',
        },
        {
          id: 'views',
          label: 'Views (48 h)',
          value: null,
        },
      ]}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <KeyValue items={[{ id: 'model', label: 'Model', value: 'RX-8' }, { id: 'site', label: 'Site', value: 'North' }]} />,
}
