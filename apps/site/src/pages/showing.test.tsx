// A component's page draws its states in the page itself, except those that would take it over: an open overlay, a message
// in a corner. Every state of every component that is drawn in the page stays in its own box and moves no focus, so a page
// opens at its top with nothing over it (WCAG 2.4.3).
import { act, render } from '@testing-library/react'
import type { CatalogueEntry } from '@munero/brickyard/component-index'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { describe, expect, it } from 'vitest'
import { ENTRIES } from '../entries'
import { showing } from './showing'

const CATALOGUES = import.meta.glob<CatalogueEntry>('../../../../src/*/*.catalogue.tsx', { eager: true })

const catalogue = (name: string) => {
  const found = CATALOGUES[`../../../../src/${name}/${name}.catalogue.tsx`]
  if (!found) throw new Error(`no catalogue for ${name}`)
  return found
}

describe('a state drawn in a component\'s page', () => {
  it.each(ENTRIES.map((e) => [e.name, e] as const))('%s: stays in its box and moves no focus', async (name, entry) => {
    for (const [i, state] of catalogue(name).states.entries()) {
      if (showing(entry, entry.measured.states[i], state) !== 'inline') continue
      const { container, unmount } = render(<BrickyardProvider>{state.render({})}</BrickyardProvider>)
      await act(() => new Promise((done) => setTimeout(done, 20)))
      const outside = [...document.body.children].filter((el) => el !== container && (el.textContent ?? '').trim() !== '' && !el.hasAttribute('data-live-announcer') && getComputedStyle(el).display !== 'none')
      expect(outside.map((el) => el.outerHTML.slice(0, 120)), `${state.name}: drawn outside`).toEqual([])
      expect(document.activeElement, `${state.name}: has focus`).toBe(document.body)
      unmount()
    }
  })

  it('an open list and a message over the page wait to be asked for', () => {
    const waits = (name: string) =>
      ENTRIES.filter((e) => e.name === name).flatMap((e) => catalogue(name).states.filter((s, i) => showing(e, e.measured.states[i], s) === 'frame-on-press').map((s) => s.name))
    expect(waits('Combobox')).toEqual(['open, with a chosen option', 'open, loading', 'open, loading more', 'open, nothing found'])
    expect(waits('Toast')).toEqual(['one message', 'a failure and others'])
  })
})
