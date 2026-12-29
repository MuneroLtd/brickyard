// The site's search index, built at build time: the build writes it to /search.json (vite.config.ts) and the dev server
// answers that path with it. Components with their family, summary and other names from index.json, and the H2 and H3 headings of
// every guide and doc on the site (docs/sources.ts, so one added there is searched too), read from the trees the
// docs build makes (docs/build.ts): the same heading ids the doc page shows, so a result always lands on a heading
// that exists. Runs in Node only: the browser fetches the result (search.ts).
import path from 'node:path'
import type { Root, RootContent } from 'mdast'
import index from '@munero/brickyard/index.json'
import { buildDocs } from '../docs/build'
import { textOf } from '../docs/mdast'
import { DOC_SOURCES, GUIDE_SOURCES } from '../docs/sources'
import type { SearchEntry } from './search'

export interface SearchComponent {
  readonly name: string
  readonly family: string
  readonly summary: string
  readonly aliases: readonly string[]
}

export interface SearchDoc {
  /** The doc's id (docs/sources.ts): each entry's id starts with it. */
  readonly id: string
  /** The doc's site path, with a slash at each end: /docs/<id>/, or a guide's /<id>/. */
  readonly path: string
  readonly label: string
  /** The doc's built tree: each heading carries its id (heading.data.id), as docs/build.ts gives it. */
  readonly root: Root
}

const slug = (name: string) => name.toLowerCase()

/** The headings of a tree, in order, at any depth. */
function headings(nodes: readonly RootContent[]): Extract<RootContent, { type: 'heading' }>[] {
  return nodes.flatMap((n) => (n.type === 'heading' ? [n] : 'children' in n ? headings(n.children as RootContent[]) : []))
}

/** The index: every component, then each doc's H2 and H3 headings with the ids the doc page gives them. */
export function buildSearchIndex(components: readonly SearchComponent[], docs: readonly SearchDoc[]): SearchEntry[] {
  const entries: SearchEntry[] = components.map((c) => ({
    id: `component-${slug(c.name)}`,
    kind: 'component',
    title: c.name,
    meta: `Component · ${c.family}`,
    text: c.summary,
    aliases: c.aliases,
    href: `/components/${slug(c.name)}/`,
  }))
  for (const doc of docs) {
    for (const heading of headings(doc.root.children)) {
      const id = heading.data?.id
      if ((heading.depth !== 2 && heading.depth !== 3) || !id) continue
      entries.push({ id: `${doc.id}-${id}`, kind: 'heading', title: textOf(heading), meta: `Docs · ${doc.label}`, text: '', href: `${doc.path}#${id}` })
    }
  }
  return entries
}

/** The site's index, as /search.json holds it. */
export function siteSearchIndex(): Promise<SearchEntry[]> {
  const trees = buildDocs(path.resolve(import.meta.dirname, '../../../..'))
  const docs = [...GUIDE_SOURCES, ...DOC_SOURCES].map((d): SearchDoc => {
    const tree = trees.get(d.id)
    if (!tree) throw new Error(`the docs build made no tree for "${d.id}" (docs/sources.ts)`)
    return { id: d.id, path: d.path, label: d.label, root: tree.root }
  })
  return Promise.resolve(buildSearchIndex(index.components, docs))
}
