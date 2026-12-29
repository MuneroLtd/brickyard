// The Docs section: every page in it, in the order the docs index and the side list of each page show them. What someone
// building with Brickyard needs comes first, what is about Brickyard itself second.
import { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES } from './docs/sources'

export interface DocEntry {
  readonly id: string
  readonly label: string
  readonly about: string
  readonly href: string
}

const SOURCES = [...GUIDE_SOURCES, ...DOC_SOURCES, CHANGELOG_SOURCE]

function page(id: string): DocEntry {
  const d = SOURCES.find((s) => s.id === id)
  if (!d) throw new Error(`no doc "${id}" in scripts/doc-sources.mjs`)
  return { id: d.id, label: d.label, about: d.about, href: d.path }
}

const ACCESSIBILITY: DocEntry = { id: 'accessibility', label: 'Accessibility', about: 'What was tested in this version, the contrast of each theme and the known gaps.', href: '/accessibility/' }

export const DOC_GROUPS: readonly { readonly id: string; readonly label: string; readonly pages: readonly DocEntry[] }[] = [
  { id: 'build-with-brickyard', label: 'Build with Brickyard', pages: [page('inventory'), page('testing'), page('theming'), page('overview')] },
  { id: 'about-brickyard', label: 'About Brickyard', pages: [ACCESSIBILITY, page('changelog'), page('principles'), page('contributing')] },
]

export const DOC_PAGES: readonly DocEntry[] = DOC_GROUPS.flatMap((g) => g.pages)
