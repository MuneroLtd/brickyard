// The examples index (/examples/): each whole screen, with what it shows (examples.ts).
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Stack } from '@munero/brickyard/Stack'
import { EXAMPLES, examplePath } from '../examples'
import { ExamplesSide } from './Example'
import { SidePage } from './SidePage'

export function ExamplesIndex() {
  return (
    <SidePage side={<ExamplesSide />} testId="examples.layout">
        <Stack gap="section">
          <Stack gap="4">
            <PageHeader title="Examples" testId="examples.header" />
            <Prose size="lg">
              <p>Whole screens made of Brickyard components. Every one works: press things.</p>
            </Prose>
          </Stack>
          <RowList label="Examples" testId="examples.list">
            {EXAMPLES.map((e) => (
              <Row key={e.id} id={e.id} title={e.label} href={examplePath(e.id)} testId="examples.list.row">
                {e.about}
              </Row>
            ))}
          </RowList>
        </Stack>
    </SidePage>
  )
}
