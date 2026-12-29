// Figure in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LANDSCAPE } from '../../apps/catalog/src/media'
import { Figure } from './Figure'

export const states: CatalogueEntry['states'] = [
  { name: 'an image with a caption', render: ({ testId }) => <Figure src={LANDSCAPE} alt="Hills and water under an orange sun" caption="The ridge path at dusk." testId={testId} /> },
  { name: 'other media as children', render: ({ testId }) => <Figure ratio="auto" mediaHeight={200} caption="An embedded page." testId={testId}><iframe title="An embedded page" srcDoc="<p>Embedded.</p>" /></Figure> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <Figure
      src={LANDSCAPE}
      alt="The frame at 0:41: a low sun"
      caption="The ridge path at dusk."
      ratio="16/9"
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <div style={{ inlineSize: '9rem' }}>
      <Figure src={LANDSCAPE} alt="" caption="The ridge." />
    </div>
  ),
}
