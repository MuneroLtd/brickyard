// Split in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Box } from '../../apps/catalog/src/Box'
import { Card } from '../Card/Card'
import { Button } from '../Button/Button'
import { Split } from './Split'

export const states: CatalogueEntry['states'] = [
  { name: 'side at the end', render: ({ testId }) => <Split side={<p>Side</p>} testId={testId}><p>Main</p></Split> },
  {
    name: 'sticky side with a side action',
    render: ({ testId }) => (
      <Split side={<p>Before you send</p>} sideAction={<Button variant="primary">Send for sign-off</Button>} sideSticky sideAs="aside" sideLabel="Sign-off" testId={testId}>
        <p>Main</p>
      </Split>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Split
      side={
        <Card title="Notes">
          <p>Two notes wait for an answer.</p>
        </Card>
      }
      sideAs="aside"
      sideLabel="Notes"
      sideWidth="sm"
      testId={testId}
    >
      <Card title="Article">
        <p>
          The main part takes the rest of the
          width. The notes move under it when
          it would have less than half.
        </p>
      </Card>
    </Split>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-2)' }}>
      <Box height="6rem">Main</Box>
      <Box height="6rem">Side</Box>
    </div>
  ),
}
