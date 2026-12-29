// The page each component's published Playwright steps run on (?steps=<name>): the smallest app that the component's
// `playwright` lines in meta.json describe, built from public props only. tests/visual/published-steps.spec.ts runs the
// lines here in the order they are printed, so a line that cannot work fails. Nothing here is example usage.
//
// Two things a real app has and a drawing lacks: links go through the provider's navigate (`path` is where the app is),
// and some of what a page shows arrives from a server. The spec says which line comes next (`next`), and a scene uses
// that only for such news (a load that ended, a run that finished), never for what a press or a key should have done.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ActionReview, type ActionReviewStatus } from '@munero/brickyard/ActionReview'
import { AccessGrant } from '@munero/brickyard/AccessGrant'
import { RunView } from '@munero/brickyard/RunView'
import { type ActivityEvent, ActivityTrail } from '@munero/brickyard/ActivityTrail'
import { type Change, ChangeSet } from '@munero/brickyard/ChangeSet'
import { AppBar } from '@munero/brickyard/AppBar'
import { AppNav } from '@munero/brickyard/AppNav'
import { AppShell } from '@munero/brickyard/AppShell'
import { Avatar } from '@munero/brickyard/Avatar'
import { BrickyardProvider, type ColorScheme } from '@munero/brickyard/BrickyardProvider'
import { Breadcrumbs } from '@munero/brickyard/Breadcrumbs'
import { Button } from '@munero/brickyard/Button'
import { Card, CardSection } from '@munero/brickyard/Card'
import { type Chapter, ChapterList } from '@munero/brickyard/ChapterList'
import { Checkbox, CheckboxGroup } from '@munero/brickyard/Checkbox'
import { Cluster } from '@munero/brickyard/Cluster'
import { Code } from '@munero/brickyard/Code'
import { CommandPalette } from '@munero/brickyard/CommandPalette'
import { Compare } from '@munero/brickyard/Compare'
import { Container } from '@munero/brickyard/Container'
import { CopyButton } from '@munero/brickyard/CopyButton'
import { DateTimeField } from '@munero/brickyard/DateTimeField'
import { Dialog, DialogActions, DialogBody } from '@munero/brickyard/Dialog'
import { Disclosure, DisclosureGroup } from '@munero/brickyard/Disclosure'
import { Drawer, DrawerTrigger } from '@munero/brickyard/Drawer'
import { EmptyState } from '@munero/brickyard/EmptyState'
import { FieldGroup } from '@munero/brickyard/FieldGroup'
import { Figure } from '@munero/brickyard/Figure'
import { FileField } from '@munero/brickyard/FileField'
import { FilterBar, type FilterValue } from '@munero/brickyard/FilterBar'
import { Form } from '@munero/brickyard/Form'
import { Grid, GridItem } from '@munero/brickyard/Grid'
import { Icon } from '@munero/brickyard/Icon'
import { IconButton } from '@munero/brickyard/IconButton'
import { InlineEdit } from '@munero/brickyard/InlineEdit'
import { Kbd } from '@munero/brickyard/Kbd'
import { KeymapProvider, useKeyBinding } from '@munero/brickyard/Keymap'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { Link } from '@munero/brickyard/Link'
import { LoadMore } from '@munero/brickyard/LoadMore'
import { LogView } from '@munero/brickyard/LogView'
import { MediaTile } from '@munero/brickyard/MediaTile'
import { Menu } from '@munero/brickyard/Menu'
import { Meter } from '@munero/brickyard/Meter'
import { Notice } from '@munero/brickyard/Notice'
import { NumberField } from '@munero/brickyard/NumberField'
import { DataTable, type DataTableRow } from '@munero/brickyard/DataTable'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Pagination } from '@munero/brickyard/Pagination'
import { Popover, PopoverSection } from '@munero/brickyard/Popover'
import { Progress } from '@munero/brickyard/Progress'
import { Prose } from '@munero/brickyard/Prose'
import { RadioGroup } from '@munero/brickyard/RadioGroup'
import { Row, RowList } from '@munero/brickyard/RowList'
import { SaveBar } from '@munero/brickyard/SaveBar'
import { ScheduleField } from '@munero/brickyard/ScheduleField'
import { SearchField } from '@munero/brickyard/SearchField'
import { SecretField } from '@munero/brickyard/SecretField'
import { Combobox } from '@munero/brickyard/Combobox'
import { Select } from '@munero/brickyard/Select'
import { Skeleton } from '@munero/brickyard/Skeleton'
import { Slider } from '@munero/brickyard/Slider'
import { Split } from '@munero/brickyard/Split'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { type Step, StepList } from '@munero/brickyard/StepList'
import { Switch } from '@munero/brickyard/Switch'
import { Table } from '@munero/brickyard/Table'
import { Tabs } from '@munero/brickyard/Tabs'
import { Tag } from '@munero/brickyard/Tag'
import { TagGroup } from '@munero/brickyard/TagGroup'
import { TagInput } from '@munero/brickyard/TagInput'
import { TextField } from '@munero/brickyard/TextField'
import { Theme } from '@munero/brickyard/Theme'
import { ToggleGroup } from '@munero/brickyard/ToggleGroup'
import { createToasts, ToastRegion } from '@munero/brickyard/Toast'
import { Tooltip } from '@munero/brickyard/Tooltip'
import { TypedConfirm } from '@munero/brickyard/TypedConfirm'
import { Tree } from '@munero/brickyard/Tree'
import { DiffView } from '@munero/brickyard/DiffView'
import { JsonView } from '@munero/brickyard/JsonView'
import { Widget } from '@munero/brickyard/Widget'
import { createWidgetRegistry, defineWidget, type PageLayout, WidgetGrid } from '@munero/brickyard/WidgetGrid'

