// @vitest-environment node
// The site's search index, built at build time over component names and summaries (index.json)
// and the headings of every doc on the site, and the search over it. "Tag" and "focus" find their pages.
import { describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import { parseMarkdown } from '../docs/build'
import { headingIds } from '../docs/mdast'
import { buildSearchIndex, siteSearchIndex } from './build'
import { countMessage, type SearchEntry, searchSite } from './search'

const DOC = '# Guide\n\nIntro.\n\n## Focus rings\n\nText.\n\n### Keyboard focus order\n\n#### Too deep\n\n## Focus rings\n'

/** A doc as the docs build hands it over: parsed, each heading given its id (docs/build.ts). */
function guide() {
  const root = parseMarkdown(DOC)
  for (const [heading, id] of headingIds(root)) heading.data = { ...heading.data, id }
  return { id: 'guide', path: '/docs/guide/', label: 'Guide', root }
}

describe('buildSearchIndex', () => {
  const entries = buildSearchIndex(
    [
      { name: 'Tag', family: 'Labels', summary: 'A short fact, as a `chip`.', aliases: ['badge'] },
      { name: 'TagGroup', family: 'Labels', summary: 'Tags the user can remove.', aliases: ['chips'] },
      { name: 'Button', family: 'Actions', summary: 'Does something; keeps focus visible.', aliases: ['submit'] },
    ],
    [guide()],
  )

  it('has one entry per component, linking its page, with its family and its summary in plain text', () => {
    expect(entries.filter((e) => e.kind === 'component')).toEqual([
      { id: 'component-tag', kind: 'component', title: 'Tag', meta: 'Component · Labels', text: 'A short fact, as a `chip`.', aliases: ['badge'], href: '/components/tag/' },
      { id: 'component-taggroup', kind: 'component', title: 'TagGroup', meta: 'Component · Labels', text: 'Tags the user can remove.', aliases: ['chips'], href: '/components/taggroup/' },
      { id: 'component-button', kind: 'component', title: 'Button', meta: 'Component · Actions', text: 'Does something; keeps focus visible.', aliases: ['submit'], href: '/components/button/' },
    ])
  })

  it('has one entry per H2 and H3 of each doc, linking the heading by the id the page gives it; not the H1, not deeper', () => {
    expect(entries.filter((e) => e.kind === 'heading')).toEqual([
      { id: 'guide-focus-rings', kind: 'heading', title: 'Focus rings', meta: 'Docs · Guide', text: '', href: '/docs/guide/#focus-rings' },
      { id: 'guide-keyboard-focus-order', kind: 'heading', title: 'Keyboard focus order', meta: 'Docs · Guide', text: '', href: '/docs/guide/#keyboard-focus-order' },
      { id: 'guide-focus-rings-1', kind: 'heading', title: 'Focus rings', meta: 'Docs · Guide', text: '', href: '/docs/guide/#focus-rings-1' },
    ])
  })
})

describe('searchSite', () => {
  const entries = buildSearchIndex(
    [
      { name: 'Button', family: 'Actions', summary: 'Does something; keeps focus visible.', aliases: ['submit'] },
      { name: 'TagGroup', family: 'Labels', summary: 'Tags the user can remove.', aliases: ['chips'] },
      { name: 'Tag', family: 'Labels', summary: 'A short fact.', aliases: ['badge', 'label'] },
      { name: 'Notice', family: 'Feedback', summary: 'A sentence, not a tag.', aliases: ['alert'] },
    ],
    [guide()],
  )
  const titles = (q: string) => searchSite(entries, q).map((e: SearchEntry) => e.title)

  it('finds nothing for an empty or blank query', () => {
    expect(searchSite(entries, '')).toEqual([])
    expect(searchSite(entries, '   ')).toEqual([])
  })

  it('puts the exact name first, then names that start with the query, then names that hold it, then summaries', () => {
    expect(titles('tag')).toEqual(['Tag', 'TagGroup', 'Notice'])
    expect(titles('TAG ')).toEqual(['Tag', 'TagGroup', 'Notice'])
  })

  it('finds components by their summary and docs by their headings, components first, each ranked by its title', () => {
    expect(titles('focus')).toEqual(['Button', 'Focus rings', 'Focus rings', 'Keyboard focus order'])
  })

  it('finds a component by another name, after those found by name, and says which name it was', () => {
    expect(searchSite(entries, 'badge').map((e) => [e.title, e.also])).toEqual([['Tag', 'badge']])
    expect(searchSite(entries, 'tag').every((e) => e.also === undefined)).toBe(true)
  })

  it('puts what does the job of something missing after the matches and before the headings', () => {
    expect(searchSite(entries, 'focus', ['Notice']).map((e) => e.title)).toEqual(['Button', 'Notice', 'Focus rings', 'Focus rings', 'Keyboard focus order'])
  })

  it('needs every word of the query, in any order, in the same entry', () => {
    expect(titles('focus order')).toEqual(['Keyboard focus order'])
    expect(titles('order keyboard')).toEqual(['Keyboard focus order'])
    expect(titles('focus carousel')).toEqual([])
  })

  it('reads backticks as nothing, so a word in code matches', () => {
    const withCode = buildSearchIndex([{ name: 'Tag', family: 'Labels', summary: 'A square `chip` on a record.', aliases: ['badge'] }], [])
    expect(searchSite(withCode, 'square chip').map((e) => e.title)).toEqual(['Tag'])
  })
})

describe('countMessage', () => {
  it('says how many results, for what, in words; nothing before a query or with no results', () => {
    expect(countMessage('tag', 3)).toBe('3 results for “tag”')
    expect(countMessage(' tag ', 1)).toBe('1 result for “tag”')
    expect(countMessage('', 0)).toBeNull()
    expect(countMessage('carousel', 0)).toBeNull()
  })
})

describe('the site index, as the build writes it (search.json)', () => {
  it('covers every component in index.json and the headings of every doc on the site; "Tag" and "focus" find their pages', async () => {
    const entries = await siteSearchIndex()
    const components = entries.filter((e) => e.kind === 'component').map((e) => e.title)
    expect(components).toEqual(index.components.map((c) => c.name))
    expect(searchSite(entries, 'Tag')[0]).toMatchObject({ title: 'Tag', href: '/components/tag/' })
    const focus = searchSite(entries, 'focus')
    expect(focus.map((e) => e.href)).toContain('/docs/principles/#119-focus-states-that-look-designed')
    for (const doc of ['principles', 'theming', 'inventory', 'overview', 'contributing']) expect(entries.some((e) => e.href.startsWith(`/docs/${doc}/#`)), doc).toBe(true)
  })

  it('is slim: no props, examples or readmes, only what a result row shows', async () => {
    const entries = await siteSearchIndex()
    for (const e of entries) expect(Object.keys(e).sort()).toEqual([...(e.kind === 'component' ? ['aliases'] : []), 'href', 'id', 'kind', 'meta', 'text', 'title'])
    expect(JSON.stringify(entries).length).toBeLessThan(40_000)
  })
})
