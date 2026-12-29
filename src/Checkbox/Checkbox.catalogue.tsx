// Checkbox in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Checkbox, CheckboxGroup } from './Checkbox'

export const states: CatalogueEntry['states'] = [
  { name: 'unchecked', render: ({ testId }) => <Checkbox testId={testId}>Show resolved notes</Checkbox> },
  { name: 'checked', render: ({ testId }) => <Checkbox defaultSelected testId={testId}>Email me a copy</Checkbox> },
  { name: 'with a description', render: ({ testId }) => <Checkbox description="Kept for 30 days, then deleted." testId={testId}>Show resolved notes</Checkbox> },
  { name: 'indeterminate', render: ({ testId }) => <Checkbox isIndeterminate testId={testId}>All topics</Checkbox> },
  { name: 'invalid', render: ({ testId }) => <Checkbox isInvalid errorMessage="Tick this to agree to the terms." testId={testId}>I agree to the terms</Checkbox> },
  { name: 'disabled', render: ({ testId }) => <Checkbox isDisabled testId={testId}>Locked by the owner</Checkbox> },
  { name: 'group', render: ({ testId }) => <CheckboxGroup label="Show notes that are" options={[{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }]} defaultValue={['open']} testId={testId} /> },
  { name: 'group, invalid', render: ({ testId }) => <CheckboxGroup label="Show notes that are" options={[{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }]} isInvalid errorMessage="Choose at least one." testId={testId} /> },
  { name: 'read-only, checked', render: ({ testId }) => <Checkbox isReadOnly defaultSelected testId={testId}>Email me a copy</Checkbox> },
  { name: 'read-only, unchecked', render: ({ testId }) => <Checkbox isReadOnly testId={testId}>Show resolved notes</Checkbox> },
  { name: 'disabled, checked', render: ({ testId }) => <Checkbox isDisabled defaultSelected testId={testId}>Locked by the owner</Checkbox> },
  { name: 'group, read-only', render: ({ testId }) => <CheckboxGroup label="Show notes that are" isReadOnly options={[{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }]} defaultValue={['open']} testId={testId} /> },
]