interface SceneProps {
  /** Where the app is: the path and query of the last link followed. */
  readonly path: string
  /** The number of the published line about to run, from 0; -1 before the first. */
  readonly next: number
}
type Scene = (props: SceneProps) => ReactNode

const PICTURE = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#9fc6e8"/><rect y="6" width="16" height="3" fill="#3f7f5f"/></svg>')

/** A part of a page as narrow as a phone, for what changes with the width of its place. */
const Narrow = ({ children }: { readonly children: ReactNode }) => <div style={{ maxWidth: '20rem' }}>{children}</div>

function ActionReviewScene() {
  const [status, setStatus] = useState<ActionReviewStatus>('waiting')
  return (
    <ActionReview
      action="Delete 14 recordings"
      target="Archive / March"
      effects={['14 recordings are deleted.', 'Links to them stop working.']}
      reversibility="permanent"
      requestedBy="Tidy-up assistant"
      status={status}
      onApprove={() => setStatus('approved')}
      onReject={() => setStatus('rejected')}
      testId="files.review"
    />
  )
}

function AccessGrantScene() {
  const [granted, setGranted] = useState<readonly string[]>()
  return (
    <AccessGrant
      requestedBy={{ kind: 'agent', name: 'Refund helper', onBehalfOf: 'Mira Novak' }}
      permissions={[
        { id: 'read', label: 'Read orders', target: 'All orders', risk: { level: 'standard' } },
        { id: 'refund', label: 'Refund orders', target: 'Orders under £50', risk: { level: 'high', reason: 'Money leaves the account.' } },
      ]}
      periods={[{ id: 'hour', label: 'For 1 hour' }]}
      timeZone="Europe/London"
      revokeEffect="It ends at once. Past refunds stay."
      status={granted ? 'granted' : 'waiting'}
      granted={granted}
      endsAt={granted ? '2026-12-26T15:02:00Z' : undefined}
      onGrant={({ permissions }) => setGranted(permissions)}
      onDeny={() => undefined}
      onRevoke={() => undefined}
      testId="orders.access"
    />
  )
}

/** Stop is taken after a moment, and the work halts a moment later. */
function RunViewScene() {
  const [status, setStatus] = useState<'running' | 'stopping' | 'stopped'>('running')
  return (
    <RunView
      name="Import the March orders"
      status={status}
      timeZone="Europe/London"
      startedAt="2026-12-26T14:02:00Z"
      onStop={() => {
        setStatus('stopping')
        window.setTimeout(() => setStatus('stopped'), 1500)
      }}
      testId="orders.run"
    />
  )
}

const RAISED: ActivityEvent = { id: 'raised', at: '2026-12-26T14:02:00Z', actor: { kind: 'agent', name: 'Tidy-up assistant', onBehalfOf: 'Mira Novak' }, action: 'Raised 12 prices', target: 'Spring price list', undo: { status: 'available' } }
const IMPORTED: ActivityEvent = { id: 'imported', at: '2026-12-25T02:00:00Z', actor: { kind: 'system', name: 'Nightly import' }, action: 'Added 48 products', target: 'Stock' }
function ActivityTrailScene() {
  const [events, setEvents] = useState([RAISED, IMPORTED])
  return (
    <ActivityTrail
      label="Activity on the spring price list"
      timeZone="Europe/London"
      events={events}
      onUndo={(id) => setEvents(events.map((e) => (e.id === id ? { ...e, undo: undefined, undone: { by: { kind: 'human', name: 'Mira Novak' }, at: '2026-12-26T14:10:00Z' } } : e)))}
      testId="prices.activity"
    />
  )
}

const CHANGES: readonly Change[] = [
  { id: 'prices', revision: '7', title: 'Raise the price of 12 products', target: 'Spring price list', effects: ['12 prices go up by 4%.'], reversibility: 'undoable', risk: { level: 'standard' } },
  { id: 'email', revision: '2', title: 'Email 340 customers', target: 'Customers with an open order', effects: ['Each one gets the new prices.'], reversibility: 'permanent', risk: { level: 'high', reason: 'An email cannot be called back.' }, dependsOn: ['prices'] },
]
function ChangeSetScene() {
  const [changes, setChanges] = useState(CHANGES)
  return (
    <ChangeSet
      label="Changes to the spring price list"
      changes={changes}
      ifOneFails="stops"
      onSend={(decisions) =>
        setChanges(changes.map((c) => {
          const choice = decisions.find((d) => d.id === c.id)?.choice
          return choice === undefined ? c : { ...c, status: choice === 'approve' ? 'applied' : 'rejected' }
        }))
      }
      testId="prices.changes"
    />
  )
}

const SHOP = { 'Shop name': 'Harbour', Address: '12 Quay Street', Town: 'Leith', Postcode: 'EH6 6AA', Phone: '0131 496 0000', Email: 'shop@example.com', Website: 'example.com', 'Opening time': '09:00', 'Closing time': '17:00', Manager: 'Mira Novak' }
type ShopField = keyof typeof SHOP

