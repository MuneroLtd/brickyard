// CommandPalette in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import dialogStyles from '../Dialog/Dialog.module.css'
import { fieldStyles } from '../internal/FieldParts'
import { SearchIcon } from '../internal/icons'
import { optionListStyles } from '../internal/OptionList'
import { Kbd } from '../Kbd/Kbd'
import { type KeyBindingTable, KeymapProvider } from '../Keymap'
import { cx } from '../utils'
import { type CommandAction, CommandPalette } from './CommandPalette'
import styles from './CommandPalette.module.css'

const BINDINGS: KeyBindingTable = [
  { id: 'actions', key: 'k', shift: false, repeat: false, description: 'Search actions' },
  { id: 'new-invoice', key: 'n', shift: false, repeat: false, description: 'New invoice' },
  { id: 'export', key: 'e', shift: true, repeat: false, description: 'Export this month' },
]

const ACTIONS: readonly CommandAction[] = [
  { id: 'new-invoice', label: 'New invoice', binding: 'new-invoice' },
  { id: 'export', label: 'Export this month', description: 'A CSV file of every invoice', binding: 'export' },
  { id: 'theme', label: 'Change theme' },
  { id: 'close-month', label: 'Close the month', disabledReason: 'Two invoices are still open.' },
]

const TWO = ACTIONS.slice(0, 1).concat(ACTIONS.slice(2, 3))
const nothing = () => undefined

export const states: CatalogueEntry['states'] = [
  {
    name: 'open',
    overPage: true,
    render: ({ testId }) => (
      <KeymapProvider bindings={BINDINGS}>
        <CommandPalette title="Search actions" actions={ACTIONS} onAction={nothing} placeholder="Invoice, export" isOpen testId={testId} />
      </KeymapProvider>
    ),
  },
  { name: 'open, with no actions', overPage: true, render: ({ testId }) => <CommandPalette title="Search actions" actions={[]} onAction={nothing} emptyText="There is nothing to do here yet." isOpen testId={testId} /> },
  {
    name: 'closed, with the button that opens it',
    render: ({ testId }) => (
      <KeymapProvider bindings={BINDINGS.slice(0, 2)}>
        <CommandPalette trigger={<Button>Actions</Button>} title="Search actions" shortcut="actions" actions={TWO} onAction={nothing} testId={testId} />
      </KeymapProvider>
    ),
  },
]

/** The open palette's look without the overlay, which a server cannot render. */
const picture = (
  <div className={dialogStyles.scrim}>
    <div className={cx(dialogStyles.modal, dialogStyles.md)}>
      <div className={dialogStyles.dialog}>
        <p className={dialogStyles.title}>Search actions</p>
        <div className={styles.palette}>
          <div className={styles.top}>
            <div className={cx(fieldStyles.group, styles.box)}>
              <SearchIcon size={18} className={styles.icon} />
            </div>
            <Button variant="quiet">Close</Button>
          </div>
          <div className={optionListStyles.list} style={{ paddingInline: 'calc(var(--space-1) + var(--space-2))' }}>
            {TWO.map(({ id, label }) => (
              <div key={id} className={optionListStyles.option}>
                <span className={optionListStyles.words}>{label}</span>
                {id === 'new-invoice' ? (
                  <span className={optionListStyles.end}>
                    <Kbd keys="N" />
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>
)

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = { picture: () => picture }

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = { fit: 'frame', render: () => <div style={{ blockSize: '18rem' }}>{picture}</div> }
