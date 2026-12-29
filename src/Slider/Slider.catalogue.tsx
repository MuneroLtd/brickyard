// Slider in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CSSProperties } from 'react'
import type { CatalogueEntry } from '../component-index'
import { Slider } from './Slider'

export const states: CatalogueEntry['states'] = [
  { name: 'a negative value, with its unit', render: ({ testId }) => <Slider label="Threshold" unit="dB" minValue={-60} maxValue={0} defaultValue={-52} testId={testId} /> },
  { name: 'fractionDigits 1', render: ({ testId }) => <Slider label="Bandwidth" unit="kHz" minValue={5} maxValue={25} step={0.5} fractionDigits={1} defaultValue={12.5} testId={testId} /> },
  { name: 'at the minimum', render: ({ testId }) => <Slider label="Threshold" unit="dB" minValue={-60} maxValue={0} defaultValue={-60} testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <Slider label="Gain" unit="dB" minValue={0} maxValue={50} defaultValue={30} isDisabled testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <Slider label="Gain" unit="dB" minValue={0} maxValue={50} defaultValue={30} isReadOnly testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = { fill: true }

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div style={{ '--slider-label-width': 'auto', '--slider-value-width': '1.5rem', '--slider-track-min-width': '2.5rem' } as CSSProperties}>
      <Slider label="Volume" minValue={0} maxValue={100} defaultValue={40} />
    </div>
  ),
}