/** A long form whose bar is in AppShell's action bar, or with ?place=own on a page with no shell. */
function SaveBarScene() {
  const own = new URLSearchParams(window.location.search).get('place') === 'own'
  const [saved, setSaved] = useState(SHOP)
  const [draft, setDraft] = useState(saved)
  const [isPending, setPending] = useState(false)
  const fields = Object.keys(SHOP) as ShopField[]
  const bar = <SaveBar unsaved={fields.filter((f) => draft[f] !== saved[f])} form="settings" isPending={isPending} onDiscard={() => setDraft(saved)} testId="shop.save" />
  const form = (
    <Form
      id="settings"
      onSubmit={() => {
        setPending(true)
        window.setTimeout(() => {
          setPending(false)
          setSaved(draft)
        }, 200)
      }}
      testId="shop.form"
    >
      {fields.map((f) => (
        <TextField key={f} label={f} name={f} value={draft[f]} onChange={(value) => setDraft({ ...draft, [f]: value })} />
      ))}
    </Form>
  )
  if (own) {
    return (
      <main>
        <Container>
          <h1>Shop settings</h1>
          {form}
          {bar}
        </Container>
      </main>
    )
  }
  return (
    <AppShell
      header={<strong>Atlas</strong>}
      nav={<AppNav items={[{ id: 'home', label: 'Home', href: '/', icon: <Icon name="home" /> }]} currentId="home" label="Main" />}
      actionBar={bar}
      actionBarLabel="Save"
      testId="app.shell"
    >
      <Container>
        <h1>Shop settings</h1>
        {form}
      </Container>
    </AppShell>
  )
}

function InlineEditScene() {
  return <InlineEdit label="Project name" defaultValue="Harbour refit" onSave={() => undefined} testId="project.name" />
}

function AppBarScene() {
  return (
    <AppShell
      header={
        <AppBar name="Atlas" homeHref="/" testId="app.bar">
          <Popover trigger={<Button variant="quiet" detail="Project">Harbour</Button>} title="Workspaces">
            <RowList label="Workspaces">
              <Row id="harbour" href="/w/harbour" title="Harbour" meta="Project" isSelected />
              <Row id="beacon" href="/w/beacon" title="Beacon" meta="Campaign" />
            </RowList>
            <Link href="/workspaces" variant="standalone">
              All workspaces
            </Link>
          </Popover>
        </AppBar>
      }
    >
      <h1>Harbour</h1>
    </AppShell>
  )
}

function AppNavScene({ path }: SceneProps) {
  const items = [
    { id: 'dashboard', label: 'Dashboard', href: '/', icon: <Icon name="home" /> },
    { id: 'reports', label: 'Reports', href: '/reports', icon: <Icon name="chart" /> },
  ]
  return <AppNav items={items} currentId={path === '/reports' ? 'reports' : 'dashboard'} label="Main" testId="app.nav" />
}

function AppShellScene() {
  return (
    <AppShell
      header={<strong>Atlas</strong>}
      nav={<AppNav items={[{ id: 'home', label: 'Home', href: '/', icon: <Icon name="home" /> }]} currentId="home" label="Main" />}
      actionBar={<Button variant="primary">Publish</Button>}
      actionBarLabel="Page actions"
      testId="app.shell"
    >
      <h1>Report</h1>
    </AppShell>
  )
}

function CardScene() {
  return (
    <Stack>
      <Card title="North" href="/regions/north" />
      <Card title="Northfield Joinery" status={<Tag tone="warning">overdue</Tag>} testId="clients.northfield">
        <p>Three open invoices.</p>
      </Card>
      <Card title="Recent orders" sub="12 · newest first" testId="dashboard.orders">
        <p>Order 1042</p>
      </Card>
      <Card title="Members" region>
        <p>Four people.</p>
      </Card>
      <Card title="Invoice" sub="due 30 December" footer={<Button variant="primary">Mark as paid</Button>} testId="billing.invoice">
        <CardSection id="address" title="Billing address">
          <p>12 Canal Wharf, Unit 4B</p>
        </CardSection>
      </Card>
    </Stack>
  )
}

const SHOTS: readonly Chapter[] = [
  { id: 'shot-1', label: 'Cold open', start: 0, end: 41 },
  { id: 'shot-2', label: 'Title card', start: 41, end: 53 },
  { id: 'shot-3', label: 'Rooftop chase', start: 53, end: 117 },
]

function ChapterListScene() {
  const [playing, setPlaying] = useState('shot-1')
  return <ChapterList chapters={SHOTS} currentId={playing} onSelect={setPlaying} followCurrent testId="review.chapters" />
}

function DialogScene() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onPress={() => setOpen(true)}>Delete note…</Button>
      <Dialog title="Delete this note?" role="alertdialog" describedBy="why" isOpen={open} onOpenChange={setOpen} testId="review.delete-note">
        <DialogBody>
          <p id="why">The note is removed for everyone.</p>
        </DialogBody>
        <DialogActions>
          <Button onPress={() => setOpen(false)}>Keep it</Button>
          <Button variant="danger" onPress={() => setOpen(false)}>
            Delete note
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

const KEYS = [{ id: 'mute', key: 'm', shift: false, repeat: false, description: 'Mute' }] as const

