// Toast in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { ReactNode } from 'react'
import { Button } from '../Button/Button'
import type { CatalogueEntry } from '../component-index'
import { CloseIcon, SuccessIcon } from '../internal/icons'
import { cx } from '../utils'
import { ToastRegion } from './Toast'
import styles from './Toast.module.css'
import { createToasts, type ToastMessage, type Toasts } from './toasts'

const MARCH: ToastMessage = { id: 'export-march', title: 'The March export is ready.', tone: 'success' }

/** Messages as they stand once these have been shown. */
function showing(...messages: ToastMessage[]): Toasts {
  const toasts = createToasts()
  for (const m of messages) toasts.show(m)
  return toasts
}

const none = createToasts()

function Show({ toasts, message, children }: { readonly toasts: Toasts; readonly message: ToastMessage; readonly children: ReactNode }) {
  return <Button onPress={() => toasts.show(message)}>{children}</Button>
}

export const states: CatalogueEntry['states'] = [
  { name: 'no messages', render: ({ testId }) => <ToastRegion toasts={none} testId={testId} /> },
  { name: 'one message', overPage: true, render: ({ testId }) => <ToastRegion toasts={showing({ ...MARCH, action: { label: 'Open it', href: '#march' } })} testId={testId} /> },
  {
    name: 'a failure and others',
    overPage: true,
    render: ({ testId }) => (
      <ToastRegion
        toasts={showing(MARCH, { id: 'import', title: 'Import paused.', text: 'It goes on when you are online again.' }, { id: 'sync', title: 'Sync failed.', text: 'The server did not answer.', tone: 'danger', action: { label: 'Try again', onPress: () => undefined } })}
        testId={testId}
      />
    ),
  },
]

const live = createToasts()

/** The look of one message in its place, which a server can render. */
function Picture() {
  return (
    <div className={cx(styles.toast, styles.success)} style={{ maxWidth: 'var(--size-popover)', border: '1px solid var(--border-control)', borderRadius: 'var(--radius-card)', background: 'var(--surface-overlay)' }}>
      <span className={styles.icon}>
        <SuccessIcon size={18} />
      </span>
      <div className={styles.words}>
        <b className={styles.title}>{MARCH.title}</b>
      </div>
      <span className={styles.icon}>
        <CloseIcon size={18} />
      </span>
    </div>
  )
}

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  dataState: 'empty',
  render: ({ testId }) => (
    <>
      <Show toasts={live} message={MARCH}>
        Export March
      </Show>
      <ToastRegion toasts={live} testId={testId} />
    </>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = { render: () => <Picture /> }
