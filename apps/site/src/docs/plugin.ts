// The Vite plugin that serves the docs to the site: `import doc from 'virtual:brickyard-doc/<id>'` gives a
// page its finished tree (docs/build.ts: parsed, cut, links rewritten), so the browser ships no markdown parser. The
// whole set is built when the build starts, and a broken link stops it there, naming each file, line and link.
// The dev server rebuilds when a doc's file changes.
import path from 'node:path'
import type { Plugin } from 'vite'
import { buildDocs, docFiles, type DocsConfig } from './build'
import type { DocTree } from './mdast'

const PREFIX = 'virtual:brickyard-doc/'
const RESOLVED = `\0${PREFIX}`

export function docsPlugin(repo: string, config?: DocsConfig): Plugin {
  let docs: Map<string, DocTree> | undefined
  const files = new Set(docFiles(repo, config).map((f) => path.normalize(f)))
  const all = () => (docs ??= buildDocs(repo, config))
  // A build checks every doc before anything else; the dev server and Vitest build them when a page first asks, so a
  // broken link shows on the docs page (and in the docs tests) rather than stopping every other page and test.
  let building = false
  return {
    name: 'brickyard-docs',
    configResolved(resolved) {
      building = resolved.command === 'build'
    },
    buildStart() {
      for (const file of files) this.addWatchFile(file)
      if (!building) return
      try {
        docs = buildDocs(repo, config)
      } catch (e) {
        this.error(e instanceof Error ? e.message : String(e))
      }
    },
    resolveId(id) {
      return id.startsWith(PREFIX) ? `\0${id}` : undefined
    },
    load(id) {
      if (!id.startsWith(RESOLVED)) return undefined
      const name = id.slice(RESOLVED.length)
      let doc: DocTree | undefined
      try {
        doc = all().get(name)
      } catch (e) {
        this.error(e instanceof Error ? e.message : String(e))
      }
      if (!doc) this.error(`no doc "${name}" (docs/sources.ts)`)
      return `export default ${JSON.stringify(doc)}`
    },
    handleHotUpdate({ file, server }) {
      if (!files.has(path.normalize(file))) return undefined
      docs = undefined
      const changed = [...server.moduleGraph.idToModuleMap.values()].filter((m) => m.id?.startsWith(RESOLVED))
      for (const m of changed) server.moduleGraph.invalidateModule(m)
      server.ws.send({ type: 'full-reload' })
      return []
    },
  }
}
