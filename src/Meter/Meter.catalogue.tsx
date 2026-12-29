// Meter in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Meter } from './Meter'

export const states: CatalogueEntry['states'] = [
  { name: 'a level', render: ({ testId }) => <Meter label="Storage used" value={33} maxValue={40} valueText="33 of 40 GB" thresholds={{ warning: 30, danger: 38 }} testId={testId} /> },
  { name: 'instant, for a level that updates many times a second', render: ({ testId }) => <Meter label="Input level" value={62} instant testId={testId} /> },
  { name: 'unknown', render: ({ testId }) => <Meter label="Signal" value={null} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Meter
      label="Storage used"
      value={38}
      maxValue={40}
      valueText="38 of 40 GB"
      thresholds={{ warning: 30, danger: 38 }}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Meter label="Storage" value={33} maxValue={40} valueText="33 of 40 GB" thresholds={{ warning: 30, danger: 38 }} />,
}
