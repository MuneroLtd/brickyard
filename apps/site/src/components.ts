// Every component's name, family and summary, for the route table (a page per component, its meta description), the
// component index and the side list. Read at build time from each component's meta.json, the file index.json takes
// them from (scripts/gen-index.mjs: every folder of src/ with a meta.json, sorted), picking only those three fields, so
// the page script carries a few kilobytes rather than the whole of index.json. components.test.ts pins it to index.json.
const names = import.meta.glob<string>('../../../src/*/meta.json', { eager: true, import: 'name' })
const families = import.meta.glob<string>('../../../src/*/meta.json', { eager: true, import: 'family' })
const summaries = import.meta.glob<string>('../../../src/*/meta.json', { eager: true, import: 'summary' })

export interface ComponentSummary {
  readonly name: string
  readonly family: string
  readonly summary: string
}

export const COMPONENTS: readonly ComponentSummary[] = Object.keys(names)
  .sort()
  .map((file) => ({ name: names[file] ?? '', family: families[file] ?? '', summary: summaries[file] ?? '' }))
