// Button in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Cluster } from '../Cluster/Cluster'
import { Icon } from '../Icon'
import { Button } from './Button'

export const states: CatalogueEntry['states'] = [
  { name: 'idle', render: ({ testId }) => <Button variant="primary" testId={testId}>Save note</Button> },
  { name: 'pending', render: ({ testId }) => <Button variant="primary" isPending testId={testId}>Saving note…</Button> },
  {
    name: 'at rest and pending: the same width, with and without an icon, and small',
    render: ({ testId }) => (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        <Button testId={testId}>Export</Button>
        <Button isPending>Export</Button>
        <Button icon={<Icon name="refresh" size="sm" />}>Refresh</Button>
        <Button icon={<Icon name="refresh" size="sm" />} isPending>
          Refresh
        </Button>
        <Button size="sm">Retry</Button>
        <Button size="sm" isPending>
          Retry
        </Button>
      </div>
    ),
  },
  {
    name: 'held to one line (lineClamp)',
    render: ({ testId }) => (
      <div style={{ maxInlineSize: '12rem' }}>
        <Button variant="quiet" icon={<Icon name="user" />} lineClamp={1} testId={testId}>
          Alexandra Papadopoulou-Fitzgerald
        </Button>
      </div>
    ),
  },
  { name: 'disabled', render: ({ testId }) => <Button isDisabled testId={testId}>Publish</Button> },
  {
    name: 'refused with a reason (disabledReason)',
    render: ({ testId }) => (
      <Button variant="primary" disabledReason="Waits for Finance to approve: 2 of 3 approvals so far." testId={testId}>
        Publish report
      </Button>
    ),
  },
  {
    name: 'a link (href) refused with a reason',
    render: ({ testId }) => (
      <Button href="/reports/final" disabledReason="The final version opens once it is published." testId={testId}>
        Open the final version
      </Button>
    ),
  },
  { name: 'a link (href), with a detail', render: ({ testId }) => <Button href="/projects" detail="Project" testId={testId}>Harbour</Button> },
  {
    name: 'beside long text, in a row that does not wrap',
    render: ({ testId }) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <span>The spring catalogue has three pages without a caption, and the printer needs them by Friday.</span>
        <Button testId={testId}>Add captions</Button>
      </div>
    ),
  },
  {
    name: 'in a Cluster beside long text, with a detail',
    render: ({ testId }) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <span>The spring catalogue has three pages without a caption, and the printer needs them by Friday.</span>
        <Cluster gap="2">
          <Button detail="Project" testId={testId}>
            Harbour
          </Button>
          <Button>Reconcile</Button>
        </Cluster>
      </div>
    ),
  },
  {
    name: 'a word too long for a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '12rem' }}>
        <Button testId={testId}>Donaudampfschifffahrtselektrizitaetenhauptbetriebswerk</Button>
      </div>
    ),
  },
]
