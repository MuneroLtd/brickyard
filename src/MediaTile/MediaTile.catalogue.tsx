// MediaTile in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { LOGO_FOR_DARK, LOGO_FOR_LIGHT } from '../../apps/catalog/src/media'
import { MediaTile } from './MediaTile'

export const states: CatalogueEntry['states'] = [
  { name: 'an image', render: ({ testId }) => <MediaTile title="logo-dark.svg" meta="SVG · 2 KB" preview={{ kind: 'image', src: LOGO_FOR_DARK, alt: 'Logo for dark grounds', ground: 'dark' }} testId={testId} /> },
  { name: 'a file', render: ({ testId }) => <MediaTile title="guidelines.pdf" meta="PDF · 12 pages" preview={{ kind: 'file', label: 'PDF' }} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <MediaTile
      title="logo-dark.png"
      meta="PNG · 2560 × 1440 · 312 KB"
      preview={{
        kind: 'image',
        src: LOGO_FOR_DARK,
        alt: 'Logo for dark grounds',
        ground: 'dark',
      }}
      actions={
        <Button
          href="/files/logo-dark.png"
          size="sm"
        >
          Download
        </Button>
      }
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <div style={{ inlineSize: '6rem' }}>
      <MediaTile title="logo.svg" meta="2 KB" preview={{ kind: 'image', src: LOGO_FOR_LIGHT, alt: '', ground: 'light' }} />
    </div>
  ),
}
