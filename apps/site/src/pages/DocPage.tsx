// One doc (/docs/<doc>/): the tree the build made from its markdown (docs/build.ts), rendered on the server and hydrated
// from the same tree. The doc's H1 (or its title in docs/sources.ts) is the page heading, with Copy page (its markdown
// twin) as its action, then the article; beside it from 840 px the list of docs and its contents, and below that its
// contents folded under the heading and a back link to Docs.
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { CopyPage } from '../CopyPage'
import type { DocTree } from '../docs/mdast'
import { Markdown } from '../markdown'
import { OnThisPage } from '../OnThisPage'
import { DocLayout } from './DocLayout'
import { DOCS_BACK, DocsSide } from './DocsSide'
import { FoldedContents } from './SidePage'

export function DocPage({ id, doc, markdown }: { readonly id: string; readonly doc: DocTree; readonly markdown: string }) {
  const hasContents = doc.toc.length > 1
  return (
    <DocLayout
      area="doc"
      side={
        <DocsSide current={id}>
          {hasContents ? <OnThisPage items={doc.toc} isQuiet testId="doc.toc" /> : null}
        </DocsSide>
      }
    >
      <PageHeader
        title={doc.title}
        back={DOCS_BACK}
        actions={<CopyPage text={markdown} href={`/docs/${id}/index.md`} testId="doc.copy-page" />}
        testId="doc.header"
      />
      {hasContents ? <FoldedContents items={doc.toc} testId="doc.contents" /> : null}
      <Prose size="lg" as="article">
        <Markdown root={doc.root} />
      </Prose>
    </DocLayout>
  )
}
