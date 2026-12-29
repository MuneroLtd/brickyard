// @vitest-environment node
// The route table's slim component list: the names and summaries index.json gives, in its order, without the rest of
// index.json (426 kB of props, examples and readmes), which the route table used to put in every page's entry script.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import index from '@munero/brickyard/index.json'
import { COMPONENTS } from './components'

describe('COMPONENTS', () => {
  it('is index.json’s components, by name, family and summary, in index.json’s order', () => {
    expect(COMPONENTS).toEqual(index.components.map((c) => ({ name: c.name, family: c.family, summary: c.summary })))
  })

  it('is what the route table reads: routes.tsx does not import index.json', () => {
    const source = fs.readFileSync(path.join(import.meta.dirname, 'routes.tsx'), 'utf8')
    expect(source).toMatch(/^import \{ COMPONENTS \} from '\.\/components'$/m)
    expect(source).not.toMatch(/^import [^\n]*from '@munero\/brickyard\/index\.json'/m)
  })
})