function Player() {
  const [muted, setMuted] = useState<boolean | null>(null)
  useKeyBinding('mute', () => setMuted((m) => !m))
  return (
    <>
      <StatusLine message={muted === null ? null : muted ? 'Muted.' : 'Unmuted.'} testId="player.status" />
      <Popover trigger={<Button>Account</Button>} title="Account">
        <p>Signed in as Sam</p>
      </Popover>
    </>
  )
}

function PageHeaderScene({ path }: SceneProps) {
  if (path === '/projects/atlas') return <PageHeader variant="entity" kind="Project" title="Atlas" />
  return <PageHeader title="Order 1042" sub="placed 12 March · 3 items" back={{ href: '/projects/atlas', label: 'Project Atlas' }} testId="order.header" />
}

function LoadMoreScene({ next }: SceneProps) {
  const [presses, setPresses] = useState(0)
  // The first load ends before the third line, the second and last before the fifth.
  const loaded = next >= 4 ? 2 : next >= 2 ? 1 : 0
  return (
    <LoadMore
      label="Load older"
      onPress={() => setPresses((n) => n + 1)}
      isBusy={presses > loaded}
      busyText="Loading older errors…"
      hasMore={Math.min(presses, loaded) < 2}
      endText="No older errors."
      announcement={presses > 0 ? '20 more loaded.' : undefined}
      testId="errors.older"
    />
  )
}

function RowListScene({ next }: SceneProps) {
  // The list loads again once its links have been followed.
  const isBusy = next === 3
  return (
    <>
      <RowList label="Notes" isBusy={isBusy} testId="review.notes">
        {isBusy
          ? null
          : [
              <Row key="n1" id="n1" href="/notes/n1" title="Sign cut off" meta="00:41" lineClamp={2} testId="review.notes.row">
                The shop sign is cut off at the left edge.
              </Row>,
              <Row key="n2" id="n2" href="/notes/n2" title="Logo too small" meta="01:10" lineClamp={2} testId="review.notes.row">
                The logo cannot be read at this size.
              </Row>,
            ]}
      </RowList>
      <RowList label="Exports" testId="exports.list">
        <Row id="x1" title="Ledger export" testId="exports.list.row" />
        <Row id="x2" title="Invoices export" tone="danger" end={<Tag tone="danger">failed</Tag>} testId="exports.list.row" />
      </RowList>
    </>
  )
}

const exports = createToasts()

function ToastScene() {
  return (
    <>
      <Button onPress={() => exports.show({ id: 'export-march', title: 'The March export is ready.', tone: 'success' })}>Export March</Button>
      <ToastRegion toasts={exports} testId="app.messages" />
    </>
  )
}

function StatusLineScene() {
  // A Switch keeps a status region of its own, as most pages with a form do.
  return (
    <>
      <Switch>Send me a summary each morning</Switch>
      <StatusLine message="Note saved." testId="review.note-box.status" />
    </>
  )
}

function StepListScene({ next }: SceneProps) {
  const ended = next >= 4 // the run ends
  const names = ['Upload the file', 'Check the columns', 'Match the customers', 'Import 2,480 orders', 'Recalculate stock levels', 'Send the summary']
  const steps = names.map((name, i): Step => ({ id: i === 3 ? 'import' : 'step-' + String(i + 1), name, status: ended || i < 3 ? 'done' : i === 3 ? 'current' : 'next', stateText: !ended && i === 3 ? 'Running' : undefined }))
  return <StepList label="Steps of the order import" steps={steps} testId="import.steps" />
}

interface Job {
  readonly id: string
  readonly name: string
  readonly seconds: number
}
const JOBS: readonly Job[] = [
  { id: 'j1', name: 'Export report 3', seconds: 412.5 },
  { id: 'j2', name: 'Captions', seconds: 18 },
]
const JOB_COLUMNS = [
  { key: 'name', header: 'Job', isRowHeader: true, cell: (j: Job) => j.name },
  { key: 's', header: 'Took (s)', numeric: true, cell: (j: Job) => j.seconds },
]

function TableScene({ next }: SceneProps) {
  const isBusy = next >= 2 // another week is asked for
  return (
    <>
      <Table caption="Jobs this week" columns={JOB_COLUMNS} rows={isBusy ? [] : JOBS} isBusy={isBusy} rowKey={(j) => j.id} testId="jobs.table" />
      <Narrow>
        <Table caption="Exports" columns={JOB_COLUMNS} rows={JOBS} narrowLayout="stack" rowKey={(j) => j.id} testId="exports.table" />
      </Narrow>
    </>
  )
}

const ORDER_ROWS: readonly DataTableRow[] = [
  { id: '1042', label: 'Order 1042', cells: { order: 'Order 1042', customer: 'Mira Okafor', total: '48.00' }, sortValues: { total: 48 } },
  { id: '1040', label: 'Order 1040', cells: { order: 'Order 1040', customer: 'Jo Lind', total: '9.99' }, sortValues: { total: 9.99 } },
  { id: '1039', label: 'Order 1039', cells: { order: 'Order 1039', customer: 'Ada Finch', total: '1240.00' }, sortValues: { total: 1240 } },
]

