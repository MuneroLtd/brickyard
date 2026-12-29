// @vitest-environment node
// The docs are parsed from the repository's markdown, links between docs point at
// site paths, and a link to a missing doc or anchor fails the build naming the file, the line and the link.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Root, RootContent } from 'mdast'
import { afterEach, describe, expect, it } from 'vitest'
import { buildDocs, BrokenLinksError, type DocsConfig } from './build'
import { textOf, type DocTree } from './mdast'
import { docsPlugin } from './plugin'
import { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES } from './sources'

const repo = path.resolve(import.meta.dirname, '../../../..')

function nodes(root: Root): RootContent[] {
  const out: RootContent[] = []
  const walk = (list: readonly RootContent[]) => {
    for (const n of list) {
      out.push(n)
      if ('children' in n) walk(n.children as RootContent[])
    }
  }
  walk(root.children)
  return out
}
const links = (doc: DocTree) => nodes(doc.root).flatMap((n) => (n.type === 'link' ? [n.url] : []))

describe('the docs, built from the repository', () => {
  const docs = buildDocs(repo)

  it('builds every doc and the changelog, each with its title', () => {
    expect([...docs.keys()]).toEqual([...GUIDE_SOURCES, ...DOC_SOURCES, CHANGELOG_SOURCE].map((d) => d.id))
    expect(docs.get('theming')?.title).toBe('Theming Brickyard')
    expect(docs.get('overview')?.title).toBe('How Brickyard is built')
    expect(docs.get('contributing')?.title).toBe('Contributing to Brickyard')
    expect(docs.get('changelog')?.title).toBe('Changelog')
  })

  it('publishes the overview whole, in its order, with no private address', () => {
    const h2 = nodes(docs.get('overview')?.root ?? { type: 'root', children: [] }).flatMap((n) => (n.type === 'heading' && n.depth === 2 ? [textOf(n)] : []))
    expect(h2).toEqual(['How components are built', 'Next.js and server components', 'Accessibility: WCAG 2.2 AAA', 'AI-native testability', 'The visual audit for apps'])
    const text = textOf(docs.get('overview')?.root ?? { type: 'root', children: [] })
    expect(text).not.toMatch(/\b(?:10|127)\.\d+\.\d+\.\d+\b|\b192\.168\.|\/home\/|\/opt\//)
  })

  it('points every link between docs at a site path and an anchor that exists there', () => {
    const anchors = new Map([...docs].map(([id, d]) => [[...GUIDE_SOURCES, ...DOC_SOURCES, CHANGELOG_SOURCE].find((s) => s.id === id)?.path, new Set(nodes(d.root).flatMap((n) => (n.type === 'heading' && n.data?.id ? [n.data.id] : [])))]))
    // A link within a doc (#an-anchor) is read as a link to that doc.
    const local = [...docs].flatMap(([id, d]) => links(d).map((u) => (u.startsWith('#') ? `${[...GUIDE_SOURCES, ...DOC_SOURCES, CHANGELOG_SOURCE].find((s) => s.id === id)?.path}${u}` : u))).filter((u) => !/^[a-z]+:/i.test(u))
    expect(local.length).toBeGreaterThan(0)
    for (const url of local) {
      expect(url, url).not.toMatch(/\.md(?:#|$)/)
      const [p = '', hash] = url.split('#')
      // The catalogue is served beside the site, and the accessibility page is a page of its own (routes.tsx).
      if (p.startsWith('/components/') || p === '/llms.txt' || p === '/catalogue/' || p === '/accessibility/') continue
      expect(anchors.has(p), url).toBe(true)
      if (hash) expect(anchors.get(p)?.has(hash), url).toBe(true)
    }
    expect(links(docs.get('theming') as DocTree)).toContain('/docs/principles/')
    expect(links(docs.get('overview') as DocTree)).toContain('/docs/inventory/')
  })

  it('gives every heading its GitHub id and lists the H2s for the on-this-page list', () => {
    const theming = docs.get('theming') as DocTree
    for (const n of nodes(theming.root)) if (n.type === 'heading') expect(n.data?.id).toMatch(/^[\p{L}\p{N}_-]+$/u)
    expect(theming.toc.length).toBeGreaterThan(1)
    expect(theming.toc[0]).toEqual({ id: expect.any(String), label: expect.any(String) })
  })

  it('ships no source positions to the browser', () => {
    expect(JSON.stringify([...docs.values()])).not.toContain('"position"')
  })
})

describe('a broken link fails the build', () => {
  let dir = ''
  afterEach(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  })

  function fixture(files: Record<string, string>): DocsConfig {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brickyard-docs-'))
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
      fs.writeFileSync(path.join(dir, file), text)
    }
    return {
      docs: [
        { id: 'a', path: '/docs/a/', file: 'docs/A.md', label: 'A', about: 'A.' },
        { id: 'b', path: '/docs/b/', file: 'docs/B.md', label: 'B', about: 'B.' },
      ],
      changelog: { id: 'changelog', path: '/changelog/', file: 'CHANGELOG.md', label: 'Changelog', about: 'C.' },
    }
  }
  const base = {
    'index.json': JSON.stringify({ components: [{ name: 'Tag' }] }),
    'src/Tag/README.md': '# Tag\n',
    'CHANGELOG.md': '# Changelog\n\n## 1.0.0\n',
    'docs/B.md': '# B\n\n## Public\n\nText.\n',
  }

  it('builds when every link resolves, rewriting each to its site path', () => {
    const config = fixture({
      ...base,
      'docs/A.md': '# A\n\n## Here\n\n[b](B.md#public), [log](../CHANGELOG.md#100), [self](#here), [tag](../src/Tag/README.md), [x](https://example.com), [own](https://brickyard.munero.co.uk/components/index.json).\n',
    })
    const a = buildDocs(dir, config).get('a') as DocTree
    expect(links(a)).toEqual(['/docs/b/#public', '/changelog/#100', '#here', '/components/tag/', 'https://example.com', '/components/index.json'])
  })

  it('names the file, the line and the link for a missing doc, a missing anchor and a file that is not a page', () => {
    const config = fixture({
      ...base,
      'docs/A.md': '# A\n\nIntro.\n\n[gone](GONE.md)\n\n[no anchor](B.md#nowhere) and [own](#missing)\n\n[private](B.md#private) [script](../scripts/x.mjs)\n',
    })
    let error: unknown
    try {
      buildDocs(dir, config)
    } catch (e) {
      error = e
    }
    expect(error).toBeInstanceOf(BrokenLinksError)
    const message = (error as Error).message
    expect(message).toContain('docs/A.md:5 GONE.md')
    expect(message).toContain('docs/A.md:7 B.md#nowhere')
    expect(message).toContain('docs/A.md:7 #missing')
    expect(message).toContain('docs/A.md:9 B.md#private')
    expect(message).toContain('docs/A.md:9 ../scripts/x.mjs')
    expect((error as BrokenLinksError).links).toHaveLength(5)
  })

  it('fails when a published doc has no H1 to title its page', () => {
    const config = fixture({ ...base, 'docs/A.md': '# A\n', 'docs/B.md': '## Public\n\nText.\n' })
    expect(() => buildDocs(dir, config)).toThrow(/docs\/B\.md: a doc on the site needs an H1/)
  })

  it('stops the Vite build through the plugin, with the same message', () => {
    const config = fixture({ ...base, 'docs/A.md': '# A\n\n[gone](GONE.md)\n' })
    const plugin = docsPlugin(dir, config)
    const context = {
      error: (message: string) => {
        throw new Error(message)
      },
      addWatchFile: () => undefined,
    }
    const configResolved = plugin.configResolved as unknown as (config: { command: string }) => void
    const buildStart = plugin.buildStart as unknown as (this: typeof context) => void
    configResolved({ command: 'build' })
    expect(() => buildStart.call(context)).toThrow(/docs\/A\.md:3 GONE\.md/)
  })
})
