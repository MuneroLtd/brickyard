// Each example names components that exist, and names one only if its screen is made with it.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { COMPONENTS } from './components'
import { EXAMPLES } from './examples'

const FILES: Readonly<Record<string, string>> = { dashboard: 'showcase.tsx', agent: 'agent.tsx', app: 'sites.tsx', publication: 'sites.tsx' }

describe('the examples', () => {
  it.each(EXAMPLES.map((e) => [e.id, e] as const))('%s names the components its screen uses', (id, example) => {
    const source = readFileSync(`apps/catalog/src/${FILES[id]}`, 'utf8')
    for (const name of example.uses) {
      expect(COMPONENTS.some((c) => c.name === name), name).toBe(true)
      expect(source, name).toContain(`@munero/brickyard/${name}'`)
    }
  })
})
