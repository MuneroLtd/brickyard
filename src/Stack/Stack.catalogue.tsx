// Stack in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Box } from '../../apps/catalog/src/Box'
import { Card } from '../Card/Card'
import { Row, RowList } from '../RowList/RowList'
import { Stack } from './Stack'

export const states: CatalogueEntry['states'] = [
  { name: 'gap 2', render: ({ testId }) => <Stack gap="2" testId={testId}><p>One</p><p>Two</p></Stack> },
  { name: 'as a named section', render: ({ testId }) => <Stack as="section" label="Recent" testId={testId}><p>One</p></Stack> },
  {
    name: 'paragraphs and a list in a padded Card, one gap between them',
    render: ({ testId }) => (
      <Card title="Imports" headingId="catalogue-stack-card">
        <Stack testId={testId}>
          <p>Two imports ran this morning.</p>
          <RowList labelledBy="catalogue-stack-card">
            <Row id="customers" title="Customers" meta="2,410 rows" />
            <Row id="suppliers" title="Suppliers" meta="96 rows" />
          </RowList>
          <p>The next one starts at 18:00 UTC.</p>
        </Stack>
      </Card>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Stack gap="4" testId={testId}>
      <Card title="Next delivery">
        <p>Thursday, before noon.</p>
      </Card>
      <Card title="This week">
        <p>Three orders to pack.</p>
      </Card>
    </Stack>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <Stack gap="2">
      <Box />
      <Box />
      <Box />
    </Stack>
  ),
}
