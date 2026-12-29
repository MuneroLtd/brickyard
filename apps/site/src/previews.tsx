// Every component's small picture for /components/, drawn on the server only: routes.tsx loads this while the page is
// pre-rendered and never in the browser, which keeps the HTML it was served (ComponentIndex.tsx). So the 55 pictures cost
// their HTML and styles, and no script. A picture is the catalogue's `preview`; a component without one shows its first state.
import type { ReactNode } from 'react'
import type { CatalogueEntry } from '@munero/brickyard/component-index'

const CATALOGUES = import.meta.glob<CatalogueEntry>('../../../src/*/*.catalogue.tsx', { eager: true })

export interface Preview {
  readonly fit: 'content' | 'width' | 'frame'
  readonly node: ReactNode
}

export const PREVIEWS: Readonly<Record<string, Preview>> = Object.fromEntries(
  Object.entries(CATALOGUES).map(([file, { preview, states }]) => {
    const name = file.split('/').at(-2) ?? ''
    if (preview) return [name, { fit: preview.fit ?? 'content', node: preview.render() }]
    return [name, { fit: 'content', node: states[0]?.render({}) }]
  }),
)
