// Each page's markdown twin, for its "Copy page" control, as build-time virtual modules, so the control puts
// on the clipboard exactly the text the site serves at <route>index.md: both come from scripts/gen-llms-txt.mjs
// siteFiles(), the one emitter.
//
//   virtual:brickyard/twins             { <route>: () => import('virtual:brickyard/twin/<route>') } for every twin
//   virtual:brickyard/twin/<route>      that route's twin, as a string
//
// The route table (routes.tsx) imports the first, so a page fetches only its own twin, with its code.
import path from 'node:path'
import type { Plugin } from 'vite'
import { siteFiles, TWIN_FILE } from '../../scripts/gen-llms-txt.mjs'

export const TWINS = 'virtual:brickyard/twins'
export const TWIN = 'virtual:brickyard/twin'

/** Every twin, by its route ("/components/button/"), from siteFiles(). */
export function twinsByRoute(root: string): ReadonlyMap<string, string> {
  return new Map(
    Object.entries(siteFiles(root))
      .filter(([file]) => file === TWIN_FILE || file.endsWith(`/${TWIN_FILE}`))
      .map(([file, text]) => [`/${file.slice(0, -TWIN_FILE.length)}`, text]),
  )
}

export function twinModules(root: string): Plugin {
  let twins: ReadonlyMap<string, string> | undefined
  const all = () => (twins ??= twinsByRoute(root))
  return {
    name: 'brickyard-twins',
    resolveId: (id) => (id === TWINS || id.startsWith(`${TWIN}/`) ? `\0${id}` : undefined),
    load(id) {
      if (id === `\0${TWINS}`) {
        const loaders = [...all().keys()].map((route) => `  ${JSON.stringify(route)}: () => import(${JSON.stringify(TWIN + route)}).then((m) => m.default),`)
        return `export default {\n${loaders.join('\n')}\n}\n`
      }
      if (id.startsWith(`\0${TWIN}/`)) {
        const route = id.slice(TWIN.length + 1)
        const text = all().get(route)
        if (text === undefined) this.error(`no markdown twin for the route "${route}" (scripts/gen-llms-txt.mjs siteFiles)`)
        return `export default ${JSON.stringify(text)}`
      }
      return undefined
    },
    handleHotUpdate({ file }) {
      // A README or doc changed: the next load reads the twins again.
      if (path.extname(file) === '.md') twins = undefined
    },
  }
}
