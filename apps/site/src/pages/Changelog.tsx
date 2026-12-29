// The changelog (/changelog/): CHANGELOG.md as the build made it (docs/build.ts), newest first as written, each release
// under its own heading; beside it from 600 px the list of releases, each a link to its heading. Each dated release
// opens with one line of what it touched (from the build's virtual:brickyard/release-summaries): the
// components, each a link to its page with a New or Updated Tag, or "No component changed" and its bullets' bold leads
// as plain text. Its notes follow unchanged.
import type { ReactNode } from 'react'
import type { Root, RootContent } from 'mdast'
import { Link } from '@munero/brickyard/Link'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import summaries, { type ReleaseSummary } from 'virtual:brickyard/release-summaries'
import { Md } from '../../../copy'
import type { DocTree } from '../docs/mdast'
import { Markdown } from '../markdown'
import { RecentTag } from '../RecentTag'
import { slug } from '../routes'
import { DocLayout, SideList } from './DocLayout'
import { DOCS_BACK, DocsSide } from './DocsSide'
import styles from './Changelog.module.css'

function Summary({ summary }: { readonly summary: ReleaseSummary }) {
  if (summary.components.length === 0) {
    return (
      <p className={styles.none} data-testid="changelog.summary">
        No component changed
        {summary.leads.map((lead) => (
          <span key={lead}>
            {' · '}
            <Md text={lead} />
          </span>
        ))}
      </p>
    )
  }
  return (
    <ul className={styles.components} data-testid="changelog.summary">
      {summary.components.map((c) => (
        <li key={c.name}>
          <Link href={`/components/${slug(c.name)}/`}>
            {c.name} <span className="by-visually-hidden">component</span>
          </Link>{' '}
          <RecentTag label={c.label} />
        </li>
      ))}
    </ul>
  )
}

/** The tree cut at each H2, so a release's summary goes between its heading and its notes. */
function sections(root: Root): { readonly id: string | undefined; readonly nodes: RootContent[] }[] {
  const out: { id: string | undefined; nodes: RootContent[] }[] = [{ id: undefined, nodes: [] }]
  for (const node of root.children) {
    if (node.type === 'heading' && node.depth === 2) out.push({ id: node.data?.id, nodes: [] })
    out.at(-1)?.nodes.push(node)
  }
  return out
}

export function Changelog({ doc }: { readonly doc: DocTree }) {
  // "0.9.2 (2026-12-03)" lists as 0.9.2; "Unreleased" as itself.
  const releases = doc.toc.map((r) => ({ id: r.id, label: r.label.split(' ')[0] ?? r.label, href: `#${r.id}` }))
  const body: ReactNode[] = sections(doc.root).map(({ id, nodes }, i) => {
    const [heading, ...notes] = nodes
    const summary = id === undefined ? undefined : summaries[id]
    if (!heading || !summary) return <Markdown key={i} root={{ type: 'root', children: nodes }} />
    return [<Markdown key={`${i}h`} root={{ type: 'root', children: [heading] }} />, <Summary key={`${i}s`} summary={summary} />, <Markdown key={`${i}n`} root={{ type: 'root', children: notes }} />]
  })
  return (
    <DocLayout area="changelog" side={<DocsSide current="changelog"><SideList label="Releases" items={releases} isQuiet testId="changelog.side" /></DocsSide>}>
      <PageHeader title={doc.title} back={DOCS_BACK} testId="changelog.header" />
      <Prose size="lg" as="article">
        {body}
      </Prose>
    </DocLayout>
  )
}
