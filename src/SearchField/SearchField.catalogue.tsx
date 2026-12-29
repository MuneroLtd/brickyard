// SearchField in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { SearchField } from './SearchField'

export const states: CatalogueEntry['states'] = [
  { name: 'page', render: ({ testId }) => <SearchField label="Search notes" placeholder="Title or time" testId={testId} /> },
  { name: 'toolbar, with text', render: ({ testId }) => <SearchField label="Search projects" variant="toolbar" defaultValue="atlas" testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <SearchField label="Search notes" isDisabled testId={testId} /> },
  {
    name: 'invalid',
    render: ({ testId }) => (
      <SearchField label="Search notes" placeholder="Title or time" defaultValue="at" validate={(v) => (v.length < 3 ? 'Type at least 3 characters.' : null)} validationBehavior="aria" testId={testId} />
    ),
  },
  { name: 'read-only', render: ({ testId }) => <SearchField label="Search notes" placeholder="Title or time" isReadOnly testId={testId} /> },
  { name: 'read-only, with text', render: ({ testId }) => <SearchField label="Search notes" isReadOnly defaultValue="atlas" testId={testId} /> },
  { name: 'toolbar, read-only', render: ({ testId }) => <SearchField label="Search projects" variant="toolbar" isReadOnly defaultValue="atlas" testId={testId} /> },
  { name: 'disabled, with text', render: ({ testId }) => <SearchField label="Search notes" isDisabled defaultValue="atlas" testId={testId} /> },
  { name: 'invalid, with no words', render: ({ testId }) => <SearchField label="Search notes" isInvalid defaultValue="at" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <SearchField
      label="Search articles"
      placeholder="Title or author"
      onSubmit={() => undefined}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <SearchField label="Search notes" defaultValue="atlas" />,
}
