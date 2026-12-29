// Container in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Box } from '../../apps/catalog/src/Box'
import { Card } from '../Card/Card'
import { Container } from './Container'

export const states: CatalogueEntry['states'] = [{ name: 'text width', render: ({ testId }) => <Container width="text" testId={testId}><p>A readable measure.</p></Container> }]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Container
      width="text"
      testId={testId}
    >
      <Card title="In a container">
        <p>
          It keeps lines short enough to read
          and stays in the middle of a wide
          window. Its gutters keep the content
          off the edge of a narrow one.
        </p>
      </Card>
    </Container>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div style={{ borderInline: 'var(--border-width-1) dashed var(--border-control)', paddingInline: '18%' }}>
      <Box height="6rem">Content</Box>
    </div>
  ),
}
