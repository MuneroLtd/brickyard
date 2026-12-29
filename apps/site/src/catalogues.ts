// Each component's catalogue states (src/<Name>/<Name>.catalogue.tsx, the states index.json is measured from), loaded
// on their own page only: one chunk per component.
import type { CatalogueEntry } from '@munero/brickyard/component-index'

const LOADERS = import.meta.glob<CatalogueEntry>('../../../src/*/*.catalogue.tsx')

export function loadCatalogue(name: string): Promise<CatalogueEntry> {
  const load = LOADERS[`../../../src/${name}/${name}.catalogue.tsx`]
  if (!load) throw new Error(`no catalogue states for ${name} (src/${name}/${name}.catalogue.tsx)`)
  return load()
}
