// Popover in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { Popover, PopoverSection } from './Popover'
import styles from './Popover.module.css'

const content = (
  <>
    <PopoverSection>
      <p>Signed in as Sam</p>
    </PopoverSection>
    <PopoverSection>
      <Button variant="quiet">Sign out</Button>
    </PopoverSection>
  </>
)

export const states: CatalogueEntry['states'] = [
  {
    name: 'open',
    render: ({ testId }) => (
      <Popover trigger={<Button>Account</Button>} title="Account" isOpen onOpenChange={() => undefined} testId={testId}>
        {content}
      </Popover>
    ),
  },
  {
    name: 'closed',
    render: ({ testId }) => (
      <Popover trigger={<Button>Account</Button>} title="Account" testId={testId}>
        {content}
      </Popover>
    ),
  },
]

/** The open popover in place: its own styles without the overlay, which a server cannot render. */
export const example: CatalogueEntry['example'] = {
  picture: () => (
    <div className={styles.popover}>
      <div className={styles.dialog}>
        <p className={styles.title}>Account</p>
        {content}
      </div>
    </div>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  render: () => (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 'var(--space-1)' }}>
      <Button size="sm">Account</Button>
      <div className={styles.popover}>
        <div className={styles.dialog}>
          <PopoverSection>
            <p>Signed in as Sam</p>
          </PopoverSection>
        </div>
      </div>
    </div>
  ),
}
