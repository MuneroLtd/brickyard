// What the pages take from index.json, read at build time and served in small modules, so no page's script carries the
// whole of index.json (426 kB):
//
//   virtual:brickyard/component-entries        { <Name>: () => import('virtual:brickyard/component-entry/<Name>') }
//   virtual:brickyard/component-entry/<Name>   that component's entry, as index.json holds it (its component page)
//   virtual:brickyard/index-facts              the landing page's figures: components, themes, example steps, version
//
// The route table (routes.tsx) imports the first, so each component page fetches only its own entry module. The names,
// families and summaries every list needs come from each meta.json (src/components.ts).
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

export const COMPONENT_ENTRIES = 'virtual:brickyard/component-entries'
export const COMPONENT_ENTRY = 'virtual:brickyard/component-entry/'
export const INDEX_FACTS = 'virtual:brickyard/index-facts'

interface IndexFile {
  readonly version: string
  readonly themes: readonly unknown[]
  readonly components: readonly { readonly name: string; readonly playwright: readonly string[] }[]
}

/** The landing page's figures, as index.json gives them. */
export function indexFacts(index: IndexFile): { readonly components: number; readonly themes: number; readonly steps: number; readonly version: string } {
  return {
    components: index.components.length,
    themes: index.themes.length,
    steps: index.components.reduce((n, c) => n + c.playwright.length, 0),
    version: index.version,
  }
}

export function componentEntries(root: string): Plugin {
  const file = path.join(root, 'index.json')
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8')) as IndexFile
  return {
    name: 'brickyard-component-entries',
    resolveId: (id) => (id === COMPONENT_ENTRIES || id === INDEX_FACTS || id.startsWith(COMPONENT_ENTRY) ? `\0${id}` : undefined),
    load(id) {
      if (id === `\0${INDEX_FACTS}`) {
        this.addWatchFile(file)
        return `export default ${JSON.stringify(indexFacts(read()))}`
      }
      if (id === `\0${COMPONENT_ENTRIES}`) {
        this.addWatchFile(file)
        const loaders = read().components.map((c) => `  ${JSON.stringify(c.name)}: () => import(${JSON.stringify(COMPONENT_ENTRY + c.name)}).then((m) => m.default),`)
        return `export default {\n${loaders.join('\n')}\n}\n`
      }
      if (id.startsWith(`\0${COMPONENT_ENTRY}`)) {
        this.addWatchFile(file)
        const name = id.slice(COMPONENT_ENTRY.length + 1)
        const entry = read().components.find((c) => c.name === name)
        if (!entry) this.error(`no component named "${name}" in index.json`)
        return `export default ${JSON.stringify(entry)}`
      }
      return undefined
    },
  }
}
