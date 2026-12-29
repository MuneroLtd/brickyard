// Drawer in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { cx } from '../utils'
import { Drawer, DrawerTrigger } from './Drawer'
import styles from './Drawer.module.css'

export const states: CatalogueEntry['states'] = [
  { name: 'open', render: ({ testId }) => <Drawer title="Task 4" isOpen onOpenChange={() => undefined} actions={<Button variant="primary">Resolve</Button>} testId={testId}><p>The sign is cut off.</p></Drawer> },
  { name: 'loading', render: ({ testId }) => <Drawer title="Task 9" isOpen onOpenChange={() => undefined} isBusy testId={testId}><p>Loading the task…</p></Drawer> },
  {
    name: 'closed, with the button that opens it',
    render: ({ testId }) => (
      <DrawerTrigger>
        <Button>Open task 4</Button>
        <Drawer title="Task 4" actions={<Button variant="primary">Resolve</Button>} testId={testId}>
          <p>The sign is cut off.</p>
        </Drawer>
      </DrawerTrigger>
    ),
  },
]

/** The open drawer in place: its own styles without the overlay, which a server cannot render. */
export const example: CatalogueEntry['example'] = {
  picture: ({ placement }) => (
    <div className={styles.scrim}>
      <div className={cx(styles.modal, placement === 'bottom' ? styles.bottom : styles.end)}>
        <div className={styles.drawer}>
          <div className={styles.head}>
            <p className={styles.title}>Task 4</p>
            <span className={styles.hint}>Esc</span>
            <Button>Close</Button>
          </div>
          <div className={styles.body}>
            <p>The sign is cut off.</p>
          </div>
          <div className={styles.foot}>
            <Button variant="primary">Resolve</Button>
          </div>
        </div>
      </div>
    </div>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'frame',
  render: () => (
    <div className={styles.scrim} style={{ alignItems: 'stretch', justifyContent: 'flex-end' }}>
      <div className={styles.modal} style={{ inlineSize: '70%' }}>
        <div className={styles.drawer} style={{ borderRadius: 0 }}>
          <div className={styles.head}>
            <p className={styles.title}>Task 4</p>
          </div>
          <div className={styles.body}>
            <p>The sign is cut off.</p>
          </div>
        </div>
      </div>
    </div>
  ),
}
