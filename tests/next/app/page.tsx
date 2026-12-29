// A server component: every Brickyard component that takes plain data or a Server Function, on one page. The rest are in
// client.tsx. scripts/check-next.mjs builds it from the packed package.
import { ActionReview } from '@munero/brickyard/ActionReview'
import { AccessGrant } from '@munero/brickyard/AccessGrant'
import { ActivityTrail } from '@munero/brickyard/ActivityTrail'
import { RunView } from '@munero/brickyard/RunView'
import { ChangeSet } from '@munero/brickyard/ChangeSet'
import { AppBar } from '@munero/brickyard/AppBar'
import { AppNav } from '@munero/brickyard/AppNav'
import { AppShell } from '@munero/brickyard/AppShell'
import { Avatar } from '@munero/brickyard/Avatar'
import { Button } from '@munero/brickyard/Button'
import { Card, CardSection } from '@munero/brickyard/Card'
import { ChapterList } from '@munero/brickyard/ChapterList'
import { Checkbox, CheckboxGroup } from '@munero/brickyard/Checkbox'
import { Cluster } from '@munero/brickyard/Cluster'
import { Code } from '@munero/brickyard/Code'
import { Compare } from '@munero/brickyard/Compare'
import { Container } from '@munero/brickyard/Container'
import { Dialog, DialogActions, DialogBody, DialogTrigger } from '@munero/brickyard/Dialog'
import { Disclosure, DisclosureGroup, NOT_AVAILABLE } from '@munero/brickyard/Disclosure'
import { Drawer, DrawerTrigger } from '@munero/brickyard/Drawer'
import { EmptyState } from '@munero/brickyard/EmptyState'
import { Figure } from '@munero/brickyard/Figure'
import { Form } from '@munero/brickyard/Form'
import { Grid, GridItem } from '@munero/brickyard/Grid'
import { Icon } from '@munero/brickyard/Icon'
import { IconButton } from '@munero/brickyard/IconButton'
import { Kbd } from '@munero/brickyard/Kbd'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { KeymapProvider } from '@munero/brickyard/Keymap'
import { Link } from '@munero/brickyard/Link'
import { MediaTile } from '@munero/brickyard/MediaTile'
import { Meter } from '@munero/brickyard/Meter'
import { Notice } from '@munero/brickyard/Notice'
import { NumberField } from '@munero/brickyard/NumberField'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Popover, PopoverSection } from '@munero/brickyard/Popover'
import { Progress } from '@munero/brickyard/Progress'
import { Prose } from '@munero/brickyard/Prose'
import { RadioGroup } from '@munero/brickyard/RadioGroup'
import { Row, RowList } from '@munero/brickyard/RowList'
import { SearchField } from '@munero/brickyard/SearchField'
import { Select } from '@munero/brickyard/Select'
import { Skeleton } from '@munero/brickyard/Skeleton'
import { Slider } from '@munero/brickyard/Slider'
import { Split } from '@munero/brickyard/Split'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { STEP_STATUS_TEXT, StepList } from '@munero/brickyard/StepList'
import { Switch } from '@munero/brickyard/Switch'
import { Tabs } from '@munero/brickyard/Tabs'
import { Tag } from '@munero/brickyard/Tag'
import { TagGroup } from '@munero/brickyard/TagGroup'
import { TextField } from '@munero/brickyard/TextField'
import { DEFAULT_THEME, Theme, themeAttributes, THEMES } from '@munero/brickyard/Theme'
import { ToggleGroup } from '@munero/brickyard/ToggleGroup'
import { Widget } from '@munero/brickyard/Widget'
import { Breadcrumbs } from '@munero/brickyard/Breadcrumbs'
import { Combobox } from '@munero/brickyard/Combobox'
import { CopyButton } from '@munero/brickyard/CopyButton'
import { DataTable } from '@munero/brickyard/DataTable'
import { DateTimeField } from '@munero/brickyard/DateTimeField'
import { DiffView } from '@munero/brickyard/DiffView'
import { FieldGroup } from '@munero/brickyard/FieldGroup'
import { FileField } from '@munero/brickyard/FileField'
import { InlineEdit } from '@munero/brickyard/InlineEdit'
import { JsonView } from '@munero/brickyard/JsonView'
import { LoadMore } from '@munero/brickyard/LoadMore'
import { LogView } from '@munero/brickyard/LogView'
import { Menu } from '@munero/brickyard/Menu'
import { Pagination } from '@munero/brickyard/Pagination'
import { ScheduleField } from '@munero/brickyard/ScheduleField'
import { SecretField } from '@munero/brickyard/SecretField'
import { TagInput } from '@munero/brickyard/TagInput'
import { Tooltip } from '@munero/brickyard/Tooltip'
import { Tree } from '@munero/brickyard/Tree'
import { InTheBrowser, Providers } from './client'

