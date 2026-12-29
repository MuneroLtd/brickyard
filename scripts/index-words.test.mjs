// @vitest-environment node
// What a reader of a component page needs from index.json beyond its shape: an opening sentence that says what the
// component is and leaves its rules to the sections below, a description for every published prop, and a usage example set
// over lines, so that no page has to break one inside a tag.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const index = JSON.parse(readFileSync(path.join(import.meta.dirname, '../index.json'), 'utf8'))

/** The longest line of an example: what a 390 px phone shows without breaking it, within a character. */
const EXAMPLE_LINE = 43
/** The longest opening sentence: two lines beside the menus on a desktop, four on a phone. */
const SUMMARY = 120

/** Each published prop with no description, with its component. */
const undescribed = (components) =>
  components.flatMap((c) =>
    Object.entries(c.props).flatMap(([group, { props }]) => props.filter((p) => p.description.trim() === '').map((p) => ({ name: c.name, prop: `${c.name} ${group}.${p.name}` }))),
  )

/** Each component whose example has a line over the limit. */
const longExamples = (components) => components.filter((c) => c.example.split('\n').some((line) => line.length > EXAMPLE_LINE)).map((c) => c.name)

describe('every published prop has a description', () => {
  it('names a prop that has none', () => {
    const props = [
      { name: 'glow', description: '' },
      { name: 'tone', description: 'Its colour.' },
    ]
    expect(undescribed([{ name: 'Lamp', props: { LampProps: { props } } }])).toEqual([{ name: 'Lamp', prop: 'Lamp LampProps.glow' }])
  })

  it("holds for index.json: write a missing one as a comment on the prop, in the component's own file", () => {
    const missing = undescribed(index.components)
    expect(missing.map((p) => p.prop)).toEqual([])
  })
})

describe('every usage example is set over lines', () => {
  it('finds a line that is too long', () => {
    const long = { name: 'Lamp', example: `<Lamp ${'x'.repeat(EXAMPLE_LINE)} />` }
    expect(longExamples([long, { name: 'Bulb', example: '<Bulb\n  glow\n/>' }])).toEqual(['Lamp'])
  })

  it(`has no line over ${EXAMPLE_LINE} characters in index.json: break it in the component's meta.json`, () => {
    expect(longExamples(index.components)).toEqual([])
  })
})

describe('every component opens on a short sentence', () => {
  it(`says what it is in at most ${SUMMARY} characters: put the rest in whenToUse, variants or a11y`, () => {
    expect(index.components.filter((c) => c.summary.length > SUMMARY).map((c) => c.name)).toEqual([])
  })
})

/** Each other name that is a component's own name, which would lead a reader away from that component. */
const misleading = (components) => {
  const plain = (text) => text.toLowerCase().replace(/[ /-]/g, '')
  const names = new Set(components.map((c) => plain(c.name)))
  return components.flatMap((c) => c.aliases.filter((a) => names.has(plain(a))).map((a) => `${c.name}: ${a}`))
}

describe("a component's other names", () => {
  it('finds one that is the name of a component', () => {
    expect(misleading([{ name: 'Dialog', aliases: ['modal', 'side bar'] }, { name: 'SideBar', aliases: [] }])).toEqual(['Dialog: side bar'])
  })

  it('are never the name of a component in index.json', () => {
    expect(misleading(index.components)).toEqual([])
  })
})
