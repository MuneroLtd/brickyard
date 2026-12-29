// Menu in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { Icon } from '../Icon/Icon'
import { IconButton } from '../IconButton/IconButton'
import { Menu, type MenuItem } from './Menu'
import styles from './Menu.module.css'

const ITEMS = [
  { id: 'rename', label: 'Rename', icon: <Icon name="edit" size="sm" /> },
  { id: 'move', label: 'Move to a folder', description: 'Its link stays the same.', icon: <Icon name="folder" size="sm" /> },
  { id: 'publish', label: 'Publish', disabledReason: 'Waits for Finance to approve.', icon: <Icon name="upload" size="sm" /> },
  { id: 'delete', label: 'Delete note', tone: 'danger', icon: <Icon name="trash" size="sm" /> },
] as const satisfies readonly MenuItem[]

/** The menu of the usage code. */
const USAGE = [ITEMS[0], ITEMS[2], ITEMS[3]]

const SECTIONS = [
  { id: 'note', title: 'This note', items: [{ id: 'rename', label: 'Rename' }, { id: 'history', label: 'Open its history', href: '#history' }] },
  { id: 'remove', title: 'Remove', items: [{ id: 'archive', label: 'Archive note' }, { id: 'delete', label: 'Delete note', tone: 'danger' }] },
] as const

const trigger = <Button iconEnd={<Icon name="chevron-down" size="sm" />}>Note actions</Button>

export const states: CatalogueEntry['states'] = [
  { name: 'open', render: ({ testId }) => <Menu trigger={trigger} items={ITEMS} isOpen onOpenChange={() => undefined} testId={testId} /> },
  { name: 'open, in sections', render: ({ testId }) => <Menu trigger={<IconButton label="Note actions" icon={<Icon name="more" />} />} sections={SECTIONS} isOpen onOpenChange={() => undefined} testId={testId} /> },
  { name: 'closed', render: ({ testId }) => <Menu trigger={trigger} items={USAGE} testId={testId} /> },
]

/** The open menu's look without the overlay, which a server cannot render. */
function Picture({ items }: { readonly items: readonly MenuItem[] }) {
  return (
    <div className={styles.popover}>
      <div className={styles.menu}>
        {items.map((i) => (
          <div key={i.id} className={styles.item} data-tone={i.tone} aria-disabled={i.disabledReason ? true : undefined}>
            <span className={styles.icon}>{i.icon}</span>
            <span className={styles.words}>
              <span>{i.label}</span>
              {i.description || i.disabledReason ? <span className={styles.description}>{i.description ?? i.disabledReason}</span> : null}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export const example: CatalogueEntry['example'] = {
  picture: () => <Picture items={USAGE} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => <Picture items={[ITEMS[0], ITEMS[3]]} />,
}
