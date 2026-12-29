// Tree in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { Icon } from '../Icon/Icon'
import { Tree, type TreeItem } from './Tree'

const FOLDER = <Icon name="folder" size="sm" />
const FILE = <Icon name="file" size="sm" />
const FOLDERS: readonly TreeItem[] = [
  {
    id: 'designs',
    label: 'Designs',
    icon: FOLDER,
    children: [
      { id: 'covers', label: 'Covers', icon: FOLDER, children: [{ id: 'spring', label: 'Spring.pdf', icon: FILE, description: 'Changed 12 March' }] },
      { id: 'posters', label: 'Posters', icon: FOLDER, children: [] },
    ],
  },
  { id: 'invoices', label: 'Invoices', icon: FOLDER, hasChildren: true },
  { id: 'notes', label: 'Notes.txt', icon: FILE },
]
const DEEP: readonly TreeItem[] = [
  { id: 'a', label: 'Every department', children: [{ id: 'b', label: 'Kitchen and dining', children: [{ id: 'c', label: 'Coffee and tea', children: [{ id: 'd', label: 'Hand grinders', children: [{ id: 'e', label: 'Replacement burrs for travel grinders' }] }] }] }] },
]

export const states: CatalogueEntry['states'] = [
  { name: 'branches open and closed', render: ({ testId }) => <Tree label="Files" items={FOLDERS} defaultExpandedKeys={['designs', 'covers']} testId={testId} /> },
  { name: 'one item chosen', render: ({ testId }) => <Tree label="Files" items={FOLDERS} selectionMode="single" defaultExpandedKeys={['designs']} defaultSelectedKey="covers" testId={testId} /> },
  { name: 'a branch loading', render: ({ testId }) => <Tree label="Files" items={FOLDERS.slice(1)} defaultExpandedKeys={['invoices']} testId={testId} /> },
  { name: 'a branch that failed to load', render: ({ testId }) => <Tree label="Files" items={[{ id: 'invoices', label: 'Invoices', icon: FOLDER, hasChildren: true, loadError: 'The folder could not be loaded.' }]} defaultExpandedKeys={['invoices']} testId={testId} /> },
  { name: 'a branch with nothing in it', render: ({ testId }) => <Tree label="Files" items={[{ id: 'posters', label: 'Posters', icon: FOLDER, children: [] }]} defaultExpandedKeys={['posters']} testId={testId} /> },
  { name: 'an item that cannot be chosen', render: ({ testId }) => <Tree label="Files" items={[{ id: 'archive', label: 'Archive', icon: FOLDER, disabledReason: 'Only an owner can use it.' }, { id: 'notes', label: 'Notes.txt', icon: FILE }]} selectionMode="single" testId={testId} /> },
  {
    name: 'many levels in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '18rem' }}>
        <Tree label="Departments" items={DEEP} defaultExpandedKeys={['a', 'b', 'c', 'd']} testId={testId} />
      </div>
    ),
  },
  { name: 'loading', render: ({ testId }) => <Tree label="Files" items={[]} isBusy testId={testId} /> },
  { name: 'empty', render: ({ testId }) => <Tree label="Files" items={[]} emptyText="No files yet." testId={testId} /> },
  { name: 'failed to load', render: ({ testId }) => <Tree label="Files" items={[]} error={<LoadFailure title="The files could not be loaded." onRetry={() => undefined}>The server did not answer.</LoadFailure>} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Tree
      label="Files"
      items={[
        {
          id: 'designs',
          label: 'Designs',
          children: [
            { id: 'cover', label: 'Cover' },
            { id: 'poster', label: 'Poster' },
          ],
        },
        { id: 'notes', label: 'Notes.txt' },
      ]}
      defaultExpandedKeys={['designs']}
      selectionMode="single"
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <Tree label="Files" items={FOLDERS} defaultExpandedKeys={['designs']} />,
}
