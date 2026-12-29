// RowList in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import { Avatar } from '../Avatar/Avatar'
import type { CatalogueEntry } from '../component-index'
import { Button } from '../Button/Button'
import { Card } from '../Card/Card'
import { Icon } from '../Icon/Icon'
import { Tag } from '../Tag/Tag'
import { tid } from '../utils'
import { LoadFailure } from '../EmptyState/LoadFailure'
import { Row, RowList } from './RowList'

export const states: CatalogueEntry['states'] = [
  {
    name: 'rows: actions, a link, selected, a note',
    render: ({ testId }) => (
      <RowList label="Notes" testId={testId}>
        <Row id="n1" title="Sign cut off" meta="00:41" actions={<Button size="sm">Resolve</Button>} testId={tid(testId, 'row')} />
        <Row id="n2" href="/notes/n2" title="Logo too small" meta="01:10" isSelected testId={tid(testId, 'row')} />
        <Row id="n3" time="14:02 UTC" testId={tid(testId, 'row')}>
          Export finished.
        </Row>
      </RowList>
    ),
  },
  {
    name: 'link rows held to two lines',
    render: ({ testId }) => (
      <RowList label="Errors" testId={testId}>
        <Row id="e1" href="/errors/e1" title="Upload failed" meta="14:02" lineClamp={2} testId={tid(testId, 'row')}>
          The storage server refused the file because the request took longer than the thirty seconds it allows for one upload.
        </Row>
      </RowList>
    ),
  },
  { name: 'empty', render: ({ testId }) => <RowList label="Notes" emptyText="No notes yet." testId={testId} /> },
  { name: 'loading', render: ({ testId }) => <RowList label="Notes" isBusy testId={testId} /> },
  {
    name: 'named by a heading, loading in its own words',
    render: ({ testId }) => (
      <>
        <h2 id="catalogue-notes-heading">Notes</h2>
        <RowList labelledBy="catalogue-notes-heading" isBusy loadingText="Fetching notes…" testId={testId} />
      </>
    ),
  },
  {
    name: 'failed rows: named, link and note',
    render: ({ testId }) => (
      <RowList label="Exports" testId={testId}>
        <Row id="x1" title="Payroll export" meta="14:02 · 1,204 rows" tone="danger" end={<Tag tone="danger">failed</Tag>} actions={<Button size="sm" variant="quiet">Retry</Button>} testId={tid(testId, 'row')} />
        <Row id="x2" href="#x2" title="Invoices export" meta="13:40 · 312 rows" tone="danger" end={<Tag tone="danger">failed</Tag>} testId={tid(testId, 'row')} />
        <Row id="x3" title="Ledger export" meta="11:15 · 86 rows" end={<Tag tone="success">done</Tag>} testId={tid(testId, 'row')} />
        <Row id="x4" time="09:58 UTC" tone="danger" testId={tid(testId, 'row')}>
          Failed: the archive could not be written.
        </Row>
      </RowList>
    ),
  },
  {
    name: 'selected rows, neutral and failed',
    render: ({ testId }) => (
      <RowList label="Imports" testId={testId}>
        <Row id="i1" href="#i1" title="Customers import" meta="2,410 rows" isSelected end={<Tag tone="success">done</Tag>} testId={tid(testId, 'row')} />
        <Row id="i2" href="#i2" title="Suppliers import" meta="96 rows" testId={tid(testId, 'row')} />
        <Row id="i3" href="#i3" title="Prices import" meta="stopped at row 518" tone="danger" isSelected end={<Tag tone="danger">failed</Tag>} testId={tid(testId, 'row')} />
        <Row id="i4" title="Stock import" meta="stopped at row 12" tone="danger" isSelected end={<Tag tone="danger">failed</Tag>} testId={tid(testId, 'row')} />
      </RowList>
    ),
  },
  {
    name: 'a mark before the title',
    render: ({ testId }) => (
      <RowList label="Folders" testId={testId}>
        <Row id="f1" href="#f1" start={<Icon name="folder" />} title="Drawings" meta="48 files · updated today" testId={tid(testId, 'row')} />
        <Row id="f2" href="#f2" start={<Icon name="folder" />} title="Quotes and invoices from every supplier this year, sorted by month" meta="212 files" testId={tid(testId, 'row')} />
        <Row id="f3" href="#f3" start={<Icon name="folder" />} title="Site photos" meta="sync stopped" tone="danger" end={<Tag tone="danger">failed</Tag>} testId={tid(testId, 'row')} />
      </RowList>
    ),
  },
  {
    name: 'failed and selected rows, right to left',
    render: ({ testId }) => (
      <div dir="rtl" lang="ar">
        <RowList label="عمليات التصدير" testId={testId}>
          <Row id="r1" title="تصدير الرواتب" meta="14:02" tone="danger" end={<Tag tone="danger">فشل</Tag>} testId={tid(testId, 'row')} />
          <Row id="r2" href="#r2" title="تصدير الفواتير" meta="13:40" isSelected testId={tid(testId, 'row')} />
          <Row id="r3" href="#r3" title="تصدير المخزون" meta="11:15" tone="danger" isSelected end={<Tag tone="danger">فشل</Tag>} testId={tid(testId, 'row')} />
        </RowList>
      </div>
    ),
  },
  {
    name: 'an Avatar before the title: link, failed and plain rows',
    render: ({ testId }) => (
      <RowList label="Suppliers" testId={testId}>
        <Row id="s1" href="#s1" start={<Avatar initials="HL" />} title="Harbour Lane" meta="3 open orders" testId={tid(testId, 'row')} />
        <Row id="s2" href="#s2" start={<Avatar initials="NJ" />} title="Northfield Joinery and Fitting Ltd, Leeds workshop" meta="sync stopped" tone="danger" end={<Tag tone="danger">failed</Tag>} testId={tid(testId, 'row')} />
        <Row id="s3" start={<Avatar initials="OK" />} title="Old Kiln Pottery" meta="no orders this month" testId={tid(testId, 'row')} />
      </RowList>
    ),
  },
  {
    name: 'in a padded Card: the words start under its title; selected and failed rows reach past them',
    render: ({ testId }) => (
      <Card title="Imports" headingId="catalogue-imports-card">
        <RowList labelledBy="catalogue-imports-card" testId={testId}>
          <Row id="p1" href="#p1" title="Customers import" meta="2,410 rows" isSelected testId={tid(testId, 'row')} />
          <Row id="p2" href="#p2" title="Suppliers import" meta="96 rows" testId={tid(testId, 'row')} />
          <Row id="p3" title="Prices import" meta="stopped at row 518" tone="danger" end={<Tag tone="danger">failed</Tag>} testId={tid(testId, 'row')} />
          <Row id="p4" title="Stock import" meta="312 rows" testId={tid(testId, 'row')} />
        </RowList>
      </Card>
    ),
  },
  {
    name: 'long words in a narrow place',
    render: ({ testId }) => (
      <div style={{ maxWidth: '15rem' }}>
        <RowList label="Suppliers" testId={testId}>
          <Row id="w1" title="Northfield Joinery and Fitting Ltd" meta="Leeds workshop" actions={<Button size="sm">Reconcile invoices</Button>} testId={tid(testId, 'row')} />
          <Row id="w2" title="Donaudampfschifffahrtselektrizitaetenhauptbetriebswerk" meta="3 open orders" end={<Tag>on hold</Tag>} testId={tid(testId, 'row')} />
        </RowList>
      </div>
    ),
  },
  {
    name: 'refreshing: the rows stay',
    render: ({ testId }) => (
      <RowList label="Notes" isBusy testId={testId}>
        <Row id="n1" title="Sign cut off" meta="00:41" testId={tid(testId, 'row')} />
        <Row id="n2" href="#n2" title="Logo too small" meta="01:10" testId={tid(testId, 'row')} />
      </RowList>
    ),
  },
  {
    name: 'failed to load',
    render: ({ testId }) => <RowList label="Notes" error={<LoadFailure title="The notes could not be loaded." onRetry={() => undefined}>The server did not answer.</LoadFailure>} testId={testId} />,
  },
  {
    name: 'failed to load, trying again',
    render: ({ testId }) => <RowList label="Notes" isBusy error={<LoadFailure title="The notes could not be loaded." onRetry={() => undefined}>The server did not answer.</LoadFailure>} testId={testId} />,
  },
  {
    name: 'failed to refresh: the rows stay',
    render: ({ testId }) => (
      <RowList label="Notes" error={<LoadFailure title="The notes could not be refreshed." onRetry={() => undefined}>These are from 14:02.</LoadFailure>} testId={testId}>
        <Row id="n1" title="Sign cut off" meta="00:41" testId={tid(testId, 'row')} />
        <Row id="n2" href="#n2" title="Logo too small" meta="01:10" testId={tid(testId, 'row')} />
      </RowList>
    ),
  },
]

/** The component at work: what its page opens on. */
export const example: CatalogueEntry['example'] = {
  fill: true,
  render: ({ testId }) => (
    <RowList
      label="Notes"
      emptyText="No notes yet."
      testId={testId}
    >
      <Row
        id="n1"
        href="/notes/n1"
        title="Logo too small"
        meta="0:12"
        lineClamp={2}
        testId={tid(testId, 'row')}
      >
        It is hard to read on a phone.
      </Row>
      <Row
        id="n2"
        href="/notes/n2"
        title="Sign cut off"
        meta="0:41"
        lineClamp={2}
        testId={tid(testId, 'row')}
      >
        Move the camera left, so that the last
        letter is in the frame.
      </Row>
      <Row
        id="n3"
        href="/notes/n3"
        title="Music too loud"
        meta="1:05"
        lineClamp={2}
        testId={tid(testId, 'row')}
      >
        The voice is lost from here to the end.
      </Row>
    </RowList>
  ),
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <RowList label="Orders">
      <Row id="a" title="Order 1042" meta="3 items" />
      <Row id="b" title="Order 1041" meta="12 items" />
    </RowList>
  ),
}
