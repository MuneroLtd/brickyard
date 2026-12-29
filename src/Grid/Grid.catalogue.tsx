// Grid in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Box } from '../../apps/catalog/src/Box'
import { Card } from '../Card/Card'
import { Grid, GridItem } from './Grid'

export const states: CatalogueEntry['states'] = [
  { name: 'spans', render: ({ testId }) => <Grid testId={testId}><GridItem span={{ compact: 4, medium: 8, expanded: 8 }}><p>Main</p></GridItem><GridItem span={{ compact: 4, medium: 8, expanded: 4 }}><p>Side</p></GridItem></Grid> },
  { name: 'auto-fit', render: ({ testId }) => <Grid minItemWidth="sm" testId={testId}><GridItem><p>A</p></GridItem><GridItem><p>B</p></GridItem></Grid> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Grid
      minItemWidth="sm"
      gap="4"
      testId={testId}
    >
      <Card title="Orders">
        <p>12 to pack.</p>
      </Card>
      <Card title="Deliveries">
        <p>Two today.</p>
      </Card>
      <Card title="Returns">
        <p>One to check.</p>
      </Card>
      <Card title="Invoices">
        <p>All paid.</p>
      </Card>
    </Grid>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }}>
      <Box height="2.5rem" />
      <Box height="2.5rem" />
      <Box height="2.5rem" />
      <Box height="2.5rem" />
      <Box height="2.5rem" />
      <Box height="2.5rem" />
    </div>
  ),
}
