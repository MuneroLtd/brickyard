// ChangeSet in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
// The states that only a press brings about are drawn by the view ChangeSet draws itself with.
import type { CatalogueEntry } from '../component-index'
import type { Actor } from '../internal/oversight'
import { type Change, ChangeSet, type ChangeSetProps } from './ChangeSet'
import { ChangeSetView } from './ChangeSetView'
import type { Mark } from './covered'
import { follow, mark, type Review, startReview, toggle } from './review'

const agent: Actor = { kind: 'agent', name: 'Tidy-up assistant', onBehalfOf: 'Mira Novak' }

const PRICES: Change = {
  id: 'prices',
  revision: '7',
  title: 'Raise the price of 12 products',
  target: 'Spring price list',
  effects: ['12 prices go up by 4%.', 'Open orders keep the old price.'],
  reversibility: 'undoable',
  risk: { level: 'standard' },
  requestedBy: agent,
}
const WITH_DETAILS: Change = { ...PRICES, details: 'Tea goes from 4.00 to 4.16, coffee from 5.50 to 5.72.' }
const LABELS: Change = {
  id: 'labels',
  revision: '3',
  title: 'Print new shelf labels',
  target: 'Leith shop',
  effects: ['12 labels are sent to the printer.'],
  reversibility: 'undoable',
  risk: { level: 'standard' },
  requestedBy: agent,
  dependsOn: ['prices'],
}
const EMAIL: Change = {
  id: 'email',
  revision: '2',
  title: 'Email 340 customers',
  target: 'Customers with an open order',
  effects: ['Each one gets the new prices.'],
  reversibility: 'permanent',
  risk: { level: 'high', reason: 'An email cannot be called back.' },
  requestedBy: agent,
  dependsOn: ['prices'],
}
const ARCHIVE: Change = {
  id: 'archive',
  revision: '1',
  title: 'Archive last spring’s price list',
  target: 'Price lists / Spring 2026',
  effects: [],
  reversibility: 'unknown',
  risk: { level: 'unknown' },
  requestedBy: agent,
}
const OLD_PRICES: Change = { ...PRICES, revision: '6', effects: ['9 prices go up by 4%.'] }
const CHANGES = [PRICES, LABELS, EMAIL, ARCHIVE]
/** Enough for most states: the index measures every element of every one. */
const TWO = [PRICES, EMAIL]

const BASE: ChangeSetProps = { label: 'Changes to the spring price list', changes: CHANGES, ifOneFails: 'stops', onSend: async () => undefined }

interface Opened {
  readonly open?: readonly Change[]
  /** Opened, and shut again. */
  readonly shut?: readonly Change[]
  readonly marks?: Readonly<Record<string, Mark>>
  /** The list as it was when they were opened. */
  readonly was?: readonly Change[]
  /** How many changes are drawn at first. */
  readonly rows?: number
}
/** A review in which some changes have been opened and marked. */
function After({ open = [], shut = [], marks = {}, was, ...props }: Partial<ChangeSetProps> & Opened) {
  const start = (now: Review): Review => {
    let review = was ? startReview(was) : now
    for (const change of [...open, ...shut]) review = toggle(review, change, true)
    for (const change of shut) review = toggle(review, change, false)
    for (const [id, choice] of Object.entries(marks)) review = mark(review, [id], choice)
    return follow(review, now.changes).review
  }
  return <ChangeSetView {...(BASE as ChangeSetProps)} {...props} start={start} />
}

const done = (status: NonNullable<Change['status']>, change: Change, statusDetail?: string): Change => ({ ...change, status, statusDetail })

const PRODUCTS: readonly Change[] = Array.from({ length: 12 }, (_, i) => ({ ...PRICES, id: `p${i}`, title: `Raise the price of product ${i + 1}` }))

export const states: CatalogueEntry['states'] = [
  { name: 'waiting, none opened', render: ({ testId }) => <ChangeSet {...BASE} testId={testId} /> },
  { name: 'one opened', render: ({ testId }) => <After changes={[WITH_DETAILS]} open={[WITH_DETAILS]} testId={testId} /> },
  { name: 'high risk, opened, and marked before what it needs', render: ({ testId }) => <After changes={TWO} open={[EMAIL]} marks={{ email: 'approve' }} testId={testId} /> },
  { name: 'marked, ready to send', render: ({ testId }) => <After changes={TWO} shut={TWO} marks={{ prices: 'approve', email: 'reject' }} testId={testId} /> },
  { name: 'changed while it was open', render: ({ testId }) => <After changes={[PRICES]} was={[OLD_PRICES]} open={[OLD_PRICES]} testId={testId} /> },
  { name: 'shown only in part', render: ({ testId }) => <After changes={[{ ...PRICES, isDetailsPartial: true }]} open={[PRICES]} testId={testId} /> },
  { name: 'sending', render: ({ testId }) => <After shut={[PRICES]} marks={{ prices: 'approve' }} changes={[PRICES]} isSending testId={testId} /> },
  { name: 'not sent', render: ({ testId }) => <After shut={[PRICES]} marks={{ prices: 'approve' }} changes={[PRICES]} error="The server did not answer. Your choices are still here." testId={testId} /> },
  { name: 'being applied', render: ({ testId }) => <ChangeSet {...BASE} changes={[done('applied', PRICES), done('applying', LABELS), done('approved', EMAIL)]} testId={testId} /> },
  {
    name: 'one failed halfway',
    render: ({ testId }) => (
      <ChangeSet {...BASE} changes={[done('applied', PRICES, 'At 14:02'), done('failed', LABELS, 'The printer did not answer.'), done('skipped', EMAIL)]} onRetry={async () => undefined} testId={testId} />
    ),
  },
  { name: 'all decided and applied', render: ({ testId }) => <ChangeSet {...BASE} changes={[done('applied', PRICES), done('rejected', EMAIL)]} testId={testId} /> },
  { name: 'out of date, and expired', render: ({ testId }) => <ChangeSet {...BASE} changes={[done('stale', PRICES), done('expired', EMAIL, 'Nobody decided by 15:00.')]} testId={testId} /> },
  {
    name: 'a long list',
    render: ({ testId }) => (
      <After
        rows={1}
        changes={PRODUCTS}
        shut={PRODUCTS.slice(0, 11)}
        marks={Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`p${i}`, 'approve' as const]))}
        testId={testId}
      />
    ),
  },
  { name: 'no changes', render: ({ testId }) => <ChangeSet {...BASE} changes={[]} testId={testId} /> },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <ChangeSet
      label="Changes to the spring price list"
      ifOneFails="stops"
      changes={[
        {
          id: 'prices',
          revision: '7',
          title: 'Raise the price of 12 products',
          target: 'Spring price list',
          effects: ['12 prices go up by 4%.'],
          reversibility: 'undoable',
          risk: { level: 'standard' },
          requestedBy: agent,
        },
        {
          id: 'email',
          revision: '2',
          title: 'Email 340 customers',
          target: 'Customers with an open order',
          effects: ['Each one gets the new prices.'],
          reversibility: 'permanent',
          risk: { level: 'high', reason: 'An email cannot be called back.' },
          requestedBy: agent,
          dependsOn: ['prices'],
        },
      ]}
      onSend={async () => undefined}
      testId={testId}
    />
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => <After changes={TWO} marks={{ prices: 'approve' }} />,
}
