// InlineEdit in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
// The states that only a press brings about are drawn by the view InlineEdit draws itself with.
import type { CatalogueEntry } from '../component-index'
import { InlineEditView } from '../internal/InlineEditView'
import { InlineEdit } from './InlineEdit'

export const states: CatalogueEntry['states'] = [
  { name: 'reading', render: ({ testId }) => <InlineEdit label="Project name" defaultValue="Harbour refit" onSave={() => undefined} testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <InlineEdit label="Project name" onSave={() => undefined} testId={testId} /> },
  { name: 'editing', render: ({ testId }) => <InlineEditView label="Project name" description="Everyone on the project sees it." text="Harbour refit" draft="Harbour refit 2" testId={testId} /> },
  { name: 'saving', render: ({ testId }) => <InlineEditView label="Project name" text="Harbour refit" draft="Harbour refit 2" isSaving testId={testId} /> },
  {
    name: 'refused',
    render: ({ testId }) => <InlineEditView label="Project name" text="Harbour refit" draft="Quay" problem={{ message: 'Another project has this name.', refused: true }} testId={testId} />,
  },
  {
    name: 'failed',
    render: ({ testId }) => <InlineEditView label="Project name" text="Harbour refit" draft="Harbour refit 2" problem={{ message: 'Not saved. Try again.', refused: false }} testId={testId} />,
  },
  { name: 'disabled', render: ({ testId }) => <InlineEdit label="Project name" defaultValue="Harbour refit" isDisabled onSave={() => undefined} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <InlineEdit
      label="Project name"
      defaultValue="Harbour refit"
      onSave={() => undefined}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <InlineEdit label="Project name" defaultValue="Harbour" onSave={() => undefined} />,
}
