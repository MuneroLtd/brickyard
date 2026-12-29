// ActionReview in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { ActionReview, type ActionReviewProps } from './ActionReview'

const DELETE: ActionReviewProps = {
  action: 'Delete 14 recordings',
  target: 'Archive / March',
  effects: ['14 recordings are deleted.', 'Links to them stop working.'],
  reversibility: 'permanent',
  requestedBy: 'Tidy-up assistant',
  onApprove: () => undefined,
  onReject: () => undefined,
}

export const states: CatalogueEntry['states'] = [
  { name: 'waiting, permanent', render: ({ testId }) => <ActionReview {...DELETE} statusDetail="Expires today at 15:00" testId={testId} /> },
  {
    name: 'waiting, can be undone',
    render: ({ testId }) => (
      <ActionReview
        action="Move 3 orders to Packing"
        target="Orders 1042, 1043 and 1044"
        effects={['The packing team sees them at once.']}
        reversibility="undoable"
        onApprove={async () => undefined}
        onReject={async () => undefined}
        testId={testId}
      />
    ),
  },
  {
    name: 'waiting, not known whether it can be undone, no effects given',
    render: ({ testId }) => <ActionReview {...DELETE} action="Run a script on the files" effects={[]} reversibility="unknown" testId={testId} />,
  },
  { name: 'approving', render: ({ testId }) => <ActionReview {...DELETE} pendingChoice="approve" testId={testId} /> },
  { name: 'rejecting', render: ({ testId }) => <ActionReview {...DELETE} pendingChoice="reject" testId={testId} /> },
  { name: 'failed', render: ({ testId }) => <ActionReview {...DELETE} error="The server did not answer. Nothing was deleted." testId={testId} /> },
  { name: 'approved', render: ({ testId }) => <ActionReview {...DELETE} status="approved" statusDetail="By Mira Novak, 14:02" testId={testId} /> },
  { name: 'rejected', render: ({ testId }) => <ActionReview {...DELETE} status="rejected" statusDetail="By Mira Novak, 14:02" testId={testId} /> },
  { name: 'expired', render: ({ testId }) => <ActionReview {...DELETE} status="expired" statusDetail="Nobody decided by 15:00. Nothing was deleted." testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <ActionReview
      action="Delete 14 recordings"
      target="Archive / March"
      effects={[
        '14 recordings are deleted.',
        'Links to them stop working.',
      ]}
      reversibility="permanent"
      requestedBy="Tidy-up assistant"
      onApprove={async () => undefined}
      onReject={async () => undefined}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <ActionReview action="Delete 14 recordings" target="Archive / March" effects={['Links to them stop working.']} reversibility="permanent" onApprove={() => undefined} onReject={() => undefined} />
  ),
}
