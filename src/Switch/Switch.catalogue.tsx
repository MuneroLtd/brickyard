// Switch in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Switch } from './Switch'

export const states: CatalogueEntry['states'] = [
  { name: 'off', render: ({ testId }) => <Switch testId={testId}>Upload automatically</Switch> },
  { name: 'on', render: ({ testId }) => <Switch defaultSelected testId={testId}>Upload automatically</Switch> },
  { name: 'pending', render: ({ testId }) => <Switch defaultSelected isPending testId={testId}>Upload automatically</Switch> },
  { name: 'failed', render: ({ testId }) => <Switch errorMessage="Could not turn uploads on: the server is busy." testId={testId}>Upload automatically</Switch> },
  { name: 'disabled, with its reason', render: ({ testId }) => <Switch isDisabled disabledReason="Connect a storage account first." testId={testId}>Back up nightly</Switch> },
  { name: 'read-only, on', render: ({ testId }) => <Switch isReadOnly defaultSelected description="Set by the owner." testId={testId}>Back up nightly</Switch> },
  { name: 'read-only, off', render: ({ testId }) => <Switch isReadOnly testId={testId}>Back up nightly</Switch> },
  { name: 'disabled, on', render: ({ testId }) => <Switch isDisabled defaultSelected testId={testId}>Back up nightly</Switch> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  render: ({ testId }) => (
    <Switch
      testId={testId}
    >
      Send me a summary each morning
    </Switch>
  ),
}