const options = [
  { id: 'one', label: 'One' },
  { id: 'two', label: 'Two' },
]

const values = options.map(({ id, label }) => ({ value: id, label }))

async function decide() {
  'use server'
}

export default function Page() {
  return (
    <Providers>
      <KeymapProvider bindings={[]}>
        <AppShell header={<AppBar name="Harbour" homeHref="/" testId="home.bar" />} testId="home.shell">
          <Container testId="home.container">
            <Stack>
              <PageHeader title="Orders" testId="home.header" />
              <Card title="Order" testId="home.order">
                <p>Body</p>
                <CardSection id="lines" title="Lines">
                  <p>Section</p>
                </CardSection>
              </Card>
              <Cluster>
                <Avatar initials="AB" testId="home.avatar" />
                <Code>npm</Code>
                <Kbd keys={['Esc']} />
                <Icon name="check" />
                <Button testId="home.save">Save</Button>
                <IconButton label="Close" icon={<Icon name="close" />} testId="home.close" />
                <Link href="/entry" testId="home.link">A link</Link>
                <Tag testId="home.tag">New</Tag>
              </Cluster>
              <DialogTrigger>
                <Button testId="home.open">Open</Button>
                <Dialog title="Hello" testId="home.dialog">
                  <DialogBody>
                    <p>In the dialog</p>
                  </DialogBody>
                  <DialogActions>
                    <Button>Fine</Button>
                  </DialogActions>
                </Dialog>
              </DialogTrigger>
              <DrawerTrigger>
                <Button testId="home.opendrawer">Open drawer</Button>
                <Drawer title="Detail" testId="home.drawer">
                  <p>In the drawer</p>
                </Drawer>
              </DrawerTrigger>
              <Popover trigger={<Button testId="home.openpop">More</Button>} label="More" testId="home.pop">
                <PopoverSection>In the popover</PopoverSection>
              </Popover>
              <DisclosureGroup>
                <Disclosure title="Advanced" testId="home.disc">
                  <p>Folded</p>
                </Disclosure>
              </DisclosureGroup>
              <Form testId="home.form">
                <TextField label="Name" name="name" testId="home.name" />
                <NumberField label="Count" testId="home.count" />
                <SearchField label="Find" testId="home.find" />
                <Checkbox testId="home.agree">Agree</Checkbox>
                <CheckboxGroup label="Kinds" options={values} testId="home.kinds" />
                <RadioGroup label="Size" options={values} testId="home.size" />
                <Select label="Place" options={options} testId="home.place" />
                <Switch testId="home.on">On</Switch>
                <Slider label="Level" defaultValue={20} testId="home.level" />
              </Form>
              <ToggleGroup label="View" items={options} value="one" testId="home.view" />
              <Tabs label="Views" tabs={[{ id: 'a', label: 'First', content: <p>First panel</p> }, { id: 'b', label: 'Second', content: <p>Second panel</p> }]} testId="home.tabs" />
              <TagGroup label="Filters" items={options} testId="home.filters" />
              <RowList label="Orders" testId="home.rows">
                <Row id="r1" title="Order 1" />
              </RowList>
              <KeyValue items={[{ id: 'a', label: 'Name', value: 'One' }]} testId="home.facts" />
              <StepList label="Import" steps={[{ id: 's1', name: 'Read', status: 'current' }]} testId="home.steps" />
              <ChapterList label="Chapters" chapters={[{ id: 'c1', label: 'Start', start: 0, end: 5 }]} testId="home.chapters" />
              <Notice title="Saved" testId="home.notice">Text</Notice>
              <StatusLine message="Saved." testId="home.status" />
              <EmptyState title="Nothing yet" testId="home.empty" />
              <Skeleton />
              <Progress label="Upload" value={20} testId="home.progress" />
              <Meter label="Storage" value={20} testId="home.meter" />
              <Figure src="/a.png" alt="A" testId="home.figure" />
              <MediaTile title="Logo" preview={{ kind: 'file', label: 'ZIP' }} testId="home.tile" />
              <Compare before={{ src: '/a.png', alt: 'A' }} after={{ src: '/b.png', alt: 'B' }} testId="home.compare" />
              <Prose>
                <p>Text</p>
              </Prose>
              <Grid>
                <GridItem>Cell</GridItem>
              </Grid>
              <Split side={<p>Side</p>}>
                <p>Main</p>
              </Split>
              <Theme colorScheme="dark">
                <p>Dark</p>
              </Theme>
              <Widget title="Panel" testId="home.widget">
                <p>Panel body</p>
              </Widget>
              <Breadcrumbs items={[{ id: 'all', label: 'All orders', href: '/orders' }]} current="Order 1" testId="home.crumbs" />
              <Combobox label="Port" options={options} testId="home.port" />
              <CopyButton value="ORD-1" label="Copy the order number" testId="home.copy" />
              <DataTable
                caption="Sailings"
                columns={[{ key: 'to', header: 'To', isRowHeader: true, isSortable: true }]}
                rows={[{ id: 's1', label: 'North Quay', cells: { to: 'North Quay' }, sortValues: { to: 'North Quay' } }]}
                selectionMode="multiple"
                testId="home.sailings"
              />
              <DateTimeField label="Leaves" timeZone="Europe/London" testId="home.leaves" />
              <DiffView label="Changes" before="one" after="two" testId="home.diff" />
              <FieldGroup label="Address" testId="home.address">
                <TextField label="Street" name="street" testId="home.street" />
              </FieldGroup>
              <FileField label="Papers" testId="home.papers" />
              <JsonView label="Reply" value={{ ok: true }} testId="home.reply" />
              <LoadMore label="Load more orders" href="/orders?page=2" testId="home.more" />
              <LogView label="Log" lines={[{ id: 1, text: 'started' }]} testId="home.log" />
              <Menu trigger={<Button testId="home.openmenu">Order actions</Button>} items={[{ id: 'print', label: 'Print', href: '/print' }]} testId="home.menu" />
              <Pagination pageCount={3} page={1} href="/orders?page={page}" testId="home.pages" />
              <ScheduleField label="Backup" timeZone="Europe/London" testId="home.backup" />
              <SecretField label="API key" purpose="secret" testId="home.key" />
              <TagInput label="Labels" testId="home.labels" />
              <Tooltip trigger={<Button testId="home.tipped">Archive</Button>} text="Kept for a year" testId="home.tip" />
              <Tree label="Files" items={[{ id: 'a', label: 'Reports', children: [{ id: 'b', label: 'May' }] }]} testId="home.tree" />
              <ActionReview action="Delete 2 orders" target="March" effects={['2 orders are deleted.']} reversibility="permanent" onApprove={decide} onReject={decide} testId="home.review" />
              <AccessGrant requestedBy={{ kind: 'agent', name: 'Refund helper' }} permissions={[{ id: 'read', label: 'Read orders', target: 'All orders', risk: { level: 'standard' } }]} periods={[{ id: 'hour', label: 'For 1 hour' }]} timeZone="Europe/London" revokeEffect="It stops within a minute." onGrant={decide} onDeny={decide} onRevoke={decide} testId="home.access" />
              <ActivityTrail label="Activity" timeZone="Europe/London" events={[{ id: 'a', at: '2026-12-26T14:02:00Z', actor: { kind: 'agent', name: 'Tidy-up assistant' }, action: 'Closed 2 orders', target: 'March', undo: { status: 'available' } }]} onUndo={decide} testId="home.activity" />
              <RunView name="Import the March orders" status="running" timeZone="Europe/London" startedAt="2026-12-26T14:02:00Z" onStop={decide} testId="home.run" />
              <ChangeSet label="Changes to the orders" ifOneFails="stops" onSend={decide} changes={[{ id: 'a', revision: '1', title: 'Close 2 orders', target: 'March', effects: ['2 orders are closed.'], reversibility: 'undoable', risk: { level: 'standard' } }]} testId="home.changes" />
              <InlineEdit label="Note" defaultValue="Fragile" onSave={decide} testId="home.note" />
              <InTheBrowser />
              {/* Plain values a server component reads: a reference in their place would print nothing. */}
              <p data-testid="home.values">
                {THEMES.length} {DEFAULT_THEME} {NOT_AVAILABLE} {STEP_STATUS_TEXT.done} {themeAttributes({ theme: 'munero', colorScheme: 'dark', density: 'compact' })['data-density']}
              </p>
            </Stack>
          </Container>
        </AppShell>
        <AppNav label="Main" items={[{ id: 'home', label: 'Home', href: '/', icon: <Icon name="check" /> }]} currentId="home" testId="home.nav" />
      </KeymapProvider>
    </Providers>
  )
}
