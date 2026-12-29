// SecretField in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { SecretField } from './SecretField'

/**
 * Presses the button once, so the state is drawn shown. By key: React Aria takes a scripted click for a screen reader's,
 * and then waits a frame before it moves focus, in this page and in every state measured after this one.
 */
const reveal = (root: HTMLElement | null) => {
  if (!root || root.dataset.pressed) return
  root.dataset.pressed = 'true'
  const button = root.querySelector('button')
  for (const type of ['keydown', 'keyup']) button?.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', bubbles: true, cancelable: true }))
}

export const states: CatalogueEntry['states'] = [
  { name: 'current password', render: ({ testId }) => <SecretField label="Password" purpose="current-password" testId={testId} /> },
  { name: 'new password, with a hint', render: ({ testId }) => <SecretField label="New password" purpose="new-password" description="At least 12 characters." defaultValue="tin-lamp-harbour" testId={testId} /> },
  {
    name: 'shown',
    render: ({ testId }) => (
      <div ref={reveal}>
        <SecretField label="New password" purpose="new-password" defaultValue="tin-lamp-harbour" testId={testId} />
      </div>
    ),
  },
  { name: 'secret, never shown', render: ({ testId }) => <SecretField label="API key" purpose="secret" description="Copy it from your account page. It is not shown again." testId={testId} /> },
  { name: 'invalid', render: ({ testId }) => <SecretField label="New password" purpose="new-password" defaultValue="lamp" isInvalid errorMessage="Use at least 12 characters." testId={testId} /> },
  { name: 'read-only', render: ({ testId }) => <SecretField label="Recovery code" purpose="secret" canReveal isReadOnly defaultValue="7K2F-91QX" testId={testId} /> },
  { name: 'disabled', render: ({ testId }) => <SecretField label="Password" purpose="current-password" isDisabled testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => <SecretField name="password" label="Password" purpose="current-password" isRequired errorMessage="Enter your password." testId={testId} />,
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <SecretField label="Password" purpose="current-password" defaultValue="tin-lamp" />,
}
