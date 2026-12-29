// Card in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Row, RowList } from '../RowList/RowList'
import { Button } from '../Button/Button'
import { Skeleton } from '../Skeleton/Skeleton'
import { StatusLine } from '../StatusLine/StatusLine'
import { Tag } from '../Tag/Tag'
import { Card, CardSection } from '.'

export const states: CatalogueEntry['states'] = [
  { name: 'heading, sub-line, actions', render: ({ testId }) => <Card title="Orders" sub="12 open" actions={<Button size="sm">Refresh</Button>} testId={testId}><p>One kind of content per card.</p></Card> },
  { name: 'the whole card is a link', render: ({ testId }) => <Card title="Atlas" sub="project" href="/projects/atlas" testId={testId}><p>Planning for the spring release.</p></Card> },
  { name: 'a status beside the heading', render: ({ testId }) => <Card title="Northfield Joinery" status={<Tag tone="warning">overdue</Tag>} sub="3 invoices" actions={<Button size="sm" variant="quiet">Export</Button>} testId={testId}><p>Three open invoices, the oldest due on 30 December.</p></Card> },
  { name: 'a status on a whole-card link', render: ({ testId }) => <Card title="Harbour Lane" status={<Tag tone="success">linked</Tag>} sub="project" href="/projects/harbour-lane" testId={testId}><p>Shopfront refit for a corner unit.</p></Card> },
  { name: 'a named region', render: ({ testId }) => <Card title="Storage" region testId={testId}><p>Named by its heading, so it is a landmark.</p></Card> },
  { name: 'loading', render: ({ testId }) => <Card title="Stats" isBusy testId={testId}><p>Loading…</p></Card> },
  {
    name: 'a footer of actions',
    render: ({ testId }) => (
      <Card title="Team members" sub="4 of 10 seats" testId={testId} footer={<><Button variant="quiet">Cancel invite</Button><Button>Resend invite</Button><Button variant="primary">Invite someone</Button></>}>
        <p>Four people can edit this project.</p>
      </Card>
    ),
  },
  {
    name: 'full-width footer buttons',
    render: ({ testId }) => (
      <Card title="Team members" sub="4 of 10 seats" testId={testId} footer={<><Button fullWidth>Resend invite</Button><Button variant="primary" fullWidth>Invite someone</Button></>}>
        <p>Each takes the whole row while the card is narrow.</p>
      </Card>
    ),
  },
  {
    name: 'a status line first in the footer',
    render: ({ testId }) => (
      <Card title="Notifications" sub="email · weekly" testId={testId} footer={<><StatusLine message="Saved 2 minutes ago." /><Button variant="primary">Save</Button></>}>
        <p>A weekly summary of new comments.</p>
      </Card>
    ),
  },
  {
    name: 'sections, titled and untitled, then a footer',
    render: ({ testId }) => (
      <Card title="Invoice" sub="due 30 December" testId={testId} footer={<Button variant="primary">Mark as paid</Button>}>
        <p>Second fix, kitchen refit.</p>
        <CardSection id="address" title="Billing address"><p>12 Canal Wharf, Unit 4B</p></CardSection>
        <CardSection id="note"><p>Paid by bank transfer.</p></CardSection>
      </Card>
    ),
  },
  {
    name: 'loading, with sections and a footer',
    render: ({ testId }) => (
      <Card title="Invoice" isBusy testId={testId} footer={<Button variant="primary" isDisabled>Mark as paid</Button>}>
        <Skeleton variant="text" lines={2} label="Loading the invoice" />
        <CardSection id="address" title="Billing address"><Skeleton variant="text" lines={2} /></CardSection>
      </Card>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <Card
      title="Recent orders"
      sub="newest first"
      status={
        <Tag tone="warning">1 to pack</Tag>
      }
      actions={
        <Button size="sm">Export</Button>
      }
      padding="none"
      testId={testId}
    >
      <RowList label="Recent orders">
        <Row
          id="1042"
          title="Order 1042"
          meta="Mira Okafor · 3 items"
        />
        <Row
          id="1041"
          title="Order 1041"
          meta="Harbour Lane · 12 items"
        />
      </RowList>
    </Card>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <Card title="Order 1042">
      <p>Three items, to pack.</p>
    </Card>
  ),
}
