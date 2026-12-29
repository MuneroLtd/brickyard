// Select in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Select } from './Select'

const OPTIONS = [
  { id: 'atlas', label: 'Atlas', description: 'The main project' },
  { id: 'beacon', label: 'Beacon' },
  { id: 'archive', label: 'Archive', isDisabled: true },
]

export const states: CatalogueEntry['states'] = [
  { name: 'closed', render: ({ testId }) => <Select label="Project" options={OPTIONS} testId={testId} /> },
  { name: 'chosen', render: ({ testId }) => <Select label="Project" options={OPTIONS} defaultValue="beacon" testId={testId} /> },
  { name: 'open', render: ({ testId }) => <Select label="Project" options={OPTIONS} defaultOpen testId={testId} /> },
  { name: 'invalid', render: ({ testId }) => <Select label="Project" options={OPTIONS} isInvalid errorMessage="Choose a project." testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <Select label="Project" options={OPTIONS} isDisabled testId={testId} /> },
  { name: 'chosen, with a description', render: ({ testId }) => <Select label="Project" options={OPTIONS} defaultValue="atlas" testId={testId} /> },
  { name: 'open, with a chosen option', render: ({ testId }) => <Select label="Project" options={OPTIONS} defaultValue="beacon" defaultOpen testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <Select label="Project" options={OPTIONS} defaultValue="beacon" isReadOnly testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <Select
      label="Workspace"
      options={[
        { id: 'north', label: 'North' },
        { id: 'south', label: 'South' },
      ]}
      defaultValue="north"
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <Select label="Project" options={OPTIONS} defaultValue="beacon" />,
}
