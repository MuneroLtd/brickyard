// TypedConfirm in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { TextField } from '../TextField/TextField'
import { Button } from '../Button/Button'
import { TypedConfirm } from './TypedConfirm'

export const states: CatalogueEntry['states'] = [
  {
    name: 'waiting for the word',
    render: ({ testId }) => (
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={() => undefined} onCancel={() => undefined} testId={testId}>
        <p>Every record before 1 March is deleted.</p>
      </TypedConfirm>
    ),
  },
  {
    name: 'starting on Cancel',
    render: ({ testId }) => (
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={() => undefined} onCancel={() => undefined} initialFocus="cancel" testId={testId}>
        <p>Every record before 1 March is deleted.</p>
      </TypedConfirm>
    ),
  },
  {
    name: 'in a page, where nothing takes focus',
    render: ({ testId }) => (
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={false} onConfirm={() => undefined} onCancel={() => undefined} initialFocus="none" testId={testId}>
        <p>Every record before 1 March is deleted.</p>
      </TypedConfirm>
    ),
  },
  {
    name: 'pending',
    render: ({ testId }) => (
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending onConfirm={() => undefined} onCancel={() => undefined} testId={testId}>
        <p>Every record before 1 March is deleted.</p>
      </TypedConfirm>
    ),
  },
]

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
      <TextField label="Type PURGE" defaultValue="PURGE" />
      <Button variant="danger">Purge records</Button>
    </div>
  ),
}
