// Every catalogue entry's own example (CatalogueEntry.example), which a component's page opens on: it carries the test ID
// it is given, on one element, so the page can say what a test finds; it is in the state the page's State control starts
// on; and no catalogue names a picture this site has not.
import { cleanup, render } from '@testing-library/react'
import type { CatalogueEntry } from '@munero/brickyard/component-index'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { describe, expect, it } from 'vitest'
import { ENTRIES } from './entries'
import { startState } from './pages/ComponentExample'

const CATALOGUES = Object.entries(import.meta.glob<CatalogueEntry>('../../../src/*/*.catalogue.tsx', { eager: true })).map(([path, entry]) => ({
  name: path.split('/').at(-2) ?? path,
  entry,
}))
/** They render no element of their own, so no test ID (their parts in meta.json say so). */
const NO_ROOT = ['BrickyardProvider', 'Keymap']

describe.each(CATALOGUES.filter((c) => c.entry.example?.render))('$name', ({ name, entry }) => {
  it('has an example with one root', () => {
    render(<BrickyardProvider>{entry.example?.render?.({ testId: 'example.root' })}</BrickyardProvider>)
    expect(document.querySelectorAll('[data-testid="example.root"]')).toHaveLength(NO_ROOT.includes(name) ? 0 : 1)
  })

  it('is in the state its page starts on', () => {
    const index = ENTRIES.find((e) => e.name === name)
    if (!index) throw new Error(name)
    render(<BrickyardProvider>{entry.example?.render?.({ testId: 'example.root' })}</BrickyardProvider>)
    const state = document.querySelector('[data-testid="example.root"]')?.getAttribute('data-state') ?? null
    expect(index.measured.states[startState(index, entry)]?.dataState).toBe(state)
  })
})

it('draws its pictures from inline data, never from an address the site does not serve', () => {
  const missing: string[] = []
  for (const { name, entry } of CATALOGUES) {
    for (const state of [...entry.states.map((s) => s.render), ...(entry.example?.render ? [entry.example.render] : [])]) {
      render(<BrickyardProvider>{state({})}</BrickyardProvider>)
      for (const img of document.querySelectorAll('img')) if (!img.src.startsWith('data:')) missing.push(`${name}: ${img.getAttribute('src') ?? ''}`)
      cleanup()
    }
  }
  expect(missing).toEqual([])
}, 60_000)