function DataTableScene() {
  return (
    <DataTable
      caption="Orders"
      columns={[
        { key: 'order', header: 'Order', isSortable: true },
        { key: 'customer', header: 'Customer', isSortable: true },
        { key: 'total', header: 'Total (£)', isSortable: true, numeric: true },
      ]}
      rows={ORDER_ROWS}
      defaultSort={{ column: 'total', direction: 'descending' }}
      selectionMode="multiple"
      testId="orders.table"
    />
  )
}

function TabsScene({ path }: SceneProps) {
  const views = ['Overview', 'Activity', 'Files', 'Drawings', 'Budget', 'Schedule', 'Comments']
  return (
    <Narrow>
      <Tabs
        label="Project views"
        tabs={views.map((v) => ({ id: v, label: v, ...(v === 'Comments' ? { badge: 3 } : {}), href: '/projects/atlas/' + v.toLowerCase(), content: <p>The {v.toLowerCase()} of the project.</p> }))}
        selectedKey={views.find((v) => path.endsWith('/' + v.toLowerCase())) ?? 'Overview'}
        testId="project.tabs"
      />
    </Narrow>
  )
}

function FieldGroupScene() {
  const [errors, setErrors] = useState<Record<string, string>>({})
  return (
    <Form
      validationErrors={errors}
      onSubmit={(data) => {
        const wrong = String(data.get('to')) <= String(data.get('from'))
        setErrors(wrong ? { hours: 'Choose an end after the start.' } : {})
      }}
    >
      <FieldGroup label="Opening hours" name="hours" layout="row" testId="shop.hours">
        <TextField label="From" name="from" width="s" defaultValue="09:00" />
        <TextField label="To" name="to" width="s" defaultValue="17:00" />
      </FieldGroup>
      <Button type="submit" variant="primary">
        Save
      </Button>
    </Form>
  )
}

const FILTERS = [
  { key: 'status', label: 'Status', values: { open: 'Open', late: 'Late' } },
  { key: 'customer', label: 'Customer' },
]

function FilterBarScene() {
  const [value, setValue] = useState<FilterValue>({})
  return (
    <FilterBar label="Filter orders" filters={FILTERS} value={value} onChange={setValue} resultCount={value.status ? 1 : 3} testId="orders.filters">
      {(now) => (
        <>
          <CheckboxGroup name="status" label="Status" options={[{ value: 'open', label: 'Open' }, { value: 'late', label: 'Late' }]} defaultValue={[...(now.status ?? [])]} />
          <TextField name="customer" label="Customer" defaultValue={now.customer?.[0] ?? ''} />
        </>
      )}
    </FilterBar>
  )
}

function TagGroupScene() {
  const [filters, setFilters] = useState([{ id: 'status:open', label: 'Status: open' }])
  const add = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Button ref={add}>Add a filter</Button>
      <TagGroup label="Active filters" items={filters} onRemove={(ids) => setFilters((all) => all.filter((f) => !ids.includes(f.id)))} focusWhenEmpty={add} testId="notes.filters" />
    </>
  )
}

function TextFieldScene() {
  const [title, setTitle] = useState('')
  return (
    <>
      <TextField label="Title" value={title} onChange={setTitle} isInvalid={title === ''} errorMessage="Enter a title for the note." testId="review.note-form.title" />
      <TextField label="Serial number" isReadOnly defaultValue="4F-2291" testId="settings.serial" />
    </>
  )
}

function ToggleGroupScene() {
  const [view, setView] = useState('list')
  const items = [
    { id: 'list', label: 'List' },
    { id: 'map', label: 'Map' },
    { id: 'timeline', label: 'Timeline' },
  ]
  return <ToggleGroup label="View" items={items} value={view} onChange={setView} testId="reports.view" />
}

function TypedConfirmScene() {
  const [pending, setPending] = useState(false)
  return (
    <Dialog title="Purge old records?" isOpen onOpenChange={() => undefined}>
      <TypedConfirm word="PURGE" actionLabel="Purge records" pendingLabel="Purging…" pending={pending} onConfirm={() => setPending(true)} onCancel={() => undefined} testId="data.purge">
        <p>Every record before 1 March is deleted.</p>
      </TypedConfirm>
    </Dialog>
  )
}

