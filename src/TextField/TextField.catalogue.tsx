// TextField in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { TextField } from './TextField'

export const states: CatalogueEntry['states'] = [
  { name: 'with a hint', render: ({ testId }) => <TextField label="Project name" description="As clients see it." testId={testId} /> },
  { name: 'multiline', render: ({ testId }) => <TextField label="Note" multiline rows={3} testId={testId} /> },
  { name: 'invalid', render: ({ testId }) => <TextField label="Email" defaultValue="sam" isInvalid errorMessage="Enter an email address with an @." testId={testId} /> },
  { name: 'mono, no spell check', render: ({ testId }) => <TextField label="Frequency" variant="mono" defaultValue="433.920" testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <TextField label="Account id" isReadOnly defaultValue="acc-2041" testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <TextField label="Owner" isDisabled defaultValue="Sam" testId={testId} /> },
  { name: 'disabled, empty, with a placeholder', render: ({ testId }) => <TextField label="Owner" isDisabled placeholder="Sam Hill" testId={testId} /> },
  { name: 'multiline, read-only', render: ({ testId }) => <TextField label="Note" multiline rows={3} isReadOnly defaultValue="Deliver to the side gate." testId={testId} /> },
  { name: 'multiline, grows', render: ({ testId }) => <TextField label="Aim" multiline grows rows={2} maxRows={6} defaultValue="More people book a visit from the home page, and they find the opening hours without phoning us." testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <TextField
      name="title"
      label="Title"
      description="What is wrong, in short."
      isRequired
      errorMessage="Enter a title."
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <TextField label="Note" multiline rows={2} defaultValue="The sign is cut off." />,
}
