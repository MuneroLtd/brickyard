// @vitest-environment node
// The list of what Brickyard does not have (absent.ts): it cannot go stale, it names real components, and it answers the
// words people type without getting in the way of a component's own.
import { describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import { ABSENT, type Absent, absentFor, bare } from './absent'

/** Each component, with an entry of the list that says there is no such thing. */
const stale = (components: readonly { readonly name: string; readonly aliases: readonly string[] }[], list: readonly Absent[]) =>
  components.flatMap((c) =>
    list
      .filter((a) => [a.name, ...a.words].some((w) => bare(c.name).includes(bare(w)) || c.aliases.some((alias) => bare(alias) === bare(w))))
      .map((a) => `${c.name}: ${a.name}`),
  )

describe('what Brickyard does not have', () => {
  it('finds a component added with one of its names, or given one as another name', () => {
    const added = ['ImageCarousel', 'Chart'].map((name) => ({ name, aliases: [] }))
    expect(stale(added, ABSENT)).toEqual(['ImageCarousel: carousel', 'Chart: chart'])
    expect(stale([{ name: 'Picker', aliases: ['slideshow'] }], ABSENT)).toEqual(['Picker: carousel'])
  })

  it('names no component of index.json: take the entry out of absent.ts when the component is added', () => {
    expect(stale(index.components, ABSENT)).toEqual([])
  })

  it('points only at components there are, none of them deprecated', () => {
    const there = index.components.filter((c) => c.status !== 'deprecated').map((c) => c.name)
    for (const a of ABSENT) for (const { name } of a.instead) expect(there, a.name).toContain(name)
  })

  it('answers the name while it is typed, in the plural, and each other word whole', () => {
    expect(['caro', 'carousel', 'Carousels', 'slideshow', 'slide-shows'].map((q) => absentFor(q)?.name)).toEqual(Array(5).fill('carousel'))
    expect(['char', 'chart', 'Charts', 'graph', 'graphs'].map((q) => absentFor(q)?.name)).toEqual(Array(5).fill('chart'))
  })

  it('stays quiet for words that mean something Brickyard has, and for a few letters', () => {
    expect(['dropdown', 'page', 'context', 'action', 'input', 'text', 'view', 'to', 'men', ''].map((q) => absentFor(q))).toEqual(Array(10).fill(undefined))
  })
})
