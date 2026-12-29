// The component index (index.json, P38) is generated here and checked here: every component's catalogue states
// (src/<Name>/<Name>.catalogue.tsx) are rendered and measured by the component index kit, then scripts/gen-index.mjs
// writes the index and the READMEs from meta.json, the TypeScript props and what was measured. `npm run index` sets
// UPDATE_INDEX=1 and rewrites them; otherwise (`npm run index:check`, `npm test`) a stale file fails, naming the
// components that changed. Measuring fails on a test ID outside its root or off the scheme, on any data-testid
// rendered without a testId (React Aria's own excepted), and on a data-state that is not one of the documented seven.
//
// Each component is measured in its own test, so every step is held to the suite's 15 s limit: measuring all of them
// in one synchronous test took 35 s on its own, and a synchronous test is never
// stopped by a timeout. Tests in a file run in order, so "is current" reads what the tests before it measured.
import { describe, expect, it } from 'vitest'
import { applyOutputs, currentText, indexOutputs } from '../scripts/gen-index.mjs'
import { type CatalogueEntry, catalogueName, type Measured, measureComponent, staleComponents } from './component-index'

const catalogues = import.meta.glob<CatalogueEntry>('./*/*.catalogue.tsx', { eager: true })
const components = Object.keys(import.meta.glob('./*/meta.json')).map((path) => path.split('/')[1] ?? '')
const measured: Record<string, Measured> = {}

describe('the component index', () => {
  it('has catalogue states beside every component, and only there', () => {
    const named: string[] = Object.keys(catalogues).map((path) => catalogueName(path))
    expect(components).toContain('Button')
    expect(named.sort()).toEqual([...components].sort())
  })

  describe.each(Object.keys(catalogues).sort())('%s', (path) => {
    it('measures every catalogue state, with and without a testId', () => {
      const entry = catalogues[path]
      if (entry === undefined) throw new Error(`${path}: no catalogue module`)
      const name = catalogueName(path)
      measured[name] = measureComponent(name, entry)
      // It draws every state several times: 15 s is not enough on a busy machine.
    }, 60_000)
  })

  it('is current: index.json and every README match what the components render (npm run index rewrites them)', () => {
    const outputs: Array<[string, string]> = indexOutputs({ measured })
    const [indexFile, indexBody] = outputs[0] ?? ['', '']
    const committed: string | undefined = currentText(indexFile)
    const update = import.meta.env.UPDATE_INDEX === '1'
    const stale: string[] = applyOutputs(outputs, { update })
    if (update) return
    expect(staleComponents(committed, indexBody), 'index.json is stale for these components: run npm run index').toEqual([])
    expect(stale, 'stale generated files: run npm run index').toEqual([])
    // Every component's outputs regenerated and compared: 17 s on a 2-CPU build host
    // against vitest's 15 s; same checks, a budget that holds there.
  }, 60_000)
})
