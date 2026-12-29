// The catalogue's single-state view (?state=<slug>&n=<index>, stateFrame.ts): one state of one component's
// <Name>.catalogue.tsx, alone in the theme, scheme and density the URL asks for. A state that draws the page's own main
// (AppShell) is shown as it is; any other sits in a main of this page's own, so the frame's document has its landmark.
import { useEffect } from 'react'
import type { CatalogueEntry } from '@munero/brickyard/component-index'
import index from '@munero/brickyard/index.json'

const CATALOGUES = import.meta.glob<CatalogueEntry>('../../../src/*/*.catalogue.tsx', { eager: true })

/** The state the address names, or null when it names none. */
export function findState(slug: string | null, n: string | null) {
  const entry = index.components.find((c) => c.name.toLowerCase() === slug)
  const at = Number(n)
  if (!entry || !Number.isInteger(at)) return null
  const state = CATALOGUES[`../../../src/${entry.name}/${entry.name}.catalogue.tsx`]?.states[at]
  if (!state) return null
  const measured = entry.measured.states.find((s) => s.name === state.name)
  return { name: entry.name, state, ownMain: (measured?.roles as readonly string[] | undefined)?.includes('main') === true }
}

export function StatePage({ slug, n }: { readonly slug: string | null; readonly n: string | null }) {
  const found = findState(slug, n)
  const title = found ? `Brickyard · ${found.name}, ${found.state.name}` : 'Brickyard · no such state'
  useEffect(() => {
    document.title = title
  }, [title])
  if (!found) {
    return (
      <main className="state-page">
        <p>There is no catalogue state at this address.</p>
      </main>
    )
  }
  const node = found.state.render({})
  return found.ownMain ? <>{node}</> : <main className="state-page">{node}</main>
}
