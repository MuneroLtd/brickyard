// Tooltip in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Icon } from '../Icon/Icon'
import { IconButton } from '../IconButton/IconButton'
import { Tooltip } from './Tooltip'
import styles from './Tooltip.module.css'

const trigger = <IconButton label="Export" icon={<Icon name="download" />} />
const NOTE = 'Runs every night at 02:00 too.'

export const states: CatalogueEntry['states'] = [
  { name: 'open', render: ({ testId }) => <Tooltip trigger={trigger} text={NOTE} isOpen onOpenChange={() => undefined} testId={testId} /> },
  { name: 'closed', render: ({ testId }) => <Tooltip trigger={trigger} text={NOTE} testId={testId} /> },
]

/** The open tooltip's look over its button, without the overlay, which a server cannot render. */
function Picture({ note = NOTE }: { readonly note?: string }) {
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 'var(--space-1-5)' }}>
      <div className={styles.tooltip}>{note}</div>
      {trigger}
    </div>
  )
}

export const example: CatalogueEntry['example'] = { picture: () => <Picture /> }

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = { render: () => <Picture note="Every night" /> }
