// Dialog in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { cx } from '../utils'
import { Dialog, DialogActions, DialogBody, DialogTrigger } from './Dialog'
import styles from './Dialog.module.css'

export const states: CatalogueEntry['states'] = [
  {
    name: 'open',
    render: ({ testId }) => (
      <Dialog title="Delete this note?" role="alertdialog" isOpen onOpenChange={() => undefined} testId={testId}>
        <DialogBody>
          <p>The note is removed for everyone.</p>
        </DialogBody>
        <DialogActions>
          <Button>Keep it</Button>
          <Button variant="danger">Delete note</Button>
        </DialogActions>
      </Dialog>
    ),
  },
  {
    name: 'closed, with the button that opens it',
    render: ({ testId }) => (
      <DialogTrigger>
        <Button>Delete note…</Button>
        <Dialog title="Delete this note?" role="alertdialog" describedBy="why" testId={testId}>
          {({ close }) => (
            <>
              <DialogBody>
                <p id="why">The note is removed for everyone.</p>
              </DialogBody>
              <DialogActions>
                <Button onPress={close}>Keep it</Button>
                <Button variant="danger" onPress={close}>
                  Delete note
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      </DialogTrigger>
    ),
  },
]

/** The open dialog in place: its own styles without the overlay, which a server cannot render. */
export const example: CatalogueEntry['example'] = {
  picture: ({ size }) => (
    <div className={styles.scrim}>
      <div className={cx(styles.modal, size === 'lg' ? styles.lg : styles.md)}>
        <div className={styles.dialog}>
          <p className={styles.title}>Delete this note?</p>
          <DialogBody>
            <p>The note is removed for everyone.</p>
          </DialogBody>
          <DialogActions>
            <Button>Keep it</Button>
            <Button variant="danger">Delete note</Button>
          </DialogActions>
        </div>
      </div>
    </div>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'frame',
  render: () => (
    <div className={styles.scrim} style={{ padding: 'var(--space-3)', alignItems: 'center' }}>
      <div className={styles.modal}>
        <div className={styles.dialog} style={{ borderRadius: 'var(--radius-card)' }}>
          <p className={styles.title}>Delete it?</p>
          <DialogActions>
            <Button size="sm">No</Button>
            <Button size="sm" variant="danger">
              Yes
            </Button>
          </DialogActions>
        </div>
      </div>
    </div>
  ),
}
