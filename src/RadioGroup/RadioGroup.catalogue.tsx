// RadioGroup in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { RadioGroup } from './RadioGroup'

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export const states: CatalogueEntry['states'] = [
  { name: 'segmented', render: ({ testId }) => <RadioGroup label="Theme" variant="segmented" options={THEMES} defaultValue="system" testId={testId} /> },
  { name: 'list with explanations', render: ({ testId }) => <RadioGroup label="Delete" options={[{ value: 'old', label: 'Older than 30 days', description: 'Keeps the last month.' }, { value: 'all', label: 'Everything' }]} defaultValue="old" testId={testId} /> },
  { name: 'list, with a group description, read-only', render: ({ testId }) => <RadioGroup label="Storage" description="Set by your organisation." options={[{ value: 'local', label: 'Local' }, { value: 'cloud', label: 'Cloud' }]} defaultValue="cloud" isReadOnly testId={testId} /> },
  { name: 'invalid', render: ({ testId }) => <RadioGroup label="Provider" options={[{ value: 'local', label: 'Local' }, { value: 'cloud', label: 'Cloud' }]} isInvalid errorMessage="Choose where the files are stored." testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <RadioGroup label="Theme" options={THEMES} isDisabled testId={testId} /> },
  { name: 'segmented, read-only', render: ({ testId }) => <RadioGroup label="Theme" variant="segmented" options={THEMES} defaultValue="dark" isReadOnly testId={testId} /> },
  { name: 'segmented, disabled', render: ({ testId }) => <RadioGroup label="Theme" variant="segmented" options={THEMES} defaultValue="dark" isDisabled testId={testId} /> },
]

/** Its small picture, in a list of components: the list form, since a ToggleGroup looks like the segmented one. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <RadioGroup
      label="Delete"
      options={[
        { value: 'old', label: 'Old notes' },
        { value: 'all', label: 'Everything' },
      ]}
      defaultValue="old"
    />
  ),
}
