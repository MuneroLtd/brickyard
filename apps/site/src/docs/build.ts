// The docs at build time: each published markdown file (docs/sources.ts) parsed with mdast-util-from-markdown,
// its headings given GitHub's ids, and every link between docs rewritten from the
// repository file it names to the site path that shows it. A link the site cannot honour (a missing doc, a missing
// anchor, a repository file that is not a page) is collected, and the build fails
// once, naming each one as file:line link. Run by docs/plugin.ts in Node only; the browser gets the finished trees.
import fs from 'node:fs'
import path from 'node:path'
import type { Definition, Root, RootContent } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { gfmTable } from 'micromark-extension-gfm-table'
import { headingIds, textOf, type DocTree } from './mdast'
import { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES, type DocSource } from './sources'

export interface DocsConfig {
  readonly docs: readonly DocSource[]
  readonly changelog: DocSource
}

const SITE: DocsConfig = { docs: [...GUIDE_SOURCES, ...DOC_SOURCES], changelog: CHANGELOG_SOURCE }

/** The site's own address: a full link to it, which a file read on its own needs, stays on the copy being read. */
const SITE_URL = 'https://brickyard.munero.co.uk/'

export interface BrokenLink {
  /** The markdown file, from the repository root. */
  readonly file: string
  readonly line: number
  /** The link as written. */
  readonly url: string
  readonly reason: string
}

export class BrokenLinksError extends Error {
  constructor(readonly links: readonly BrokenLink[]) {
    super(
      `${links.length} broken link${links.length === 1 ? '' : 's'} in the docs (fix the link or the doc it points at):\n` +
        links.map((l) => `  ${l.file}:${l.line} ${l.url} (${l.reason})`).join('\n'),
    )
    this.name = 'BrokenLinksError'
  }
}

export function parseMarkdown(source: string): Root {
  return fromMarkdown(source, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] })
}

/** Every file the docs are built from, for the dev server and the build to watch. */
export function docFiles(root: string, config: DocsConfig = SITE): string[] {
  return [...config.docs, config.changelog].map((s) => path.join(root, s.file))
}

interface Parsed {
  readonly source: DocSource
  readonly title: string
  readonly root: Root
  readonly anchors: ReadonlySet<string>
  /** The whole file's definitions, for its reference links ([text][label]), wherever in the file they sit. */
  readonly defs: ReadonlyMap<string, Definition>
}

/** The definitions of a tree, for its reference links. */
function definitions(root: Root): Map<string, Definition> {
  const out = new Map<string, Definition>()
  const visit = (nodes: readonly RootContent[]) => {
    for (const n of nodes) {
      if (n.type === 'definition') out.set(n.identifier, n)
      else if ('children' in n) visit(n.children as RootContent[])
    }
  }
  visit(root.children)
  return out
}

/** One file: parsed, ids set from the whole file, the H1 taken as the title. */
function parse(repo: string, source: DocSource): Parsed {
  const full = parseMarkdown(fs.readFileSync(path.join(repo, source.file), 'utf8'))
  for (const [heading, id] of headingIds(full)) heading.data = { ...heading.data, id }
  const h1 = full.children.find((n) => n.type === 'heading' && n.depth === 1)
  const children = full.children.filter((n) => n !== h1)
  const title = h1 ? textOf(h1) : undefined
  if (!title) throw new Error(`${source.file}: a doc on the site needs an H1`)
  const root: Root = { type: 'root', children }
  const anchors = new Set<string>()
  const visit = (nodes: readonly RootContent[]) => {
    for (const n of nodes) {
      if (n.type === 'heading' && n.data?.id) anchors.add(n.data.id)
      if ('children' in n) visit(n.children as RootContent[])
    }
  }
  visit(children)
  return { source, title, root, anchors, defs: definitions(full) }
}

/** A node without its source position (the browser never needs it), its children likewise. */
function strip<T extends RootContent | Root>(node: T): T {
  const { position: _, ...rest } = node as T & { position?: unknown }
  if ('children' in rest) return { ...rest, children: (rest.children as RootContent[]).map((c) => strip(c)) } as T
  return rest as T
}

export function buildDocs(repo: string, config: DocsConfig = SITE): Map<string, DocTree> {
  const sources = [...config.docs, config.changelog]
  const parsed = sources.map((s) => parse(repo, s))
  const byFile = new Map(parsed.map((p) => [p.source.file, p]))
  const index = JSON.parse(fs.readFileSync(path.join(repo, 'index.json'), 'utf8')) as { components: { name: string }[] }
  const components = new Set(index.components.map((c) => c.name))
  const broken: BrokenLink[] = []

  /** Where a link written in `from` goes on the site; null to show its words only; a string reason when it is broken. */
  const resolve = (from: Parsed, url: string): { readonly href: string } | string => {
    if (url.startsWith(SITE_URL)) return { href: `/${url.slice(SITE_URL.length)}` }
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return { href: url }
    const hashAt = url.indexOf('#')
    const file = hashAt < 0 ? url : url.slice(0, hashAt)
    const hash = hashAt < 0 ? '' : decodeURIComponent(url.slice(hashAt + 1))
    if (!file) return from.anchors.has(hash) ? { href: url } : `no heading #${hash} in this doc`
    if (file.startsWith('/')) return 'a site path: link to the markdown file instead, so the link works in the repository too'
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(from.source.file), file))
    const doc = byFile.get(target)
    if (doc) {
      if (!hash) return { href: doc.source.path }
      if (doc.anchors.has(hash)) return { href: `${doc.source.path}#${hash}` }
      return `no heading #${hash} in ${target}`
    }
    const component = /^src\/([A-Za-z]+)\/README\.md$/.exec(target)?.[1]
    if (component && components.has(component)) return hash ? 'an anchor into a component page is not checked: link the page' : { href: `/components/${component.toLowerCase()}/` }
    return fs.existsSync(path.join(repo, target)) ? `${target} is not a page on the site` : `${target} does not exist`
  }

  const rewrite = (from: Parsed, nodes: readonly RootContent[]): RootContent[] =>
    nodes.flatMap((n): RootContent[] => {
      if (n.type === 'definition') return []
      if (n.type === 'link' || n.type === 'linkReference') {
        const url = n.type === 'link' ? n.url : from.defs.get(n.identifier)?.url
        const children = rewrite(from, n.children) as typeof n.children
        const line = n.position?.start.line ?? 0
        if (url === undefined) {
          broken.push({ file: from.source.file, line, url: n.type === 'linkReference' ? `[${n.identifier}]` : '', reason: 'no definition for this reference' })
          return children
        }
        const to = resolve(from, url)
        if (typeof to === 'string') {
          broken.push({ file: from.source.file, line, url, reason: to })
          return children
        }
        return [{ type: 'link', url: to.href, title: n.type === 'link' ? n.title : null, children, position: n.position }]
      }
      if ('children' in n) return [{ ...n, children: rewrite(from, n.children as RootContent[]) } as RootContent]
      return [n]
    })

  const trees = parsed.map((p): [string, DocTree] => {
    const children = rewrite(p, p.root.children)
    const root = strip<Root>({ type: 'root', children })
    const toc = root.children.flatMap((n) => (n.type === 'heading' && n.depth === 2 && n.data?.id ? [{ id: n.data.id, label: textOf(n) }] : []))
    return [p.source.id, { title: p.title, root, toc }]
  })
  if (broken.length) throw new BrokenLinksError(broken)
  return new Map(trees)
}