const WIDGETS = createWidgetRegistry([
  defineWidget({ id: 'steps.orders', title: 'Orders', description: 'The newest orders.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Orders"><p>12 open</p></Widget> }),
  defineWidget({ id: 'steps.inbox', title: 'Inbox', description: 'New messages.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Inbox" state="empty" /> }),
])
const LAYOUT: PageLayout = {
  version: 1,
  page: 'steps.dashboard',
  columns: { compact: 4, medium: 8, expanded: 12 },
  items: [
    { id: 'orders', type: 'steps.orders', x: 0, y: 0, w: 6, h: 2 },
    { id: 'inbox', type: 'steps.inbox', x: 0, y: 2, w: 6, h: 2 },
  ],
}

function WidgetGridScene() {
  const [layout, setLayout] = useState(LAYOUT)
  return <WidgetGrid layout={layout} defaultLayout={LAYOUT} registry={WIDGETS} onLayoutChange={setLayout} label="Dashboard widgets" testId="dashboard.widgets" />
}

/** One scene for each component, by its name in index.json. */
const SCENES: Readonly<Record<string, Scene>> = {
  ActionReview: ActionReviewScene,
  AccessGrant: AccessGrantScene,
  ActivityTrail: ActivityTrailScene,
  RunView: RunViewScene,
  ChangeSet: ChangeSetScene,
  AppBar: AppBarScene,
  AppNav: AppNavScene,
  AppShell: AppShellScene,
  Avatar: () => (
    <RowList label="People">
      <Row id="mira" start={<Avatar initials="M" testId="people.mira-avatar" />} title="Mira" />
      <Row id="harbour" start={<Avatar initials="HL" src={PICTURE} testId="places.harbour-avatar" />} title="Harbour Lane" />
      <Row id="kiln" start={<Avatar initials="OK" src="data:image/png;base64,AA" testId="places.kiln-avatar" />} title="Old Kiln Pottery" />
    </RowList>
  ),
  BrickyardProvider: () => <p>The app.</p>,
  Breadcrumbs: () => (
    <Breadcrumbs
      items={[
        { id: 'home', label: 'Home', href: '/' },
        { id: 'orders', label: 'Orders', href: '/orders' },
      ]}
      current="Order 1042"
      testId="order.path"
    />
  ),
  Button: () => (
    <Cluster>
      <Button variant="primary" testId="review.note-box.save">
        Save note
      </Button>
      <Popover trigger={<Button detail="Project">Harbour</Button>} title="Workspaces">
        <p>Harbour</p>
      </Popover>
      <Button isDisabled disabledReason="Waits for Finance to approve: 2 of 3 approvals so far." testId="report.actions.publish">
        Publish report
      </Button>
    </Cluster>
  ),
  Card: CardScene,
  ChapterList: ChapterListScene,
  Checkbox: () => (
    <Checkbox description="Kept for 30 days." testId="notes.show-resolved">
      Show resolved notes
    </Checkbox>
  ),
  Cluster: () => (
    <Cluster gap="2" testId="editor.actions">
      <Button>Save draft</Button>
      <Button variant="primary">Publish</Button>
    </Cluster>
  ),
  Code: () => (
    <p>
      Run <Code testId="help.start-command">npm run dev</Code> to start the preview.
    </p>
  ),
  Compare: () => <Compare before={{ src: PICTURE, alt: 'Storyboard sketch of shot 12' }} after={{ src: PICTURE, alt: 'Render of shot 12' }} beforeLabel="Reference" afterLabel="Render" testId="review.compare" />,
  Container: () => (
    <Container testId="brand.page">
      <p>The brand.</p>
    </Container>
  ),
  CopyButton: () => <CopyButton value="npm run build" label="Copy command" showLabel testId="build.command.copy" />,
  CommandPalette: () => (
    <KeymapProvider
      bindings={[
        { id: 'actions', key: 'k', shift: false, repeat: false, description: 'Search actions' },
        { id: 'new-invoice', key: 'n', shift: false, repeat: false, description: 'New invoice' },
      ]}
    >
      <CommandPalette
        trigger={<Button>Actions</Button>}
        title="Search actions"
        shortcut="actions"
        actions={[
          { id: 'new-invoice', label: 'New invoice', binding: 'new-invoice' },
          { id: 'theme', label: 'Change theme' },
        ]}
        onAction={() => undefined}
        testId="app.actions"
      />
    </KeymapProvider>
  ),
  Dialog: DialogScene,
  DateTimeField: () => <DateTimeField name="starts_at" label="Start time" timeZone="Europe/London" minValue="now" isRequired testId="event.starts" />,
  Disclosure: () => (
    <DisclosureGroup>
      <Disclosure title="Advanced" testId="export.advanced">
        <p>Keyframe every 2 seconds.</p>
      </Disclosure>
      <Disclosure title="Audio" reason="this preset has no sound" testId="export.audio">
        <p>AAC</p>
      </Disclosure>
    </DisclosureGroup>
  ),
  Drawer: () => (
    <DrawerTrigger>
      <Button>Open task 4</Button>
      <Drawer title="Task 4" testId="tasks.detail">
        <p>The sign is cut off.</p>
      </Drawer>
    </DrawerTrigger>
  ),
  EmptyState: () => (
    <>
      <EmptyState title="No orders yet." testId="orders.empty" />
      <EmptyState variant="error" title="The dashboard could not be loaded." onRetry={() => undefined} testId="dashboard.load-error" />
    </>
  ),
  FieldGroup: FieldGroupScene,
  FilterBar: FilterBarScene,
  Figure: () => (
    <>
      <Figure src={PICTURE} alt="The frame at 0:41" ratio="16/9" testId="note.frame" />
      <Figure ratio="auto" mediaHeight={200} caption="The preview." testId="review.player">
        <iframe title="The preview" srcDoc="<p>The preview.</p>" />
      </Figure>
    </>
  ),
  FileField: () => <FileField name="invoice" label="Invoice" accept={['.pdf', '.png']} maxSizeBytes={5 * 1024 * 1024} testId="order.invoice" />,
  Form: () => (
    <Form onSubmit={() => undefined} testId="review.note-form">
      <TextField name="title" label="Title" isRequired errorMessage="Enter a title." />
      <Button type="submit" variant="primary">
        Save note
      </Button>
    </Form>
  ),
  Grid: () => (
    <Narrow>
      <Grid testId="products.grid">
        <GridItem span={{ compact: 4, expanded: 8 }}>
          <p>One</p>
        </GridItem>
        <GridItem span={{ compact: 4, expanded: 4 }}>
          <p>Two</p>
        </GridItem>
      </Grid>
    </Narrow>
  ),
  Icon: () => <AppNav items={[{ id: 'home', label: 'Home', href: '/', icon: <Icon name="home" testId="nav.home-icon" /> }]} currentId="home" label="Main" />,
  IconButton: () => <IconButton label="Close" icon={<Icon name="close" />} testId="panel.close" />,
  Kbd: () => (
    <p>
      Press <Kbd keys="/" testId="help.search-key" /> to search.
    </p>
  ),
  KeyValue: () => (
    <>
      <KeyValue items={[{ id: 'duration', label: 'Duration', value: '3 min 41 s' }]} testId="video.facts" />
      <KeyValue size="figure" items={[{ id: 'open', label: 'Open', value: '12' }]} testId="pipeline.counts" />
      <KeyValue items={[{ id: 'signin', label: 'Last sign-in', value: null }]} testId="account.facts" />
    </>
  ),
  Keymap: () => (
    <KeymapProvider bindings={KEYS}>
      <Player />
    </KeymapProvider>
  ),
  Link: () => (
    <p>
      Packed in{' '}
      <Link
        href="/orders/1042"
        testId="orders.row.open"
      >
        Order 1042
      </Link>.
    </p>
  ),
  MediaTile: () => (
    <Grid minItemWidth="md">
      {['logo-dark.png', 'logo-light.png'].map((file) => (
        <GridItem key={file} itemKey={file}>
          <MediaTile
            title={file}
            preview={{ kind: 'image', src: PICTURE, alt: file }}
            actions={
              <Button href={'/files/' + file} size="sm">
                Download
              </Button>
            }
            testId="brand.file"
          />
        </GridItem>
      ))}
    </Grid>
  ),
  Menu: () => (
    <Menu
      trigger={<Button>Note actions</Button>}
      items={[
        { id: 'rename', label: 'Rename' },
        { id: 'publish', label: 'Publish', disabledReason: 'Waits for Finance to approve.' },
        { id: 'delete', label: 'Delete note', tone: 'danger' },
      ]}
      testId="notes.actions"
    />
  ),
  Meter: () => <Meter label="Storage used" value={38} maxValue={40} valueText="38 of 40 GB, nearly full" thresholds={{ warning: 30, danger: 38 }} testId="system.storage" />,
  Notice: () => (
    <>
      <Notice tone="danger" announce>
        You are offline. Changes are kept here.
      </Notice>
      <Notice variant="banner" tone="warning" title="Sync paused since 14:02." testId="inbox.sync-banner">
        <p>Changes are kept here.</p>
        <p>They are sent when it resumes.</p>
      </Notice>
    </>
  ),
  NumberField: () => (
    <>
      <NumberField label="Keep notes for" unit="days" minValue={1} maxValue={365} defaultValue={30} testId="settings.keep" />
      <NumberField label="Share" unit="%" minValue={0} maxValue={100} defaultValue={20} commitBehavior="validate" testId="budget.share" />
    </>
  ),
  InlineEdit: InlineEditScene,
  PageHeader: PageHeaderScene,
  Pagination: ({ path }) => <Pagination page={Number(/page=(\d+)$/.exec(path)?.[1] ?? 3)} pageCount={12} href="/orders?page={page}" label="Order pages" testId="orders.pages" />,
  Popover: () => (
    <Popover trigger={<Button>Account</Button>} title="Account" testId="top.account">
      <PopoverSection testId="top.account.who">
        <p>Signed in as Sam</p>
      </PopoverSection>
    </Popover>
  ),
  Progress: () => <Progress label="Exporting the report" value={100} status="done" testId="export.progress" />,
  Prose: () => (
    <Prose as="article" testId="article.body">
      <h2>Getting started</h2>
      <p>Install the package.</p>
    </Prose>
  ),
  RadioGroup: () => (
    <>
      <RadioGroup
        label="Theme"
        variant="segmented"
        options={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
          { value: 'system', label: 'System' },
        ]}
        defaultValue="system"
        testId="settings.theme"
      />
      <RadioGroup
        label="Delete"
        options={[
          { value: 'old', label: 'Older than 30 days', description: 'Keeps the last month.' },
          { value: 'all', label: 'Everything' },
        ]}
        defaultValue="old"
      />
    </>
  ),
  LoadMore: LoadMoreScene,
  LogView: () => (
    <LogView
      label="Build log"
      lines={[
        { id: 1, time: '09:41:07', level: 'info', text: 'Build started' },
        { id: 2, time: '09:41:12', level: 'warning', text: 'Cache is full' },
        { id: 3, time: '09:41:19', level: 'error', text: 'Build stopped' },
      ]}
      isStreaming
      testId="build.log"
    />
  ),
  RowList: RowListScene,
  ScheduleField: () => <ScheduleField name="schedule" label="Send the report" timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} testId="report.schedule" />,
  SearchField: () => <SearchField label="Search articles" variant="toolbar" testId="top.search" />,
  SecretField: () => <SecretField name="password" label="Password" purpose="current-password" isRequired errorMessage="Enter your password." testId="sign-in.password" />,
  Combobox: () => (
    <Combobox
      name="assignee"
      label="Assignee"
      options={[
        { id: 'ada', label: 'Ada Lovelace' },
        { id: 'grace', label: 'Grace Hopper' },
      ]}
      emptyText="Nobody has that name."
      testId="task.assignee"
    />
  ),
  Select: () => (
    <Select
      label="Workspace"
      options={[
        { id: 'north', label: 'North' },
        { id: 'south', label: 'South' },
      ]}
      defaultValue="north"
      testId="top.workspace"
    />
  ),
  // The orders arrive, and the Card that held the Skeleton is idle.
  Skeleton: ({ next }) => (
    <Card title="Recent orders" isBusy={next < 0} testId="orders.list">
      {next < 0 ? <Skeleton variant="text" lines={4} label="Loading orders…" /> : <p>Order 1042</p>}
    </Card>
  ),
  Slider: () => (
    <>
      <Slider label="Threshold" unit="dB" minValue={-60} maxValue={0} defaultValue={-52} testId="listen.threshold" />
      <Slider label="Gain" unit="dB" minValue={0} maxValue={50} defaultValue={30} isReadOnly testId="listen.gain" />
    </>
  ),
  Split: () => (
    <AppShell>
      <Split side={<p>Related</p>} testId="article.split">
        <p>The article.</p>
      </Split>
      <Split side={<p>Before you publish</p>} sideAction={<Button variant="primary">Publish</Button>} sideSticky testId="report.split">
        <p>The report.</p>
      </Split>
    </AppShell>
  ),
  Stack: () => (
    <Stack gap="section" testId="dashboard.body">
      <p>One</p>
      <p>Two</p>
    </Stack>
  ),
  SaveBar: SaveBarScene,
  StatusLine: StatusLineScene,
  StepList: StepListScene,
  Switch: () => (
    <>
      <Switch testId="settings.summary">Send me a summary each morning</Switch>
      <Switch isDisabled disabledReason="Connect a storage account first." testId="settings.backup">
        Back up nightly
      </Switch>
    </>
  ),
  DataTable: DataTableScene,
  Tree: () => (
    <Tree
      label="Files"
      items={[
        { id: 'designs', label: 'Designs', children: [{ id: 'cover', label: 'Cover' }, { id: 'poster', label: 'Poster' }] },
        { id: 'notes', label: 'Notes.txt' },
      ]}
      defaultExpandedKeys={['designs']}
      selectionMode="single"
      testId="project.files"
    />
  ),
  DiffView: () => <DiffView label="Changes to the greeting" before={'Hello,\nYour mug is ready.'} after={'Hello Mira,\nYour mug is ready.'} testId="greeting.changes" />,
  JsonView: () => <JsonView label="Order" value={{ id: 1042, paid: true, customer: { name: 'Mira Okafor', city: 'Leeds' }, items: [{ name: 'Mug' }] }} testId="order.data" />,
  Table: TableScene,
  Tabs: TabsScene,
  Tag: () => (
    <Cluster>
      <Tag tone="success" testId="article.status">
        published
      </Tag>
      <Tag shape="pill" announce label="Connection">
        online
      </Tag>
      <Tag shape="pill" tone="warning" href="/warnings">
        2 warnings
      </Tag>
    </Cluster>
  ),
  TagInput: () => <TagInput name="to" label="Recipients" description="Press Enter after each one." defaultValue={['ada@example.com']} maxTags={5} testId="order.to" />,
  TagGroup: TagGroupScene,
  TextField: TextFieldScene,
  Theme: () => (
    <Theme colorScheme="dark" testId="account.area">
      <Card title="Projects">
        <p>Atlas</p>
      </Card>
    </Theme>
  ),
  ToggleGroup: ToggleGroupScene,
  Toast: ToastScene,
  Tooltip: () => <Tooltip trigger={<IconButton label="Export" icon={<Icon name="download" />} />} text="Runs every night at 02:00 too." testId="reports.export-note" />,
  TypedConfirm: TypedConfirmScene,
  Widget: () => (
    <Widget title="Orders" sub="12" testId="dashboard.widget.orders.card">
      <p>Order 1042</p>
    </Widget>
  ),
  WidgetGrid: WidgetGridScene,
}

/** Scenes whose AppShell brings the page's main. */
const OWN_MAIN: readonly string[] = ['AppBar', 'AppShell', 'Split']

/** The scene of one component, in test mode, with an app's client-side navigation. */
export function StepsPage({ name, colorScheme }: { readonly name: string; readonly colorScheme: ColorScheme }) {
  const [path, setPath] = useState('/start')
  const [next, setNext] = useState(-1)
  useEffect(() => {
    document.title = 'Brickyard · published steps, ' + name
    const read = (e: Event) => setNext((e as CustomEvent<number>).detail)
    window.addEventListener('published-step', read)
    document.documentElement.dataset.steps = 'ready'
    return () => {
      window.removeEventListener('published-step', read)
      delete document.documentElement.dataset.steps
    }
  }, [name])
  const navigate = (to: string) => {
    history.pushState(null, '', to)
    setPath(window.location.pathname + window.location.search)
  }
  const Scene = SCENES[name]
  if (!Scene) {
    return (
      <main>
        <p>There is no page for the steps of {name}.</p>
      </main>
    )
  }
  const scene = <Scene path={path} next={next} />
  return (
    <BrickyardProvider colorScheme={colorScheme} navigate={navigate} testMode>
      {OWN_MAIN.includes(name) ? scene : <main className="state-page">{scene}</main>}
    </BrickyardProvider>
  )
}
