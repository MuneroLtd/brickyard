// Compare in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LANDSCAPE, SKETCH } from '../../apps/catalog/src/media'
import { Compare } from './Compare'

const before = { src: SKETCH, alt: 'Storyboard sketch of shot 12' }
const after = { src: LANDSCAPE, alt: 'Render of shot 12' }

export const states: CatalogueEntry['states'] = [
  { name: 'two labelled frames with a caption', render: ({ testId }) => <Compare before={before} after={after} beforeLabel="Reference" afterLabel="Render" caption="Shot 12, render 3." testId={testId} /> },
  { name: 'side by side at any width', render: ({ testId }) => <Compare before={before} after={after} layout="side" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Compare
      before={{
        src: SKETCH,
        alt: 'Sketch of shot 12',
      }}
      after={{
        src: LANDSCAPE,
        alt: 'Render of shot 12',
      }}
      beforeLabel="Sketch"
      afterLabel="Render"
      caption="Shot 12, the bay at sunrise."
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Compare before={before} after={after} beforeLabel="Sketch" afterLabel="Final" layout="side" />,
}
