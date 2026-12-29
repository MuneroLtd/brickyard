// NumberField in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { NumberField } from './NumberField'

export const states: CatalogueEntry['states'] = [
  { name: 'unit and range', render: ({ testId }) => <NumberField label="Keep notes for" unit="days" minValue={1} maxValue={365} defaultValue={30} testId={testId} /> },
  { name: 'invalid', render: ({ testId }) => <NumberField label="Share" unit="%" isInvalid errorMessage="Enter a share from 0 to 100." defaultValue={120} testId={testId} /> },
  { name: 'refusing out of range', render: ({ testId }) => <NumberField label="Budget" unit="GBP" minValue={1000} maxValue={250000} commitBehavior="validate" defaultValue={5000} testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <NumberField label="Seats" isReadOnly defaultValue={4} testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <NumberField label="Seats" isDisabled defaultValue={4} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <NumberField
      name="keep"
      label="Keep notes for"
      unit="days"
      minValue={1}
      maxValue={365}
      defaultValue={30}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <NumberField label="Keep for" unit="days" defaultValue={30} />,
}
