// AccessGrant in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import type { Actor } from '../internal/oversight'
import { AccessGrant, type AccessPeriod, type AccessPermission } from './AccessGrant'

const agent: Actor = { kind: 'agent', name: 'Refund helper', onBehalfOf: 'Mira Novak' }
const READ: AccessPermission = { id: 'read', label: 'Read orders', target: 'All orders', risk: { level: 'standard' } }
const REFUND: AccessPermission = { id: 'refund', label: 'Refund orders', target: 'Orders under £50', risk: { level: 'high', reason: 'Money leaves the account.' } }
const EXPORT: AccessPermission = { id: 'export', label: 'Export customers', target: 'The customer list', risk: { level: 'unknown' } }
const PERIODS: readonly AccessPeriod[] = [
  { id: 'hour', label: 'For 1 hour' },
  { id: 'open', label: 'Until I remove it', isOpenEnded: true },
]
const BASE = {
  requestedBy: agent,
  reason: 'To refund late parcels',
  permissions: [READ, REFUND],
  periods: PERIODS,
  timeZone: 'Europe/London',
  revokeEffect: 'It ends at once. Past refunds stay.',
  onGrant: () => undefined,
  onDeny: () => undefined,
  onRevoke: () => undefined,
}
const GRANTED = { status: 'granted', granted: ['read'], endsAt: '2026-12-26T15:02:00Z' } as const

export const states: CatalogueEntry['states'] = [
  { name: 'waiting, nothing chosen', render: ({ testId }) => <AccessGrant {...BASE} testId={testId} /> },
  { name: 'waiting, with a risk not known', render: ({ testId }) => <AccessGrant {...BASE} permissions={[EXPORT]} testId={testId} /> },
  { name: 'denying', render: ({ testId }) => <AccessGrant {...BASE} pendingChoice="deny" testId={testId} /> },
  { name: 'not granted', render: ({ testId }) => <AccessGrant {...BASE} error={{ choice: 'grant', reason: 'The server did not answer.' }} testId={testId} /> },
  { name: 'granted in part', render: ({ testId }) => <AccessGrant {...BASE} {...GRANTED} statusDetail="By Mira Novak on 26 December 2026" testId={testId} /> },
  { name: 'granted with no end', render: ({ testId }) => <AccessGrant {...BASE} status="granted" granted={['read', 'refund']} endsAt={null} testId={testId} /> },
  { name: 'not revoked', render: ({ testId }) => <AccessGrant {...BASE} {...GRANTED} error={{ choice: 'revoke', reason: 'The server did not answer.' }} testId={testId} /> },
  { name: 'denied', render: ({ testId }) => <AccessGrant {...BASE} status="denied" testId={testId} /> },
  { name: 'expired', render: ({ testId }) => <AccessGrant {...BASE} status="expired" testId={testId} /> },
  { name: 'revoked', render: ({ testId }) => <AccessGrant {...BASE} status="revoked" testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <AccessGrant
      requestedBy={{ kind: 'agent', name: 'Refund helper', onBehalfOf: 'Mira Novak' }}
      reason="To refund late parcels"
      permissions={[
        { id: 'read', label: 'Read orders', target: 'All orders', risk: { level: 'standard' } },
        { id: 'refund', label: 'Refund orders', target: 'Orders under £50', risk: { level: 'high', reason: 'Money leaves the account.' } },
      ]}
      periods={[
        { id: 'hour', label: 'For 1 hour' },
        { id: 'open', label: 'Until I remove it', isOpenEnded: true },
      ]}
      timeZone="Europe/London"
      revokeEffect="It ends at once. Past refunds stay."
      onGrant={async () => undefined}
      onDeny={async () => undefined}
      onRevoke={async () => undefined}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <AccessGrant {...BASE} reason={undefined} permissions={[REFUND]} />,
}
