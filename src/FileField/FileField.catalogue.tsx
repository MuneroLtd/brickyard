// FileField in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { FileField, type FileFieldFile } from './FileField'

const MB = 1024 * 1024
const HINT = 'The one the supplier sent.'

const UPLOADS: readonly FileFieldFile[] = [
  { id: 'a', name: 'march-invoice.pdf', sizeBytes: 1.4 * MB, progress: 100 },
  { id: 'b', name: 'april-invoice.pdf', sizeBytes: 2.1 * MB, progress: 42 },
  { id: 'c', name: 'a-scan-of-the-delivery-note-and-every-signed-page-that-came-with-it.png', sizeBytes: 4.8 * MB, progress: 60, error: 'The connection was lost.' },
]
const CHOSEN: readonly FileFieldFile[] = [{ id: 'a', name: 'march-invoice.pdf', sizeBytes: 1.4 * MB }]

export const states: CatalogueEntry['states'] = [
  { name: 'empty, with its limits', render: ({ testId }) => <FileField label="Invoice" description={HINT} accept={['.pdf', '.png']} maxSizeBytes={5 * MB} testId={testId} /> },
  { name: 'chosen', render: ({ testId }) => <FileField label="Invoice" accept={['.pdf', '.png']} maxSizeBytes={5 * MB} files={CHOSEN} testId={testId} /> },
  { name: 'uploading: one done, one under way, one failed', render: ({ testId }) => <FileField label="Invoices" allowsMultiple files={UPLOADS} testId={testId} /> },
  { name: 'uploading', render: ({ testId }) => <FileField label="Invoices" allowsMultiple files={UPLOADS.slice(0, 2)} testId={testId} /> },
  { name: 'uploaded', render: ({ testId }) => <FileField label="Invoices" allowsMultiple files={UPLOADS.slice(0, 1)} testId={testId} /> },
  { name: 'invalid', render: ({ testId }) => <FileField label="Invoice" isInvalid errorMessage="Choose the invoice." testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <FileField label="Invoice" accept={['.pdf']} files={CHOSEN} isDisabled testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <FileField label="Invoice" files={CHOSEN} isReadOnly testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => <FileField name="invoice" label="Invoice" accept={['.pdf', '.png']} maxSizeBytes={5 * 1024 * 1024} testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <FileField label="Invoice" files={CHOSEN} />,
}
