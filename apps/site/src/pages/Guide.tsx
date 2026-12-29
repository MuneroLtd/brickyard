// A guide with something live at its top (/testing/): the words come from its markdown file
// (docs/TESTING.md), so the page, its markdown twin and the search index say the same. Each
// section puts its words beside what proves them, its code and tables, and stacks them where there is no room for two
// columns. From 840 px its contents sit in a column beside it; below that they are folded under the live part.
import type { ReactNode } from 'react'
import type { RootContent } from 'mdast'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { CopyPage } from '../CopyPage'
import { type DocTree, textOf } from '../docs/mdast'
import { Markdown } from '../markdown'
import { OnThisPage } from '../OnThisPage'
import { DOCS_BACK, DocsSide } from './DocsSide'
import styles from './Guide.module.css'
import { FoldedContents, SidePage } from './SidePage'

export interface GuidePageProps {
  /** The page's built markdown. */
  readonly doc: DocTree
  /** The page's markdown twin (<route>index.md), for Copy page. */
  readonly markdown: string
}

interface Section {
  readonly id: string
  readonly title: string
  /** The H2 and everything up to the next. */
  readonly nodes: readonly RootContent[]
}

const isProof = (n: RootContent) => n.type === 'code' || n.type === 'table'

/** What stands before the first H2, then each H2 with what follows it. */
export function split(doc: DocTree): { readonly intro: readonly RootContent[]; readonly sections: readonly Section[] } {
  const starts = doc.root.children.flatMap((n, i) => (n.type === 'heading' && n.depth === 2 ? [i] : []))
  const sections = starts.map((at, i): Section => {
    const nodes = doc.root.children.slice(at, starts[i + 1])
    const [head] = nodes
    return { id: head?.type === 'heading' ? (head.data?.id ?? '') : '', title: head ? textOf(head) : '', nodes }
  })
  return { intro: doc.root.children.slice(0, starts[0]), sections }
}

export const Words = ({ nodes }: { readonly nodes: readonly RootContent[] }) => <Markdown root={{ type: 'root', children: [...nodes] }} />

export function Guide({
  id,
  doc,
  markdown,
  path,
  live,
  shown = {},
  testId,
}: GuidePageProps & {
  /** Its id in the list of docs (docs-list.ts). */
  readonly id: string
  readonly path: string
  readonly live: ReactNode
  /** By section id: something live shown before the section's code and tables. */
  readonly shown?: Readonly<Record<string, ReactNode>>
  /** The first part of the page's test IDs. */
  readonly testId: string
}) {
  const { intro, sections } = split(doc)
  return (
    <SidePage side={<DocsSide current={id}><OnThisPage items={doc.toc} isQuiet testId={`${testId}.toc`} /></DocsSide>} testId={`${testId}.layout`}>
        <div className={styles.main}>
          <div className={`${styles.head} ${styles.title}`}>
            <PageHeader
              title={doc.title}
              back={DOCS_BACK}
              actions={
                <div className={styles.copy}>
                  <CopyPage text={markdown} href={`${path}index.md`} testId={`${testId}.copy-page`} />
                </div>
              }
              testId={`${testId}.header`}
            />
            <Prose size="lg">
              <Words nodes={intro} />
            </Prose>
          </div>
          {live}
          <FoldedContents items={doc.toc} testId={`${testId}.contents`} />
          {sections.map(({ id: at, nodes }) => (
            <section key={at} aria-labelledby={at} className={styles.section}>
              <Prose>
                <Words nodes={nodes.filter((n) => !isProof(n))} />
              </Prose>
              {nodes.some(isProof) || shown[at] ? (
                <div className={styles.proof}>
                  {shown[at]}
                  <Prose>
                    <Words nodes={nodes.filter(isProof)} />
                  </Prose>
                </div>
              ) : null}
            </section>
          ))}
        </div>
    </SidePage>
  )
}
