// The docs index (/docs/): every page of the Docs section, in its two groups (docs-list.ts).
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Stack } from '@munero/brickyard/Stack'
import { DOC_GROUPS } from '../docs-list'
import { DocsSide } from './DocsSide'
import { SidePage } from './SidePage'

export function DocsIndex() {
  return (
    <SidePage side={<DocsSide />} testId="docs.layout">
        <Stack gap="section">
          <PageHeader title="Docs" testId="docs.header" />
          {DOC_GROUPS.map((group) => (
            <section key={group.id} aria-labelledby={group.id}>
              <Stack gap="4">
                <Prose>
                  <h2 id={group.id}>{group.label}</h2>
                </Prose>
                <RowList label={group.label} testId="docs.list">
                  {group.pages.map((d) => (
                    <Row key={d.id} id={d.id} title={d.label} href={d.href} testId="docs.list.row">
                      {d.about}
                    </Row>
                  ))}
                </RowList>
              </Stack>
            </section>
          ))}
        </Stack>
    </SidePage>
  )
}
