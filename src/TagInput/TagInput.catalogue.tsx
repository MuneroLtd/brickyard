// TagInput in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { TagInput } from './TagInput'

const TO = ['ada@example.com', 'alan@example.com']
const HINT = 'Press Enter after each one.'

export const states: CatalogueEntry['states'] = [
  { name: 'empty, with a hint', render: ({ testId }) => <TagInput label="Recipients" description={HINT} testId={testId} /> },
  { name: 'with tags', render: ({ testId }) => <TagInput label="Recipients" description={HINT} name="to" defaultValue={TO} testId={testId} /> },
  { name: 'many tags, one of them long', render: ({ testId }) => <TagInput label="Recipients" defaultValue={[...TO, 'the-long-name-of-a-shared-mailbox-in-accounts@example.com', 'grace@example.com', 'mary@example.com']} testId={testId} /> },
  { name: 'invalid', render: ({ testId }) => <TagInput label="Recipients" isInvalid errorMessage="Add at least one address." testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <TagInput label="Recipients" defaultValue={TO} isDisabled testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <TagInput label="Recipients" defaultValue={TO} isReadOnly testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => <TagInput name="to" label="Recipients" description={HINT} defaultValue={['ada@example.com']} maxTags={5} testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <TagInput label="Labels" defaultValue={['fragile', 'gift']} />,
}
