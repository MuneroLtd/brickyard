// Every component in every state, for the catalogue. Example content is brand-neutral (a generic project tool).
import { type ReactNode, useEffect, useRef, useState } from 'react'
import * as v from 'valibot'
import { ActionReview, type ActionReviewChoice, type ActionReviewStatus } from '@munero/brickyard/ActionReview'
import { AppNav } from '@munero/brickyard/AppNav'
import { Cluster } from '@munero/brickyard/Cluster'
import { CommandPalette } from '@munero/brickyard/CommandPalette'
import { Container } from '@munero/brickyard/Container'
import { DateTimeField } from '@munero/brickyard/DateTimeField'
import { FileField, type FileFieldFile } from '@munero/brickyard/FileField'
import { Grid, GridItem } from '@munero/brickyard/Grid'
import { SaveBar } from '@munero/brickyard/SaveBar'
import { ScheduleField } from '@munero/brickyard/ScheduleField'
import { Split } from '@munero/brickyard/Split'
import { Stack } from '@munero/brickyard/Stack'
import { Theme } from '@munero/brickyard/Theme'
import { Tree, type TreeItem } from '@munero/brickyard/Tree'
import { DiffView } from '@munero/brickyard/DiffView'
import { JsonView } from '@munero/brickyard/JsonView'
import { Widget } from '@munero/brickyard/Widget'
import { createWidgetRegistry, defineWidget, type PageLayout, WidgetGrid } from '@munero/brickyard/WidgetGrid'
import { Breadcrumbs } from '@munero/brickyard/Breadcrumbs'
import { Button } from '@munero/brickyard/Button'
import { Card, CardSection } from '@munero/brickyard/Card'
import { Disclosure, DisclosureGroup } from '@munero/brickyard/Disclosure'
import { AccessGrant, type AccessGrantProps } from '@munero/brickyard/AccessGrant'
import { type RunStatus, RunView, type RunViewProps } from '@munero/brickyard/RunView'
import { type ActivityEvent, ActivityTrail } from '@munero/brickyard/ActivityTrail'
import { type Change, ChangeSet, type ChangeStatus } from '@munero/brickyard/ChangeSet'
import { Checkbox, CheckboxGroup } from '@munero/brickyard/Checkbox'
import { CopyButton } from '@munero/brickyard/CopyButton'
import { Dialog, DialogActions, DialogBody, DialogTrigger } from '@munero/brickyard/Dialog'
import { Drawer, DrawerTrigger } from '@munero/brickyard/Drawer'
import { FieldGroup } from '@munero/brickyard/FieldGroup'
import { EmptyState, LoadFailure } from '@munero/brickyard/EmptyState'
import { FilterBar, type FilterBarFilter, type FilterValue, readFilters, writeFilters } from '@munero/brickyard/FilterBar'
import { Form } from '@munero/brickyard/Form'
import { formSchema } from '@munero/brickyard/formSchema'
import { IconButton } from '@munero/brickyard/IconButton'
import { Kbd } from '@munero/brickyard/Kbd'
import { Code } from '@munero/brickyard/Code'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { Link } from '@munero/brickyard/Link'
import { Menu } from '@munero/brickyard/Menu'
import { LoadMore } from '@munero/brickyard/LoadMore'
import { type LogLine, LogView } from '@munero/brickyard/LogView'
import { Meter } from '@munero/brickyard/Meter'
import { Notice } from '@munero/brickyard/Notice'
import { NumberField } from '@munero/brickyard/NumberField'
import { Slider } from '@munero/brickyard/Slider'
import { DataTable, type DataTableColumn, type DataTableRow, type DataTableSort } from '@munero/brickyard/DataTable'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { EscapeLayer, type KeyBindingTable, KeymapProvider, useKeyBinding } from '@munero/brickyard/Keymap'
import { Pagination } from '@munero/brickyard/Pagination'
import { Popover, PopoverSection } from '@munero/brickyard/Popover'
import { Progress } from '@munero/brickyard/Progress'
import { RadioGroup } from '@munero/brickyard/RadioGroup'
import { Row, RowList } from '@munero/brickyard/RowList'
import { SearchField } from '@munero/brickyard/SearchField'
import { SecretField } from '@munero/brickyard/SecretField'
import { Combobox } from '@munero/brickyard/Combobox'
import { Select } from '@munero/brickyard/Select'
import { Skeleton } from '@munero/brickyard/Skeleton'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { Switch } from '@munero/brickyard/Switch'
import { Table, type TableColumn } from '@munero/brickyard/Table'
import { Tabs } from '@munero/brickyard/Tabs'
import { type Chapter, ChapterList } from '@munero/brickyard/ChapterList'
import { type Step, StepList } from '@munero/brickyard/StepList'
import { Tag } from '@munero/brickyard/Tag'
import { TagGroup } from '@munero/brickyard/TagGroup'
import { TagInput } from '@munero/brickyard/TagInput'
import { TextField } from '@munero/brickyard/TextField'
import { ToggleGroup } from '@munero/brickyard/ToggleGroup'
import { createToasts, ToastRegion } from '@munero/brickyard/Toast'
import { Tooltip } from '@munero/brickyard/Tooltip'
import { TypedConfirm, type TypedConfirmInitialFocus } from '@munero/brickyard/TypedConfirm'
import { AppBar } from '@munero/brickyard/AppBar'
import { Figure } from '@munero/brickyard/Figure'
import { Compare } from '@munero/brickyard/Compare'
import { ICON_NAMES } from '@munero/brickyard/Icon'
import { MediaTile } from '@munero/brickyard/MediaTile'
import { Prose } from '@munero/brickyard/Prose'
import { AVATAR_BROKEN, AVATAR_PICTURE, BANNER, LANDSCAPE, LOGO_FOR_DARK, LOGO_FOR_LIGHT, MARK, SKETCH } from './media'
import { Icon } from '@munero/brickyard/Icon'
import { InlineEdit } from '@munero/brickyard/InlineEdit'
import { Avatar } from '@munero/brickyard/Avatar'
import { ShellFrame } from './showcase'

const EMBED_DOC = '<!doctype html><meta name="color-scheme" content="light dark"><body style="margin:0;font:16px/1.5 system-ui;padding:16px"><p>An embedded page. Its height comes from the app (mediaHeight), as a preview page that reports its content height would give it.</p></body>'

export interface Demo {
  /** The state or variant shown. */
  readonly state: string
  readonly node: ReactNode
  /** Give the cell the whole row (wide content). */
  readonly wide?: boolean
}

function PendingButton() {
  const [pending, setPending] = useState(false)
  return (
    <Button
      variant="primary"
      isPending={pending}
      onPress={() => {
        setPending(true)
        setTimeout(() => setPending(false), 1600)
      }}
    >
      {pending ? 'Saving note…' : 'Save note'}
    </Button>
  )
}

const REPORT_REASON = 'Waits for Finance to approve: 2 of 3 approvals so far.'
const LONG_REASON =
  'Waits for the legal review: 3 of the 7 quoted passages still need written permission from their authors, and the reviewer has asked to see the final appendix before the report goes to the board.'

/** A load that fails on every try. */
function FailsAgain() {
  const [load, setLoad] = useState({ attempt: 1, isRetrying: false })
  function retry(): void {
    setLoad((last) => ({ ...last, isRetrying: true }))
    setTimeout(() => setLoad((last) => ({ attempt: last.attempt + 1, isRetrying: false })), 20)
  }
  return (
    <EmptyState variant="error" title="The invoices could not be loaded." attempt={load.attempt} isRetrying={load.isRetrying} onRetry={retry} testId="catalog.fails-again">
      Check the connection, then try again.
    </EmptyState>
  )
}

/** disabledReason: Publish refuses with its reason until Finance approves; a press before then answers "Not yet:". */
function ReasonDemo() {
  const [approved, setApproved] = useState(false)
  const [published, setPublished] = useState(false)
  return (
    <div className="demo-stack">
      <div className="demo-row" data-testid="catalog.button-reason.row">
        <Button onPress={() => setApproved(true)} testId="catalog.button-reason.approve">
          {approved ? 'Approved' : 'Approve as Finance'}
        </Button>
        <Button variant="primary" disabledReason={approved ? undefined : REPORT_REASON} onPress={() => setPublished(true)} testId="catalog.button-reason.publish">
          Publish report
        </Button>
      </div>
      {published ? <span className="demo-caption">Published.</span> : null}
    </div>
  )
}

const FINAL_REASON = 'The final version opens once it is published.'

/**
 * disabledReason on a link: publishing finishes 2 seconds after Publish is pressed, while focus can sit on the refused
 * link; when the reason clears, the <a href> that replaces it keeps the focus.
 */
function LinkReasonDemo() {
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState(false)
  useEffect(() => {
    if (!publishing) return undefined
    const timer = setTimeout(() => {
      setPublishing(false)
      setPublished(true)
    }, 2000)
    return () => clearTimeout(timer)
  }, [publishing])
  return (
    <div className="demo-stack">
      <div className="demo-row" data-testid="catalog.button-reason-link.row">
        <Button isPending={publishing} isDisabled={published} onPress={() => setPublishing(true)} testId="catalog.button-reason-link.publish">
          {published ? 'Published' : 'Publish'}
        </Button>
        <Button href="#button" disabledReason={published ? undefined : FINAL_REASON} testId="catalog.button-reason-link.final">
          Open the final version
        </Button>
      </div>
      <span className="demo-caption">{publishing ? 'Publishing: about 2 seconds.' : published ? 'Published.' : 'Not published yet.'}</span>
    </div>
  )
}

/** The key-layer demo's own table: one shortcut, so it never takes a key the rest of the catalogue uses. */
const NOTE_KEYS = [{ id: 'add-note', key: 'n', shift: false, repeat: false, description: 'Add a note' }] as const satisfies KeyBindingTable

/** K, a key that nothing else in the catalogue uses. The other two only show their keys here. */
const PALETTE_KEYS = [
  { id: 'actions', key: 'k', shift: false, repeat: false, description: 'Search actions' },
  { id: 'new-invoice', key: 'i', shift: false, repeat: false, description: 'New invoice' },
  { id: 'export', key: 'e', shift: true, repeat: false, description: 'Export this month' },
] as const satisfies KeyBindingTable

const PALETTE_ACTIONS = [
  { id: 'new-invoice', label: 'New invoice', binding: 'new-invoice', words: ['bill'] },
  { id: 'new-customer', label: 'New customer' },
  { id: 'export', label: 'Export this month', description: 'A CSV file of every invoice', binding: 'export' },
  { id: 'theme', label: 'Change theme' },
  { id: 'reminders', label: 'Send reminders', description: 'To customers who are late' },
  { id: 'invite', label: 'Invite a colleague' },
  { id: 'close-month', label: 'Close the month', disabledReason: 'Two invoices are still open.' },
]

function PaletteDemo() {
  const [ran, setRan] = useState('none')
  return (
    <KeymapProvider bindings={PALETTE_KEYS}>
      <Stack gap="3">
        <CommandPalette
          trigger={<Button testId="catalog.actions.opener">Actions</Button>}
          title="Search actions"
          shortcut="actions"
          actions={PALETTE_ACTIONS}
          onAction={(id) => setRan(PALETTE_ACTIONS.find((a) => a.id === id)?.label ?? id)}
          testId="catalog.actions"
        />
        <p className="demo-text" data-testid="catalog.actions.ran">
          Last action: {ran}
        </p>
      </Stack>
    </KeymapProvider>
  )
}

function KeymapDemo() {
  const [count, setCount] = useState(0)
  const add = () => setCount((c) => c + 1)
  return (
    <KeymapProvider bindings={NOTE_KEYS}>
      <KeymapDemoPage count={count} onAdd={add} />
    </KeymapProvider>
  )
}

function KeymapDemoPage({ count, onAdd }: { readonly count: number; readonly onAdd: () => void }) {
  useKeyBinding('add-note', onAdd)
  return (
    <Stack gap="3">
      <p className="demo-text">
        Press <Kbd keys="N" /> to add a note. Open the menu or the drawer: <Kbd keys="N" /> waits until it closes, and <Kbd keys="Esc" /> closes it.
      </p>
      <Cluster gap="2">
        <Popover trigger={<Button testId="catalog.keymap.menu-trigger">Note menu</Button>} title="Notes" testId="catalog.keymap.menu">
          <PopoverSection testId="catalog.keymap.menu.count">
            <p className="demo-text">{count === 1 ? '1 note' : String(count) + ' notes'} on this preview.</p>
          </PopoverSection>
          <PopoverSection>
            <Button variant="quiet">Show resolved notes</Button>
          </PopoverSection>
        </Popover>
        <DrawerTrigger>
          <Button testId="catalog.keymap.drawer-trigger">Open the notes</Button>
          <Drawer
            title="Notes"
            testId="catalog.keymap.drawer"
            actions={
              <Button variant="primary" onPress={onAdd} testId="catalog.keymap.drawer.add">
                Add a note
              </Button>
            }
          >
            <p className="demo-text">Esc closes this drawer. Enter pressed just after it does not reach Add a note.</p>
          </Drawer>
        </DrawerTrigger>
      </Cluster>
      <StatusLine message={count === 0 ? null : count === 1 ? '1 note added.' : String(count) + ' notes added.'} messageKey={count} testId="catalog.keymap.status" />
    </Stack>
  )
}

/** A Card footer that starts with a plain StatusLine: Save changes the line, which is announced. */
function CardStatusFooterDemo() {
  const [saves, setSaves] = useState(0)
  return (
    <Card
      title="Notifications"
      sub="email · weekly"
      testId="catalog.card-status"
      footer={
        <>
          <StatusLine message={saves > 0 ? 'Changes saved.' : 'Saved 2 minutes ago.'} messageKey={saves} />
          <Button variant="quiet">Discard changes</Button>
          <Button variant="primary" onPress={() => setSaves((n) => n + 1)}>Save</Button>
        </>
      }
    >
      <p className="demo-text">A weekly summary of new comments and finished exports, sent every Monday morning.</p>
    </Card>
  )
}

function EscapeLayerDemo() {
  const [open, setOpen] = useState(false)
  return (
    <Stack gap="3">
      <Switch isSelected={open} onChange={setOpen}>
        Show the filter panel
      </Switch>
      {open ? (
        <KeymapProvider bindings={[]}>
          <EscapeLayer onEscape={() => setOpen(false)} modal={false}>
            <Notice title="Filter panel">A panel of the app's own: Esc closes it (a non-modal layer, so the page's keys keep working).</Notice>
          </EscapeLayer>
        </KeymapProvider>
      ) : null}
    </Stack>
  )
}

function DialogDemo() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="danger" onPress={() => setOpen(true)}>
        Delete note…
      </Button>
      <Dialog title="Delete this note?" role="alertdialog" describedBy="demo-dialog-why" isOpen={open} onOpenChange={setOpen} testId="catalog.delete-note">
        <DialogBody>
          <p id="demo-dialog-why">The note and its box are removed for everyone. This cannot be undone.</p>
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

function TypedConfirmDemo({ inDialog, initialFocus = 'input' }: { readonly inDialog: boolean; readonly initialFocus?: TypedConfirmInitialFocus }) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const body = (
    <TypedConfirm
      word="PURGE"
      actionLabel="Purge 1,204 records"
      pendingLabel="Purging…"
      pending={pending}
      onConfirm={() => {
        setPending(true)
        setTimeout(() => {
          setPending(false)
          setOpen(false)
        }, 1500)
      }}
      onCancel={() => setOpen(false)}
      initialFocus={initialFocus}
      testId={initialFocus === 'cancel' ? 'catalog.purge-cancel-first' : 'catalog.purge'}
    >
      <p>Every record before 1 March is deleted, for everyone.</p>
    </TypedConfirm>
  )
  if (!inDialog) return <div className="demo-panel">{body}</div>
  return (
    <>
      <Button variant="danger" onPress={() => setOpen(true)}>
        {initialFocus === 'cancel' ? 'Purge old records (starts on Cancel)…' : 'Purge old records…'}
      </Button>
      <Dialog title="Purge old records?" isOpen={open} onOpenChange={setOpen}>
        {body}
      </Dialog>
    </>
  )
}

function StatusLineDemo() {
  const [count, setCount] = useState(0)
  return (
    <div className="demo-stack">
      <Button onPress={() => setCount((n) => n + 1)}>Save note</Button>
      <StatusLine message={count ? 'Note saved.' : null} messageKey={count} testId="catalog.status" />
    </div>
  )
}

const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'map', label: 'Map' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'chart', label: 'Chart' },
]

/** A view switch as an app uses it: the press asks the app, which is pending until it has changed the view. */
function ViewSwitchDemo() {
  const [view, setView] = useState('map')
  const [pending, setPending] = useState(false)
  return (
    <ToggleGroup
      label="View"
      items={VIEWS}
      value={view}
      isPending={pending}
      onChange={(next) => {
        setPending(true)
        setTimeout(() => {
          setView(next)
          setPending(false)
        }, 900)
      }}
    />
  )
}

const DEVICES = [
  { id: 'north-mast', label: 'North mast', detail: '433 MHz' },
  { id: 'roof', label: 'Roof', detail: '868 MHz' },
  { id: 'garage', label: 'Garage', detail: '1090 MHz', status: 'offline' },
  { id: 'shed', label: 'Shed', detail: '144.800 MHz' },
  { id: 'car', label: 'Car', detail: '446 MHz' },
  { id: 'spare', label: 'Spare', detail: 'Not set' },
]

/** A device picker whose value the app also changes from outside (its own keys, here a button): the row scrolls the
 * pressed device into view, but not on the first render, where the last device starts pressed past the row's end. */
function DevicePickerDemo() {
  const [device, setDevice] = useState('car')
  const next = () => {
    const at = DEVICES.findIndex((d) => d.id === device)
    setDevice(DEVICES[(at + 1) % DEVICES.length]?.id ?? 'north-mast')
  }
  return (
    <Stack gap="2">
      <ToggleGroup label="Device" variant="scroll" items={DEVICES} value={device} onChange={setDevice} />
      <div>
        <Button size="sm" onPress={next}>
          Next device
        </Button>
      </div>
    </Stack>
  )
}

function SwitchDemo() {
  const [on, setOn] = useState(true)
  const [pending, setPending] = useState(false)
  return (
    <Switch
      isSelected={on}
      isPending={pending}
      onChange={(next) => {
        setPending(true)
        setTimeout(() => {
          setOn(next)
          setPending(false)
        }, 900)
      }}
      description="At 07:00 UTC."
    >
      Send me a summary each morning
    </Switch>
  )
}

/** A caller that owns the value: onChange moves it with every step, onChangeEnd sends it once the drag or key press ends. */
function SliderDemo() {
  const [threshold, setThreshold] = useState(-52)
  const [sent, setSent] = useState<{ readonly value: number; readonly count: number } | null>(null)
  return (
    <div className="demo-stack">
      <Slider
        label="Threshold"
        unit="dB"
        minValue={-60}
        maxValue={0}
        value={threshold}
        onChange={setThreshold}
        onChangeEnd={(value) => setSent((last) => ({ value, count: (last?.count ?? 0) + 1 }))}
        testId="catalog.threshold"
      />
      <StatusLine
        message={sent ? 'Sent ' + String(sent.value).replace('-', '−') + ' dB. Changes sent: ' + String(sent.count) + '.' : null}
        messageKey={sent?.count ?? 0}
        testId="catalog.threshold-sent"
      />
    </div>
  )
}

function FiltersDemo() {
  const all = [
    { id: 'status:open', label: 'Status: open' },
    { id: 'owner:me', label: 'Owner: me' },
    { id: 'tag:design', label: 'Tag: design' },
  ]
  const [items, setItems] = useState(all)
  return (
    <div className="demo-stack">
      <TagGroup label="Active filters" items={items} onRemove={(ids) => setItems((cur) => cur.filter((i) => !ids.includes(i.id)))} testId="catalog.filters" />
      {items.length < all.length ? (
        <Button size="sm" variant="quiet" onPress={() => setItems(all)}>
          Put the filters back
        </Button>
      ) : null}
    </div>
  )
}

/** The app's Filter button takes focus once the last filter goes, and the group renders nothing while empty. */
function FocusWhenEmptyDemo() {
  const all = [
    { id: 'status:open', label: 'Status: open' },
    { id: 'owner:me', label: 'Owner: me' },
  ]
  const [items, setItems] = useState(all)
  const filterButton = useRef<HTMLButtonElement>(null)
  return (
    <div className="demo-stack">
      <Button ref={filterButton} size="sm" onPress={() => setItems(all)}>
        Filter
      </Button>
      <TagGroup
        label="Active filters"
        items={items}
        onRemove={(ids) => setItems((cur) => cur.filter((i) => !ids.includes(i.id)))}
        focusWhenEmpty={filterButton}
        emptyText={null}
        testId="catalog.focus-filters"
      />
    </div>
  )
}

/**
 * One box and its bar: change the text, then save or discard it. "Offline" fails. The bar is in an element of its own, so
 * it stands still among the other examples; ?steps=SaveBar shows it sticking to the window.
 */
function SaveBarDemo() {
  const [saved, setSaved] = useState('Harbour')
  const [name, setName] = useState(saved)
  const [isPending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const save = () => {
    setPending(true)
    setError(undefined)
    window.setTimeout(() => {
      setPending(false)
      if (name === 'Offline') setError('Not saved: the server did not answer.')
      else setSaved(name)
    }, 600)
  }
  return (
    <Stack gap="4">
      <TextField label="Shop name" description='Change it. "Offline" cannot be saved.' value={name} onChange={setName} isReadOnly={isPending} />
      <div>
        <SaveBar unsaved={name === saved ? [] : ['Shop name']} onSave={save} onDiscard={() => setName(saved)} isPending={isPending} error={error} testId="catalog.save" />
      </div>
    </Stack>
  )
}

/** A name that is saved after a moment. "Quay" is refused, and "Offline" fails. */
function InlineEditDemo() {
  return (
    <InlineEdit
      label="Project name"
      description='Try "Quay", which is refused, or "Offline", which fails.'
      defaultValue="Harbour refit"
      onSave={async (name) => {
        await new Promise((done) => window.setTimeout(done, 600))
        if (name === 'Offline') throw new Error('offline')
        return name === 'Quay' ? 'Another project has this name.' : undefined
      }}
      testId="catalog.project"
    />
  )
}

/** A request whose server answers after a moment: press Approve or Reject. Reject fails the first time. */
function ActionReviewDemo() {
  const [status, setStatus] = useState<ActionReviewStatus>('waiting')
  const [choice, setChoice] = useState<ActionReviewChoice>()
  const [error, setError] = useState<string>()
  const failed = useRef(false)
  const send = (next: ActionReviewChoice) => {
    setChoice(next)
    setError(undefined)
    window.setTimeout(() => {
      setChoice(undefined)
      if (next === 'reject' && !failed.current) {
        failed.current = true
        setError('The server did not answer. Your choice was not saved.')
      } else setStatus(next === 'approve' ? 'approved' : 'rejected')
    }, 600)
  }
  return (
    <ActionReview
      action="Delete 14 recordings"
      target="Archive / March"
      effects={['14 recordings are deleted.', 'Links to them stop working.']}
      reversibility="permanent"
      requestedBy="Tidy-up assistant"
      status={status}
      statusDetail={status === 'waiting' ? 'Expires today at 15:00' : 'By you, just now'}
      pendingChoice={choice}
      error={error}
      onApprove={() => send('approve')}
      onReject={() => send('reject')}
      testId="catalog.review"
    />
  )
}

const PRICE_LIST = { label: 'Price list, before and after', before: 'Tea 4.00\nCoffee 5.50\nCocoa 4.80', after: 'Tea 4.16\nCoffee 5.72\nCocoa 4.80' }
const ASSISTANT = { kind: 'agent', name: 'Tidy-up assistant', onBehalfOf: 'Mira Novak' } as const
const PROPOSED: readonly Change[] = [
  { id: 'prices', revision: '7', title: 'Raise the price of 12 products', target: 'Spring price list', effects: ['12 prices go up by 4%.', 'Open orders keep the old price.'], reversibility: 'undoable', risk: { level: 'standard' }, requestedBy: ASSISTANT, details: <DiffView {...PRICE_LIST} /> },
  { id: 'labels', revision: '3', title: 'Print new shelf labels', target: 'Leith shop', effects: ['12 labels are sent to the printer.'], reversibility: 'undoable', risk: { level: 'standard' }, requestedBy: ASSISTANT, dependsOn: ['prices'] },
  { id: 'email', revision: '2', title: 'Email 340 customers', target: 'Customers with an open order', effects: ['Each one gets the new prices.'], reversibility: 'permanent', risk: { level: 'high', reason: 'An email cannot be called back.' }, requestedBy: ASSISTANT, dependsOn: ['prices'] },
  { id: 'archive', revision: '1', title: 'Archive last spring’s price list', target: 'Price lists / Spring 2026', effects: [], reversibility: 'unknown', risk: { level: 'unknown' }, requestedBy: ASSISTANT },
]
const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

/** A server that applies what is approved, one after the other. Printing the labels fails the first time. */
function ChangeSetDemo() {
  const [changes, setChanges] = useState(PROPOSED)
  const hasFailed = useRef(false)
  const set = (id: string, status: ChangeStatus, statusDetail?: string) => setChanges((now) => now.map((c) => (c.id === id ? { ...c, status, statusDetail } : c)))
  const apply = async (ids: readonly string[]) => {
    for (const [i, id] of ids.entries()) {
      set(id, 'applying')
      await pause(900)
      if (id === 'labels' && !hasFailed.current) {
        hasFailed.current = true
        set(id, 'failed', 'The printer did not answer.')
        for (const rest of ids.slice(i + 1)) set(rest, 'skipped')
        return
      }
      set(id, 'applied')
    }
  }
  return (
    <ChangeSet
      label="Changes to the spring price list"
      changes={changes}
      ifOneFails="stops"
      onSend={async (decisions) => {
        await pause(700)
        for (const d of decisions) set(d.id, d.choice === 'approve' ? 'approved' : 'rejected')
        void apply(decisions.filter((d) => d.choice === 'approve').map((d) => d.id))
      }}
      onRetry={async (ids) => {
        await apply(ids)
        // What was not run waits for a decision again.
        setChanges((now) => now.map((c) => (c.status === 'skipped' ? { ...c, status: 'waiting' } : c)))
      }}
      testId="catalog.changes"
    />
  )
}

/** A server that grants what was ticked, and does not take the first revoke. */
function AccessGrantDemo() {
  const [now, setNow] = useState<Pick<AccessGrantProps, 'status' | 'granted' | 'endsAt' | 'error'>>({ status: 'waiting' })
  const hasFailed = useRef(false)
  return (
    <AccessGrant
      requestedBy={{ kind: 'agent', name: 'Refund helper', onBehalfOf: 'Mira Novak' }}
      reason="To refund late parcels"
      permissions={[
        { id: 'read', label: 'Read orders', target: 'All orders', risk: { level: 'standard' } },
        { id: 'refund', label: 'Refund orders', target: 'Orders under £50', risk: { level: 'high', reason: 'Money leaves the account.' } },
      ]}
      periods={[{ id: 'hour', label: 'For 1 hour' }, { id: 'open', label: 'Until I remove it', isOpenEnded: true }]}
      timeZone="Europe/London"
      revokeEffect="It ends at once. Past refunds stay."
      {...now}
      onGrant={async ({ permissions, period }) => {
        await pause(600)
        setNow({ status: 'granted', granted: permissions, endsAt: period === 'open' ? null : '2026-12-26T15:02:00Z' })
      }}
      onDeny={async () => {
        await pause(600)
        setNow({ status: 'denied' })
      }}
      onRevoke={async () => {
        await pause(600)
        if (hasFailed.current) setNow({ status: 'revoked' })
        else setNow({ ...now, error: { choice: 'revoke', reason: 'The server did not answer.' } })
        hasFailed.current = true
      }}
      testId="catalog.access"
    />
  )
}

/** A run on a server that takes a moment to answer. It does not take the first stop. */
function RunViewDemo() {
  const [status, setStatus] = useState<RunStatus>('running')
  const [error, setError] = useState<RunViewProps['error']>()
  const hasFailed = useRef(false)
  const go = (first: RunStatus, then: RunStatus) => async () => {
    setError(undefined)
    await pause(600)
    setStatus(first)
    await pause(1200)
    setStatus(then)
  }
  return (
    <RunView
      name="Import the March orders"
      status={status}
      statusDetail={status === 'stopped' ? '1,042 orders were imported. They are kept.' : status === 'stopping' ? undefined : '1,042 of 2,480 orders'}
      timeZone="Europe/London"
      startedBy={{ kind: 'agent', name: 'Import helper', onBehalfOf: 'Mira Novak' }}
      startedAt="2026-12-26T14:02:00Z"
      endedAt={status === 'stopped' ? '2026-12-26T14:06:12Z' : undefined}
      cost="£0.42"
      costLimit="£2.00"
      error={error}
      onPause={go('pausing', 'paused')}
      onResume={go('running', 'running')}
      onStop={async () => {
        if (hasFailed.current) return go('stopping', 'stopped')()
        await pause(600)
        hasFailed.current = true
        setError({ choice: 'stop', reason: 'The server did not answer.' })
      }}
      onRetry={go('queued', 'running')}
      testId="catalog.run"
    >
      <StepList
        label="Steps of the import"
        steps={[
          { id: 'check', name: 'Check the columns', status: 'done' },
          { id: 'import', name: 'Import 2,480 orders', status: status === 'stopped' ? 'stopped' : 'current' },
          { id: 'stock', name: 'Recalculate stock levels', status: 'next' },
        ]}
      />
    </RunView>
  )
}

const MIRA = { kind: 'human', name: 'Mira Novak' } as const
const HAPPENED: readonly ActivityEvent[] = [
  { id: 'emailed', at: '2026-12-26T14:03:00Z', actor: ASSISTANT, action: 'Emailed 340 customers', target: 'Customers with an open order' },
  { id: 'raised', at: '2026-12-26T14:02:00Z', actor: ASSISTANT, action: 'Raised 12 prices', target: 'Spring price list', undo: { status: 'available' } },
  { id: 'labels', at: '2026-12-26T14:01:00Z', actor: ASSISTANT, action: 'Changed 12 shelf labels', target: 'Leith shop', undo: { status: 'available' } },
  { id: 'imported', at: '2026-12-25T02:00:00Z', actor: { kind: 'system', name: 'Nightly import' }, action: 'Added 48 products', target: 'Stock' },
  { id: 'hours', at: '2026-12-24T16:40:00Z', actor: MIRA, action: 'Changed the opening hours', target: 'Leith shop', details: 'From 09:00 to 08:30' },
]

/** A server that undoes one entry and refuses the other the first time. */
function ActivityTrailDemo() {
  const [events, setEvents] = useState(HAPPENED)
  const hasFailed = useRef(false)
  const set = (id: string, over: Partial<ActivityEvent>) => setEvents((now) => now.map((e) => (e.id === id ? { ...e, ...over } : e)))
  return (
    <ActivityTrail
      label="Activity on the spring price list"
      timeZone="Europe/London"
      events={events}
      onUndo={async (id) => {
        set(id, { undo: { status: 'pending' } })
        await pause(900)
        if (id === 'labels' && !hasFailed.current) {
          hasFailed.current = true
          set(id, { undo: { status: 'failed', reason: 'The printer did not answer.', canRetry: true } })
          return
        }
        const at = '2026-12-26T14:10:00Z'
        set(id, { undo: undefined, undone: { by: MIRA, at } })
        setEvents((now) => [{ id: `undid-${id}`, at, actor: MIRA, action: `Undid: ${now.find((e) => e.id === id)?.action ?? ''}`, target: now.find((e) => e.id === id)?.target ?? '' }, ...now])
      }}
      testId="catalog.activity"
    />
  )
}

/** A thousand changes, each one waiting for the one before it. */
const MANY_CHANGES: readonly Change[] = Array.from({ length: 1000 }, (_, i) => ({
  id: `c${i}`,
  revision: '1',
  title: `Raise the price of product ${i + 1}`,
  target: `Product ${i + 1}`,
  effects: ['The price goes up by 4%.'],
  reversibility: 'undoable',
  risk: { level: 'standard' },
  ...(i > 0 ? { dependsOn: [`c${i - 1}`] } : {}),
}))

const IMPORTED = ['Row checked', 'Row imported', 'A price is missing: 0.00 is used', 'Row skipped: the order number is used twice']
const IMPORT_LEVELS = ['debug', 'info', 'warning', 'error'] as const
const importLines = (from: number, count: number): readonly LogLine[] =>
  Array.from({ length: count }, (_, i) => {
    const kind = (from + i) % 9 === 0 ? 3 : (from + i) % 5 === 0 ? 2 : (from + i) % 2
    return { id: from + i, time: `09:41:${String((from + i) % 60).padStart(2, '0')}`, level: IMPORT_LEVELS[kind] ?? 'info', text: `${from + i} ${IMPORTED[kind] ?? ''}` }
  })

/** A stream whose lines come when they are asked for, so the page is still. */
function LogDemo() {
  const [lines, setLines] = useState(() => importLines(1, 100))
  return (
    <LogView
      label="Import log"
      lines={lines}
      isStreaming
      actions={
        <>
          <Button onPress={() => setLines((now) => [...now, ...importLines(now.length + 1, 50)])}>Write 50 lines</Button>
          <CopyButton value={lines.map((l) => `${l.time} ${l.level} ${l.text}`).join('\n')} label="Copy the log" />
        </>
      }
      testId="catalog.log"
    />
  )
}

/** Three pages, a second each. The second fails once, so pressing the button again shows a retry. */
function LoadMoreDemo() {
  const [pages, setPages] = useState(1)
  const [phase, setPhase] = useState<'idle' | 'busy' | 'failed'>('idle')
  const failedOnce = useRef(false)
  const load = () => {
    setPhase('busy')
    window.setTimeout(() => {
      if (pages === 2 && !failedOnce.current) {
        failedOnce.current = true
        setPhase('failed')
        return
      }
      setPages((n) => n + 1)
      setPhase('idle')
    }, 1000)
  }
  return (
    <Card title="Errors" padding="none">
      <RowList label="Errors">
        {Array.from({ length: pages * 2 }, (_, i) => (
          <Row key={i} id={`e${i}`} title={['Upload failed', 'The export stopped'][i % 2]} meta={`${14 - i}:02`} />
        ))}
      </RowList>
      <LoadMore
        label="Load older"
        onPress={load}
        isBusy={phase === 'busy'}
        busyText="Loading older errors…"
        hasMore={pages < 3}
        endText="No older errors."
        error={phase === 'failed' && <LoadFailure title="The older errors could not be loaded.">Check the connection, then press Load older again.</LoadFailure>}
        announcement={pages > 1 ? '2 more loaded.' : undefined}
        testId="catalog.load-more"
      />
    </Card>
  )
}

const STAFF = ['Ada Lovelace', 'Alan Turing', 'Annie Easley', 'Barbara Liskov', 'Dorothy Vaughan', 'Edsger Dijkstra', 'Grace Hopper', 'Hedy Lamarr', 'Katherine Johnson', 'Margaret Hamilton', 'Mary Jackson', 'Radia Perlman'].map((label) => ({ id: label.toLowerCase().replace(' ', '-'), label }))

/** A server that takes most of a second, and fails once for "x". */
function UploadDemo() {
  const [files, setFiles] = useState<readonly FileFieldFile[]>([])
  const count = useRef(0)
  const send = (id: string, fails: boolean) => {
    let progress = 0
    const timer = window.setInterval(() => {
      progress += 20
      const isLost = fails && progress === 60
      setFiles((now) => now.map((file) => (file.id === id ? { ...file, progress, ...(isLost ? { error: 'The connection was lost.' } : {}) } : file)))
      if (progress === 100 || isLost) window.clearInterval(timer)
    }, 300)
  }
  return (
    <FileField
      label="Photos"
      description="Nothing leaves this page."
      allowsMultiple
      files={files}
      onSelect={(chosen) => {
        const added = chosen.map((file) => ({ id: String(count.current++), name: file.name, sizeBytes: file.size, progress: 0 }))
        setFiles((now) => [...now, ...added])
        for (const { id } of added) send(id, id === '1')
      }}
      onRemove={(id) => setFiles((now) => now.filter((file) => file.id !== id))}
      testId="catalog.photos"
    />
  )
}

function ServerCombobox() {
  const [found, setFound] = useState<typeof STAFF>([])
  const [phase, setPhase] = useState<'idle' | 'busy' | 'failed'>('idle')
  const timer = useRef(0)
  const failedOnce = useRef(false)
  const words = useRef('')
  const search = () => {
    window.clearTimeout(timer.current)
    const text = words.current.trim().toLowerCase()
    if (text === '') {
      setFound([])
      setPhase('idle')
      return
    }
    setPhase('busy')
    timer.current = window.setTimeout(() => {
      if (text === 'x' && !failedOnce.current) {
        failedOnce.current = true
        setPhase('failed')
        return
      }
      setFound(STAFF.filter((p) => p.label.toLowerCase().includes(text)))
      setPhase('idle')
    }, 700)
  }
  return (
    <Combobox
      label="Assignee"
      description="Type a name. The letter x fails once."
      options={found}
      filter="none"
      onInputChange={(text) => {
        words.current = text
        search()
      }}
      isBusy={phase === 'busy'}
      loadingText="Looking for people…"
      emptyText="Nobody has that name."
      error={phase === 'failed' && <LoadFailure title="The people could not be loaded." onRetry={search} />}
      testId="catalog.people"
    />
  )
}

function FormDemo() {
  const [saved, setSaved] = useState(0)
  return (
    <Form onSubmit={() => setSaved((n) => n + 1)} testId="catalog.note-form">
      <TextField name="title" label="Title" isRequired errorMessage="Enter a title for the note." />
      <TextField name="text" label="Note" multiline rows={3} description="What is wrong, and where." isRequired errorMessage="Say what is wrong." />
      <TextField name="timecode" label="Timecode" variant="mono" width="s" description="Minutes and seconds, like 00:41." isRequired pattern="[0-9]{2}:[0-9]{2}" errorMessage="Enter the timecode as minutes and seconds, like 00:41." />
      <div>
        <Button type="submit" variant="primary">
          Save note
        </Button>
      </div>
      <StatusLine message={saved === 0 ? null : 'Note saved.'} messageKey={saved} testId="catalog.note-form.status" />
    </Form>
  )
}

/** Two times checked against each other on Save: the error is the group's, and the summary links it to the first box. */
function HoursFormDemo() {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(0)
  return (
    <Form
      aria-label="Shop hours"
      validationErrors={errors}
      onSubmit={(data) => {
        const wrong = String(data.get('to')) <= String(data.get('from'))
        setErrors(wrong ? { hours: 'Choose an end after the start.' } : {})
        if (!wrong) setSaved((n) => n + 1)
      }}
      testId="catalog.hours-form"
    >
      <TextField name="shop" label="Shop" defaultValue="Harbour" />
      <FieldGroup label="Opening hours" description="Use the 24-hour clock, like 09:00." name="hours" layout="row" testId="catalog.hours-form.hours">
        <TextField name="from" label="From" width="s" defaultValue="17:00" />
        <TextField name="to" label="To" width="s" defaultValue="09:00" />
      </FieldGroup>
      <div>
        <Button type="submit" variant="primary">
          Save hours
        </Button>
      </div>
      <StatusLine message={saved === 0 ? null : 'Hours saved.'} messageKey={saved} testId="catalog.hours-form.status" />
    </Form>
  )
}

/** A server's refusal: one error on a field that can be put right in the other, and one that belongs to no field. */
function PrintFormDemo() {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sent, setSent] = useState(0)
  return (
    <Form
      aria-label="Print pages"
      validationErrors={errors}
      onSubmit={(data) => {
        const wrong = Number(data.get('last')) < Number(data.get('first'))
        setErrors(wrong ? { last: 'The last page is before the first.', printer: 'The printer is out of paper.' } : {})
        if (!wrong) setSent((n) => n + 1)
      }}
      testId="catalog.print-form"
    >
      <TextField name="first" label="First page" width="s" inputMode="numeric" defaultValue="12" />
      <TextField name="last" label="Last page" width="s" inputMode="numeric" defaultValue="4" />
      <div>
        <Button type="submit" variant="primary">
          Print
        </Button>
      </div>
      <StatusLine message={sent === 0 ? null : 'Sent to the printer.'} messageKey={sent} testId="catalog.print-form.status" />
    </Form>
  )
}

const ORDER_FILTERS: readonly FilterBarFilter[] = [
  { key: 'status', label: 'Status', values: { open: 'Open', late: 'Late', sent: 'Sent' } },
  { key: 'customer', label: 'Customer' },
]
const FILTERED_ORDERS = [
  { id: '1041', status: 'open', customer: 'Harbour Cafe' },
  { id: '1040', status: 'late', customer: 'North Street Books' },
  { id: '1039', status: 'sent', customer: 'Harbour Cafe' },
  { id: '1038', status: 'late', customer: 'Mill Lane Garage' },
  { id: '1037', status: 'sent', customer: 'Whitmore and Daughters Agricultural Supplies' },
]

/** The filters live in an address, shown as text; the results take a moment, as from a server. */
function FilterBarDemo() {
  const [address, setAddress] = useState('status=open&status=late&page=2')
  const [loaded, setLoaded] = useState(address)
  useEffect(() => {
    const timer = window.setTimeout(() => setLoaded(address), 600)
    return () => window.clearTimeout(timer)
  }, [address])
  const find = (from: string) => {
    const { status, customer } = readFilters(from, ORDER_FILTERS)
    const words = customer?.[0]?.toLowerCase() ?? ''
    return FILTERED_ORDERS.filter((order) => (status?.includes(order.status) ?? true) && order.customer.toLowerCase().includes(words))
  }
  const orders = find(loaded)
  return (
    <Stack gap="3">
      <FilterBar
        label="Filter orders"
        filters={ORDER_FILTERS}
        value={readFilters(address, ORDER_FILTERS)}
        onChange={(value: FilterValue) => setAddress(writeFilters(address, value, ORDER_FILTERS, { drop: ['page'] }).toString())}
        resultCount={orders.length}
        isBusy={loaded !== address}
        testId="catalog.order-filters"
      >
        {(value) => (
          <>
            <CheckboxGroup
              name="status"
              label="Status"
              options={[
                { value: 'open', label: 'Open' },
                { value: 'late', label: 'Late' },
                { value: 'sent', label: 'Sent' },
              ]}
              defaultValue={[...(value.status ?? [])]}
            />
            <TextField name="customer" label="Customer" description="Any part of the name." defaultValue={value.customer?.[0] ?? ''} />
          </>
        )}
      </FilterBar>
      <RowList label="Orders" testId="catalog.order-list">
        {orders.map((order) => (
          <Row key={order.id} id={order.id} title={`Order ${order.id}`} meta={`${order.customer} · ${ORDER_FILTERS[0]?.values?.[order.status] ?? ''}`} />
        ))}
      </RowList>
      <p>
        The address: <Code testId="catalog.order-address">{`/orders?${address}`}</Code>
      </p>
    </Stack>
  )
}

/** A day is submitted as 2027-03-12, so two of them compare as text. */
const booking = formSchema(
  v.object({
    stay: v.pipe(
      v.object({ from: v.string(), to: v.string() }),
      v.check(({ from, to }) => from <= to, 'Choose a last day that is not before the first day.'),
    ),
  }),
)

function DateRangeDemo() {
  const [sent, setSent] = useState<string | null>(null)
  return (
    <Form aria-label="Book a stay" schema={booking} onSubmit={(_data, _event, { stay }) => setSent(`Sent: ${stay.from} to ${stay.to}.`)} testId="catalog.stay-form">
      <FieldGroup label="Stay" name="stay" description="Both days are included." layout="row" testId="catalog.stay-form.stay">
        <DateTimeField label="First day" name="stay.from" granularity="day" timeZone="Europe/London" defaultValue="2027-03-12" isRequired errorMessage="Enter the first day." />
        <DateTimeField label="Last day" name="stay.to" granularity="day" timeZone="Europe/London" defaultValue="2027-03-09" isRequired errorMessage="Enter the last day." />
      </FieldGroup>
      <div>
        <Button type="submit" variant="primary">
          Ask for these days
        </Button>
      </div>
      <StatusLine message={sent} testId="catalog.stay-form.status" />
    </Form>
  )
}

/** The rules of the whole form, in a schema that asks a slow service whether the reference is taken. */
const delivery = formSchema(
  v.objectAsync({
    reference: v.pipeAsync(
      v.string(),
      v.checkAsync(async (reference) => {
        await new Promise((done) => window.setTimeout(done, 400))
        return reference !== 'A-100'
      }, 'Another delivery has this reference. Enter a new one.'),
    ),
    boxes: v.pipe(v.number('Enter a number of boxes.'), v.maxValue(40, 'Enter 40 boxes or fewer.')),
    days: v.pipe(v.array(v.string()), v.minLength(1, 'Choose at least one day.')),
  }),
  { numbers: ['boxes'], lists: ['days'] },
)

function SchemaFormDemo() {
  const [isChecking, setChecking] = useState(false)
  const [saved, setSaved] = useState<{ readonly count: number; readonly words: string }>({ count: 0, words: '' })
  return (
    <Form
      aria-label="New delivery"
      schema={delivery}
      onCheckingChange={setChecking}
      onSubmit={(_data, _event, value) => setSaved(({ count }) => ({ count: count + 1, words: `Saved: ${value.boxes} boxes, ${value.days.length === 1 ? 'one day' : `${value.days.length} days`}.` }))}
      testId="catalog.delivery-form"
    >
      <TextField name="reference" label="Reference" width="m" defaultValue="A-100" isRequired errorMessage="Enter a reference." />
      <NumberField name="boxes" label="Boxes" defaultValue={60} />
      <CheckboxGroup
        name="days"
        label="Days"
        options={[
          { value: 'mon', label: 'Monday' },
          { value: 'wed', label: 'Wednesday' },
          { value: 'fri', label: 'Friday' },
        ]}
      />
      <div>
        <Button type="submit" variant="primary" isPending={isChecking}>
          Save delivery
        </Button>
      </div>
      <StatusLine message={saved.count === 0 ? null : saved.words} messageKey={saved.count} testId="catalog.delivery-form.status" />
    </Form>
  )
}

/** A number the page checks itself, as an app with its own rules does: the value is kept as committed (on blur or
 *  Enter), validate() says the fault, and the submit handler checks the committed value again and places a fault it
 *  finds as validationErrors, as a server's refusal would be placed. */
function LimitFormDemo() {
  const [entered, setEntered] = useState<number | undefined>(undefined)
  const enteredNow = useRef<number | undefined>(undefined)
  const [placed, setPlaced] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<number | null>(null)
  const fault = (n: number) => (Number.isNaN(n) || n < 3 || n > 40 ? 'Retries: enter 3 to 40.' : null)
  const value = entered ?? 12
  return (
    <Form
      aria-label="Retry limit"
      validationErrors={placed}
      summaryTitle="Not saved: one value is out of range."
      onSubmit={() => {
        const current = enteredNow.current ?? 12
        const found = fault(current)
        if (found) {
          setPlaced({ retries: found })
          return
        }
        setPlaced({})
        setSaved(current)
      }}
      testId="catalog.limit-form"
    >
      <NumberField
        name="retries"
        label="Retries, at most"
        value={value}
        validate={() => fault(value)}
        onChange={(next) => {
          enteredNow.current = next
          setEntered(next)
        }}
        testId="catalog.limit-form.retries"
      />
      <StatusLine message={saved === null ? null : `Saved: ${saved} retries.`} testId="catalog.limit-form.status" />
      <div>
        <Button type="submit" variant="primary">
          Save limit
        </Button>
      </div>
    </Form>
  )
}

const NAV = [
  { id: 'home', label: 'Home', href: '#appnav', icon: <Icon name="home" /> },
  { id: 'projects', label: 'Projects', href: '#appnav', icon: <Icon name="grid" /> },
  { id: 'review', label: 'Review', href: '#appnav', icon: <Icon name="eye" /> },
  { id: 'brand', label: 'Brand kit', href: '#appnav', icon: <Icon name="palette" /> },
]
const NAV_MANY = [
  ...NAV,
  { id: 'stats', label: 'Stats', href: '#appnav', icon: <Icon name="chart" />, detail: 'Weekly summaries and exports' },
  { id: 'settings', label: 'Settings', href: '#appnav', icon: <Icon name="settings" />, detail: 'Accounts, storage and data' },
]

interface Job {
  readonly id: string
  readonly name: string
  readonly took: number
  readonly status: 'done' | 'failed' | 'running'
}
const JOBS: readonly Job[] = [
  { id: 'j1', name: 'Export report 3', took: 412.5, status: 'done' },
  { id: 'j2', name: 'Captions', took: 18, status: 'done' },
  { id: 'j3', name: 'Thumbnail', took: 3.2, status: 'failed' },
  { id: 'j4', name: 'Upload', took: 0, status: 'running' },
]

// Table narrowLayout="stack": a few records read one at a time, the name column the row header (each card's title).
interface ExportRow {
  readonly id: string
  readonly name: string
  readonly status: 'done' | 'failed' | 'running'
  readonly started: string
  readonly took: number
  readonly owner: string
}
const EXPORTS: readonly ExportRow[] = [
  { id: 'x1', name: 'Quarterly report', status: 'done', started: '17 Dec, 09:12', took: 412.5, owner: 'Sam Okafor' },
  { id: 'x2', name: 'Captions', status: 'failed', started: '17 Dec, 10:40', took: 18, owner: 'Ana Ruiz' },
  { id: 'x3', name: 'Brand pack', status: 'running', started: '17 Dec, 11:05', took: 3.2, owner: 'Lee Park' },
]
const EXPORTS_LONG: readonly ExportRow[] = [
  {
    id: 'l1',
    name: 'Spring launch campaign, regional cut with burned-in captions and the revised end card for review',
    status: 'done',
    started: 'Wednesday 17 December 2026, 09:12',
    took: 412.5,
    owner: 'Alexandra Montgomery-Okafor',
  },
  { id: 'l2', name: 'QA', status: 'failed', started: '17 Dec, 10:40', took: 18, owner: 'Ana Ruiz' },
]
const exportTone = (s: ExportRow['status']) => (s === 'done' ? 'success' : s === 'failed' ? 'danger' : 'info')
const EXPORT_COLUMNS: readonly TableColumn<ExportRow>[] = [
  { key: 'name', header: 'Export', isRowHeader: true, cell: (e) => e.name },
  { key: 'status', header: 'Status', cell: (e) => <Tag tone={exportTone(e.status)}>{e.status}</Tag> },
  { key: 'started', header: 'Started', cell: (e) => e.started },
  { key: 'took', header: 'Took (s)', numeric: true, cell: (e) => e.took.toFixed(1) },
  { key: 'owner', header: 'Owner', cell: (e) => e.owner },
]
const EXPORT_COLUMNS_LONG: readonly TableColumn<ExportRow>[] = [
  { key: 'name', header: 'Export', isRowHeader: true, cell: (e) => e.name },
  { key: 'status', header: 'Status', cell: (e) => <Tag tone={exportTone(e.status)}>{e.status}</Tag> },
  { key: 'path', header: 'File', cell: (e) => `/exports/2026/12/${e.id}/spring-launch-campaign-regional-cut-final-v3.mp4` },
  { key: 'started', header: 'Started, local date and time', cell: (e) => e.started },
  { key: 'owner', header: 'Owner', cell: (e) => e.owner },
]
// Status first in `columns`: stacked, the row header still comes first; as a table the app's order stands.
const EXPORT_COLUMNS_STATUS_FIRST: readonly TableColumn<ExportRow>[] = [EXPORT_COLUMNS[1]!, EXPORT_COLUMNS[0]!, EXPORT_COLUMNS[2]!, EXPORT_COLUMNS[3]!]
const EXPORT_COLUMNS_NO_ROW_HEADER: readonly TableColumn<ExportRow>[] = EXPORT_COLUMNS.map((c) => ({ ...c, isRowHeader: false }))
// A row's controls, each named with its record in visually hidden text ("Download Quarterly report").
const EXPORT_COLUMNS_ACTIONS: readonly TableColumn<ExportRow>[] = [
  ...EXPORT_COLUMNS.slice(0, 3),
  {
    key: 'actions',
    header: 'Actions',
    isAction: true,
    cell: (e) =>
      e.status === 'failed' ? (
        <Button size="sm">
          Retry<span className="by-visually-hidden"> {e.name}</span>
        </Button>
      ) : (
        <>
          <Button size="sm">
            Download<span className="by-visually-hidden"> {e.name}</span>
          </Button>
          <Button size="sm" variant="quiet">
            Delete<span className="by-visually-hidden"> {e.name}</span>
          </Button>
        </>
      ),
  },
]

const OPTIONS = [
  { id: 'atlas', label: 'Atlas', description: 'The main project' },
  { id: 'beacon', label: 'Beacon' },
  { id: 'cinder', label: 'Cinder' },
  { id: 'delta', label: 'Delta' },
  { id: 'archive', label: 'Archive', isDisabled: true },
]

const DemoBox = ({ label }: { readonly label: string }) => <div className="demo-box">{label}</div>

const MINI_REGISTRY = createWidgetRegistry([
  defineWidget({ id: 'demo.a', title: 'Open tasks', description: 'Tasks waiting.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Open tasks" sub="4"><p className="demo-text">4 tasks need a review.</p></Widget> }),
  defineWidget({ id: 'demo.b', title: 'Storage', description: 'How full storage is.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Storage"><Meter label="Used" value={71} valueText="71 of 100 GB" /></Widget> }),
])
const MINI_LAYOUT: PageLayout = {
  version: 1,
  page: 'catalog.mini',
  columns: { compact: 4, medium: 8, expanded: 12 },
  items: [
    { id: 'tasks', type: 'demo.a', x: 0, y: 0, w: 6, h: 2 },
    { id: 'storage', type: 'demo.b', x: 6, y: 0, w: 6, h: 2 },
  ],
}
function MiniWidgetGrid({ editing }: { readonly editing: boolean }) {
  const [layout, setLayout] = useState(MINI_LAYOUT)
  return <WidgetGrid layout={layout} defaultLayout={MINI_LAYOUT} registry={MINI_REGISTRY} onLayoutChange={setLayout} isEditing={editing} editable={false} label={editing ? 'Demo widgets, editing' : 'Demo widgets'} testId={editing ? 'demo.mini-edit' : 'demo.mini'} />
}

type ProjectView = 'overview' | 'activity' | 'files'

const PROJECT_VIEWS: readonly ProjectView[] = ['overview', 'activity', 'files']

/** The view the URL names: here the hash plays the router (#project-activity). */
function viewFromUrl(): ProjectView {
  return PROJECT_VIEWS.find((v) => window.location.hash === `#project-${v}`) ?? 'overview'
}

/** Link tabs as an app routes them: each tab an href, the selection read back from the URL, the panel's state from its data. */
function LinkTabsDemo() {
  const [view, setView] = useState<ProjectView>(viewFromUrl)
  useEffect(() => {
    const follow = () => setView(viewFromUrl())
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])
  return (
    <Tabs
      label="Project views"
      tabs={[
        { id: 'overview', label: 'Overview', href: '#project-overview', content: <p className="demo-text">The project at a glance.</p> },
        { id: 'activity', label: 'Activity', href: '#project-activity', content: <Skeleton variant="text" lines={3} label="Loading the activity…" /> },
        { id: 'files', label: 'Files', href: '#project-files', content: <p className="demo-text">No files yet.</p> },
      ]}
      selectedKey={view}
      panelState={view === 'activity' ? 'loading' : view === 'files' ? 'empty' : 'idle'}
    />
  )
}

const RECORD_VIEWS = ['Overview', 'Activity', 'Files', 'Drawings', 'Budget', 'Schedule', 'Suppliers', 'Contracts', 'Risks', 'Reports', 'Settings'] as const

/** The record view the URL names (#record-budget); a page loaded with none opens on its last view, Settings. */
function recordViewFromUrl(): string {
  return RECORD_VIEWS.map((v) => v.toLowerCase()).find((v) => window.location.hash === `#record-${v}`) ?? 'settings'
}

/**
 * A long row of link tabs, loaded on its last view: on a phone the row scrolls so the selected tab is in view, centred
 * as far as the row allows, and each end that hides tabs fades. Choosing a tab moves the row only as far as needed.
 */
function LongLinkTabsDemo() {
  const [view, setView] = useState(recordViewFromUrl)
  useEffect(() => {
    const follow = () => setView(recordViewFromUrl())
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])
  return (
    <Tabs
      label="Record views"
      tabs={RECORD_VIEWS.map((v) => ({
        id: v.toLowerCase(),
        label: v,
        href: `#record-${v.toLowerCase()}`,
        ...(v === 'Activity' ? { badge: 12 } : {}),
        content: <p className="demo-text">The {v} page of this record.</p>,
      }))}
      selectedKey={view}
      testId="catalog.record-tabs"
    />
  )
}

const RECORD_VIEWS_AR = ['نظرة عامة', 'النشاط', 'الملفات', 'الرسومات', 'الميزانية', 'الجدول', 'الموردون', 'العقود', 'المخاطر', 'التقارير', 'الإعدادات'] as const

const REPORT_VIEWS = ['Summary', 'By week', 'By month', 'By region', 'By supplier', 'Exceptions', 'Trends', 'Forecast', 'Notes'] as const

/** A flat still for a chapter: sky, ground and a sun, in one of a few palettes (an invented episode). */
const still = (sky: string, ground: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="${sky}"/><rect y="118" width="320" height="62" fill="${ground}"/><circle cx="230" cy="52" r="22" fill="#fff3c4"/></svg>`)}`
const STILLS = [still('#f4c27a', '#2f6f8f'), still('#9fc6e8', '#3f7f5f'), still('#2b2d5c', '#5a4b8a'), still('#e9a17c', '#9a5a46'), still('#bfe0f0', '#6aa7c4'), still('#3a3f4a', '#59606e')]
const SHOT_LABELS = ['Cold open: the harbour at dawn', 'Title card', 'Mira reaches the market', 'The fish stall argument', 'Rooftop chase', 'Rain begins', 'Under the bridge', 'The lantern shop']
const SHOT_LENGTHS = [41, 12, 77, 98, 64, 35, 52, 88]
const SHOTS: readonly Chapter[] = SHOT_LABELS.map((label, i) => {
  const start = SHOT_LENGTHS.slice(0, i).reduce((a, b) => a + b, 0)
  const markers: Chapter['markers'] = i === 0 ? [{ label: 'retake', tone: 'warning' }, { label: 'note', tone: 'info' }] : i === 3 ? [{ label: 'approved', tone: 'success' }] : undefined
  return { id: `shot-${i + 1}`, label, start, end: start + (SHOT_LENGTHS[i] ?? 0), thumbnail: STILLS[i % STILLS.length], ...(markers ? { markers } : {}) }
})
const TRACKS: readonly Chapter[] = [
  { id: 'intro', label: 'Introduction', start: 0, end: 95 },
  { id: 'interview', label: 'The interview', start: 95, end: 2410 },
  { id: 'questions', label: 'Listener questions', start: 2410, end: 3725 },
  { id: 'outro', label: 'What comes next week', start: 3725, end: 3801 },
]

/** A player's current chapter moving on: followCurrent keeps it in view; focus stays where the user left it. */
function FollowingChapters() {
  const [index, setIndex] = useState(1)
  const [chosen, setChosen] = useState('')
  const current = SHOTS[index]?.id ?? 'shot-1'
  return (
    <Stack gap="3">
      <Cluster gap="2">
        <Button onPress={() => setIndex((i) => (i + 1) % SHOTS.length)}>Play the next shot</Button>
        <StatusLine message={chosen ? `Seeking to the start of ${SHOTS.find((s) => s.id === chosen)?.label ?? chosen}.` : null} messageKey={chosen} testId="catalog.chapters-seek" />
      </Cluster>
      <ChapterList chapters={SHOTS} currentId={current} followCurrent onSelect={(id) => setChosen(id)} testId="catalog.chapters" />
    </Stack>
  )
}

// StepList: a six-step order import in each state, and a twelve-step report run under an app's page header, the
// fixture tests/visual/steplist.spec.ts measures on a phone's first screen. Invented and app-neutral.
const STEP_LABEL = 'Steps of the order import'
const IMPORT_DONE: readonly Step[] = [
  { id: 'upload', name: 'Upload the file', status: 'done', meta: 'Took 4 s' },
  { id: 'columns', name: 'Check the columns', status: 'done', meta: '12 columns, all recognised' },
  { id: 'match', name: 'Match customers against the existing accounts, closed accounts included', status: 'done', meta: '2,311 matched, 169 new' },
]
const IMPORT_RUNNING: Step = {
  id: 'import',
  name: 'Import 2,480 orders',
  status: 'current',
  stateText: 'Running',
  meta: (
    <>
      <Progress label="Orders imported" value={42} valueText="1,042 of 2,480 orders" />
      <span>Started 2 min ago, usually about 5 min</span>
    </>
  ),
}
const IMPORT_STOCK: Step = { id: 'stock', name: 'Recalculate stock levels', status: 'next', meta: 'About 1 min' }
const IMPORT_SEND: Step = { id: 'send', name: 'Send the summary to the warehouse team', status: 'next' }

function reportSteps(): readonly Step[] {
  const done = (id: string, name: string, took: string): Step => ({ id, name, status: 'done', meta: `Took ${took}` })
  return [
    done('fetch', 'Fetch the source files', '6 s'),
    done('types', 'Check the column types', '2 s'),
    done('dupes', 'Remove duplicate rows', '11 s'),
    done('match', 'Match customer records against the old billing system’s accounts, closed accounts included', '1 min 4 s'),
    done('currency', 'Convert currencies to pounds', '3 s'),
    {
      id: 'tables',
      name: 'Build the summary tables',
      status: 'failed',
      meta: (
        <>
          <span>2 tables had no rows for March; the report goes on without them.</span>
          <Link href="#steplist">Open the log</Link>
        </>
      ),
    },
    done('charts', 'Draw the charts', '27 s'),
    done('words', 'Write the commentary', '42 s'),
    {
      id: 'pdf',
      name: 'Render the PDF',
      status: 'current',
      stateText: 'Running',
      meta: (
        <>
          <Progress label="Pages rendered" value={38} valueText="19 of 50 pages" />
          <span>Started 1 min ago, usually about 3 min</span>
        </>
      ),
    },
    { id: 'links', name: 'Check the PDF’s links and page numbers', status: 'next' },
    { id: 'archive', name: 'Upload to the archive', status: 'next' },
    { id: 'email', name: 'Email the board', status: 'next' },
  ]
}

// An app's page above a long run: the header and heading a phone shows before the list.
function LongRunDemo() {
  return (
    <div data-testid="catalog.steplist-long">
      <PageHeader title="March board report" sub="Monthly report · run started 09:14" back={{ href: '#steplist', label: 'Reports' }} />
      <h3 className="demo-heading">Steps</h3>
      <StepList label="Steps of the March board report" steps={reportSteps()} testId="catalog.steplist-long.steps" />
    </div>
  )
}

// The last action run is said in a StatusLine, and Delete note asks first: the dialog gives focus back to the menu's button.
function MenuDemo() {
  const [last, setLast] = useState<string | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  return (
    <div className="demo-stack">
      <Menu
        trigger={<Button iconEnd={<Icon name="chevron-down" size="sm" />}>Note actions</Button>}
        items={[
          { id: 'rename', label: 'Rename', icon: <Icon name="edit" size="sm" /> },
          { id: 'move', label: 'Move to a folder', description: 'Its link stays the same.', icon: <Icon name="folder" size="sm" /> },
          { id: 'publish', label: 'Publish', disabledReason: 'Waits for Finance to approve.', icon: <Icon name="upload" size="sm" /> },
          { id: 'delete', label: 'Delete note', tone: 'danger', icon: <Icon name="trash" size="sm" /> },
        ]}
        onAction={(id) => (id === 'delete' ? setIsAsking(true) : setLast(id === 'rename' ? 'Renamed.' : 'Moved.'))}
        testId="catalog.menu-note"
      />
      <StatusLine message={last} />
      <Dialog title="Delete this note?" isOpen={isAsking} onOpenChange={setIsAsking} testId="catalog.menu-dialog">
        <DialogBody>
          <p>Its history goes with it.</p>
        </DialogBody>
        <DialogActions>
          <Button onPress={() => setIsAsking(false)}>Keep it</Button>
          <Button variant="danger" onPress={() => setIsAsking(false)}>
            Delete note
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

const messages = createToasts()

/** One region for the page's messages, as an app has one at its root. Each button stands for work that ends later. */
function ToastDemo() {
  return (
    <>
      <Cluster gap="2">
        <Button onPress={() => messages.show({ id: 'march', title: 'The March export is ready.', text: '214 rows.', tone: 'success', action: { label: 'Open it', href: '#toast' } })}>Export March</Button>
        <Button onPress={() => messages.show({ id: 'import', title: 'Import paused.', text: 'It goes on when you are online again.' })}>Pause the import</Button>
        <Button onPress={() => messages.show({ id: 'sync', title: 'Sync failed.', text: 'The server did not answer.', tone: 'danger', action: { label: 'Try again', onPress: () => messages.show({ id: 'sync', title: 'Sync done.', tone: 'success' }) } })}>Fail the sync</Button>
      </Cluster>
      <ToastRegion toasts={messages} testId="catalog.toast-region" />
    </>
  )
}

function ToastOverDialog() {
  return (
    <DialogTrigger>
      <Button>Open a dialog</Button>
      <Dialog title="Export">
        <DialogBody>
          <p>The message stands over the dialog, and F6 reaches it from here.</p>
          <Button onPress={() => messages.show({ id: 'april', title: 'The April export is ready.', tone: 'success' })}>Export April</Button>
        </DialogBody>
      </Dialog>
    </DialogTrigger>
  )
}

// The note is drawn outside the dialog, and the pointer can still reach it.
function TooltipInDialog() {
  return (
    <DialogTrigger>
      <Button>Open settings</Button>
      <Dialog title="Export settings">
        {({ close }) => (
          <>
            <DialogBody>
              <p>The report goes out as a PDF.</p>
            </DialogBody>
            <DialogActions>
              <Tooltip trigger={<Button onPress={close}>Save settings</Button>} text="Used from tonight on." testId="catalog.tooltip-dialog" />
            </DialogActions>
          </>
        )}
      </Dialog>
    </DialogTrigger>
  )
}

const MANY_ACTIONS = Array.from({ length: 24 }, (_, i) => ({ id: 'folder-' + String(i + 1), label: 'Move to folder ' + String(i + 1) }))

const TRAIL = [
  { id: 'home', label: 'Home', href: '#breadcrumbs' },
  { id: 'customers', label: 'Customers', href: '#breadcrumbs' },
  { id: 'orders', label: 'Orders', href: '#breadcrumbs' },
]

const ORDER_COLUMNS: readonly DataTableColumn[] = [
  { key: 'order', header: 'Order', isSortable: true },
  { key: 'customer', header: 'Customer', isSortable: true },
  { key: 'placed', header: 'Placed', isSortable: true },
  { key: 'total', header: 'Total (£)', isSortable: true, numeric: true },
]
const orderRow = (id: string, customer: string, placed: string, date: string, total: number): DataTableRow => ({ id, label: 'Order ' + id, cells: { order: 'Order ' + id, customer, placed, total: total.toFixed(2) }, sortValues: { placed: date, total } })
const ORDER_ROWS: readonly DataTableRow[] = [
  orderRow('1042', 'Mira Okafor', '12 March', '2026-03-12', 48),
  { ...orderRow('1041', 'Sam Reed', '11 March', '2026-03-11', 312.5), isDisabled: true, disabledReason: 'It is already on its way.' },
  orderRow('1040', 'Jo Lind', '9 March', '2026-03-09', 9.99),
  orderRow('1039', 'Ada Finch', '28 February', '2026-02-28', 1240),
]

/** Rows sorted and selected in the browser; the action clears the selection. */
function OrdersToSend() {
  const [keys, setKeys] = useState<readonly string[]>([])
  return (
    <DataTable
      caption="Orders to send"
      columns={ORDER_COLUMNS}
      rows={ORDER_ROWS}
      defaultSort={{ column: 'placed', direction: 'descending' }}
      selectionMode="multiple"
      selectedKeys={keys}
      onSelectionChange={setKeys}
      selectionActions={<Button size="sm" onPress={() => setKeys([])}>Mark as sent</Button>}
      narrowLayout="stack"
      testId="catalog.orders"
    />
  )
}

/** Rows a server sorts: the table says which sort was asked for, waits, and draws the rows in the order they come. */
function OrdersFromServer() {
  const [sort, setSort] = useState<DataTableSort>({ column: 'total', direction: 'descending' })
  const [answer, setAnswer] = useState({ sort, rows: [...ORDER_ROWS].sort((a, b) => Number(b.sortValues?.total) - Number(a.sortValues?.total)) })
  useEffect(() => {
    if (answer.sort === sort) return
    const t = setTimeout(() => {
      const value = (r: DataTableRow) => r.sortValues?.[sort.column] ?? String(r.cells[sort.column])
      const rows = [...ORDER_ROWS].sort((a, b) => (value(a) < value(b) ? -1 : 1) * (sort.direction === 'ascending' ? 1 : -1))
      setAnswer({ sort, rows })
    }, 700)
    return () => clearTimeout(t)
  }, [sort, answer])
  return <DataTable caption="Every order" columns={ORDER_COLUMNS} rows={answer.rows} sortMode="server" sort={sort} onSortChange={setSort} isBusy={answer.sort !== sort} />
}

/** Folders, one of which is loaded when it opens: the first try fails, the second answers. */
function ProjectFiles() {
  const [invoices, setInvoices] = useState<TreeItem>({ id: 'invoices', label: 'Invoices', icon: <Icon name="folder" size="sm" />, hasChildren: true })
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (tries === 0) return
    const t = setTimeout(() => {
      if (tries === 1) setInvoices((i) => ({ ...i, loadError: 'The folder could not be loaded.' }))
      else setInvoices((i) => ({ ...i, children: [{ id: 'march', label: 'March.pdf' }, { id: 'april', label: 'April.pdf' }] }))
    }, 700)
    return () => clearTimeout(t)
  }, [tries])
  const load = () => {
    setInvoices(({ id, label, icon }) => ({ id, label, icon, hasChildren: true }))
    setTries((n) => n + 1)
  }
  return <Tree label="Project files" items={[PROJECT_FOLDER, invoices, { id: 'notes', label: 'Notes.txt' }]} defaultExpandedKeys={['designs']} onLoad={load} testId="catalog.tree-files" />
}

const PROJECT_FOLDER: TreeItem = {
  id: 'designs',
  label: 'Designs',
  icon: <Icon name="folder" size="sm" />,
  children: [
    { id: 'covers', label: 'Covers', icon: <Icon name="folder" size="sm" />, children: [{ id: 'spring', label: 'Spring.pdf' }, { id: 'summer', label: 'Summer.pdf' }] },
    { id: 'poster', label: 'Poster.pdf', description: 'Changed 12 March' },
  ],
}

const WEBHOOK = {
  id: 'evt_1042',
  type: 'order.paid',
  livemode: false,
  order: { id: 1042, customer: { name: 'Mira Okafor', city: 'Leeds' }, items: [{ name: 'Mug', price: 12.5 }, { name: 'Coffee', price: 9 }], note: null },
  message: 'Your order is on its way. '.repeat(300),
}
const LARGE = { station: 'North pier', readings: Array.from({ length: 10_000 }, (_, i) => ({ at: i * 60, wind: (i * 7) % 40 })) }

const SETTINGS_BEFORE = `// What the shop's emails say.
export const settings = {
  sender: 'orders@example.com',
  greeting: 'Hello',
  signature: 'The shop',
  footer: true,
  language: 'en-GB',
  currency: 'GBP',
  retries: 3,
  timeout: 5000,
  batch: 50,
  tracking: false,
  archive: '30 days',
  color: 'slate',
  layout: 'plain',
  replyTo: 'help@example.com',
}

export function subject(order) {
  if (order.items.length != 1) return 'Your order'
  return 'Your ' + order.items[0].name
}
`
const SETTINGS_AFTER = SETTINGS_BEFORE.replace("'Hello'", "'Good morning'")
  .replace("  footer: true,\n", '')
  .replace("!= 1) return 'Your order'", "!== 1) return 'Your order'")
  .replace("[0].name\n", "[0].name\n    + ' is on its way'\n")
const LOG_BEFORE = Array.from({ length: 10_000 }, (_, i) => `step ${i}: ${i % 7} files copied`)
const LOG_AFTER = LOG_BEFORE.map((line, i) => (i % 3 === 0 ? line.replace('copied', 'moved') : line)).join('\n')

export const DEMOS: Record<string, readonly Demo[]> = {
  BrickyardProvider: [
    {
      state: 'the switches at the top of this page',
      wide: true,
      node: (
        <p className="demo-note">
          This catalogue is wrapped in <code>BrickyardProvider</code>: Theme in the bar sets <code>theme</code> and <code>colorScheme</code>, and adding <code>?test</code> to the URL turns on <code>testMode</code>{' '}
          (no animation, fixed clock), which is how its screenshots are taken.
        </p>
      ),
    },
  ],
  Button: [
    { state: 'primary · secondary · danger · quiet', node: <div className="demo-row"><Button variant="primary">Save note</Button><Button>Cancel</Button><Button variant="danger">Delete note</Button><Button variant="quiet">Skip</Button></div>, wide: true },
    { state: 'size sm', node: <div className="demo-row"><Button size="sm" variant="primary">Approve</Button><Button size="sm">Edit</Button></div> },
    { state: 'with icon', node: <Button icon={<Icon name="download" />}>Download logo</Button> },
    { state: 'trailing icon (iconEnd)', node: <div className="demo-row"><Button variant="quiet" iconEnd={<Icon name="chevron-down" size="sm" />}>Sort: newest</Button><Button href="#button" iconEnd={<Icon name="chevron-right" size="sm" />}>All projects</Button></div> },
    { state: 'a switcher trigger: picture, name, detail, chevron (detail hides under 30rem)', node: <Button variant="quiet" icon={<img src={MARK} alt="" />} detail="Project" iconEnd={<Icon name="chevron-down" size="sm" />}>Harbour</Button> },
    { state: 'held to one line (lineClamp): a long name', node: <div style={{ maxInlineSize: '12rem' }}><Button variant="quiet" icon={<Icon name="user" />} lineClamp={1}>Alexandra Papadopoulou-Fitzgerald</Button></div> },
    { state: 'held to one line, with a detail', node: <div style={{ maxInlineSize: '14rem' }}><Button detail="Photographer and printmaker" lineClamp={1} testId="catalog.button-one-line">Alexandra Papadopoulou-Fitzgerald</Button></div> },
    { state: 'pending (press it)', node: <PendingButton /> },
    { state: 'refused with a reason (disabledReason): press Publish, then approve', wide: true, node: <ReasonDemo /> },
    { state: 'two refused in one row: each reason names its action', wide: true, node: <div className="demo-row" data-testid="catalog.button-reasons.row"><Button disabledReason="Export PDF waits for the charts to finish rendering: about a minute." testId="catalog.button-reasons.export">Export PDF</Button><Button variant="primary" disabledReason="Publish waits for Finance to approve: 2 of 3 approvals so far." testId="catalog.button-reasons.publish">Publish report</Button><Button testId="catalog.button-reasons.save">Save draft</Button></div> },
    { state: 'a long reason: wraps under the row, capped at the reading measure', wide: true, node: <div className="demo-row" data-testid="catalog.button-reason-long.row"><Button testId="catalog.button-reason-long.save">Save draft</Button><Button variant="danger" disabledReason={LONG_REASON} testId="catalog.button-reason-long.delete">Delete report</Button></div> },
    { state: 'a link (href) refused with a reason: press Publish, then focus the link; focus stays on it when it opens', wide: true, node: <LinkReasonDemo /> },
    { state: 'disabled (isDisabled), its reason already on screen', node: <div className="demo-stack"><Button isDisabled>Publish</Button><span className="demo-caption">Publishing opens once the review is approved.</span></div> },
    { state: 'as a link (href)', node: <Button href="#button" variant="primary">Open review</Button> },
    { state: 'full width', node: <Button fullWidth variant="primary">Continue</Button> },
  ],
  DateTimeField: [
    { state: 'from now on: type an earlier time, or press the calendar', wide: true, node: <DateTimeField label="Start time" timeZone="Europe/London" description="When the doors open." minValue="now" isRequired testId="catalog.starts" /> },
    { state: 'filled · in summer it reads BST', node: <div className="demo-stack"><DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" /><DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-07-02T12:00:00Z" /></div> },
    { state: 'another time zone', node: <DateTimeField label="Start time" timeZone="America/New_York" defaultValue="2027-01-02T17:00:00Z" /> },
    { state: 'a day, no time', node: <DateTimeField label="Invoice date" timeZone="Europe/London" granularity="day" defaultValue="2027-01-02" /> },
    { state: 'invalid', node: <DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" isInvalid errorMessage="Choose a weekday." /> },
    { state: 'read-only · disabled', node: <div className="demo-stack"><DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" isReadOnly /><DateTimeField label="Start time" timeZone="Europe/London" defaultValue="2027-01-02T12:00:00Z" isDisabled /></div> },
  ],
  IconButton: [
    { state: 'secondary · quiet', node: <div className="demo-row"><IconButton label="Close" icon={<Icon name="close" />} /><IconButton label="Zoom in" icon={<Icon name="plus" />} variant="quiet" /><IconButton label="Zoom out" icon={<Icon name="minus" />} variant="quiet" /></div> },
    { state: 'pending · disabled', node: <div className="demo-row"><IconButton label="Refresh" icon={<Icon name="refresh" />} isPending /><IconButton label="Play" icon={<Icon name="play" />} isDisabled /></div> },
  ],
  CopyButton: [
    { state: 'press it: the icon alone, beside the value it copies', node: <div className="demo-text">Trace id <Code>7f2a9c1e4b5d</Code> <CopyButton value="7f2a9c1e4b5d" label="Copy trace id" testId="catalog.copy-icon" /></div> },
    { state: 'press it: with its label', node: <div className="demo-row"><Code>npm run build</Code><CopyButton value="npm run build" label="Copy command" showLabel variant="secondary" testId="catalog.copy-label" /></div> },
    { state: 'its own words, in a narrow place: they go under the button', node: <div style={{ inlineSize: '10rem' }}><CopyButton value="https://example.com/share/8841" label="Copy link" showLabel copiedText="Link copied" failedText="Not copied. Select the link above and copy it." testId="catalog.copy-narrow" /></div> },
  ],
  Link: [
    { state: 'inline', node: <p className="demo-text">Open <Link href="#link">the spring catalogue</Link> to see what is new.</p> },
    { state: 'standalone', node: <Link href="#link" variant="standalone">See every job</Link> },
    { state: 'back', node: <Link href="#link" variant="back">Projects</Link> },
    { state: 'download', node: <Link href="#link" download="logo.svg" variant="standalone">Download the logo (SVG, 4 KB)</Link> },
  ],
  Notice: [
    { state: 'banner · warning', wide: true, node: <Notice variant="banner" tone="warning" title="Sync paused since 14:02.">Notes are kept on this device and sent when sync resumes.</Notice> },
    { state: 'banner · danger, with an action', wide: true, node: <Notice variant="banner" tone="danger" title="The server is unreachable." actions={<Button size="sm">Try again</Button>}>Nothing new will load until it is back.</Notice> },
    { state: 'banner · info', wide: true, node: <Notice variant="banner" tone="info" showIcon title="A new version is ready.">It loads the next time you open the app.</Notice> },
    { state: 'box · neutral', node: <Notice title="Times are UTC.">Every time on this page is in UTC.</Notice> },
    { state: 'box · danger', node: <Notice tone="danger" showIcon title="Could not save the note.">The note is longer than 2,000 characters.</Notice> },
    { state: 'box · success', node: <Notice tone="success" showIcon title="Approved">The review is closed.</Notice> },
    { state: 'inline', node: <Notice variant="inline">Showing the last 30 days.</Notice> },
    {
      state: 'box · paragraphs and a list in the body',
      node: (
        <Notice tone="info" title="Exports run overnight.">
          <p>An export started after 18:00 runs at 02:00 and is ready by morning.</p>
          <p>While it waits you can still:</p>
          <ul>
            <li>change the export's name;</li>
            <li>cancel it from this page.</li>
          </ul>
        </Notice>
      ),
    },
  ],
  SaveBar: [
    { state: 'change the name, then save or discard it', wide: true, node: <SaveBarDemo /> },
    { state: 'more than two changes', wide: true, node: <SaveBar unsaved={['Shop name', 'Opening hours', 'Phone', 'Address', 'Logo']} onSave={() => undefined} onDiscard={() => undefined} /> },
    { state: 'saving', node: <SaveBar unsaved={['Shop name']} isPending onSave={() => undefined} onDiscard={() => undefined} /> },
    { state: 'failed', node: <SaveBar unsaved={['Shop name']} error="Not saved: the server did not answer." onSave={() => undefined} onDiscard={() => undefined} /> },
    { state: 'nothing to save', node: <SaveBar unsaved={[]} onSave={() => undefined} onDiscard={() => undefined} /> },
  ],
  ScheduleField: [
    { state: 'every week · change it, and the sentence and the runs follow', wide: true, node: <ScheduleField label="Send the report" timeZone="Europe/London" description="By email, to everyone on the list." defaultValue={{ repeats: 'week', days: ['mon', 'thu'], time: '09:00' }} testId="catalog.schedule" /> },
    { state: 'a time the clocks skip and repeat', node: <ScheduleField label="Back up" timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '01:30' }} /> },
    { state: 'every month, in another time zone', node: <ScheduleField label="Send the invoices" timeZone="America/New_York" defaultValue={{ repeats: 'month', day: 'last', time: '17:00' }} /> },
    { state: 'empty', node: <ScheduleField label="Send the report" timeZone="Europe/London" /> },
    { state: 'refused as a whole', node: <ScheduleField label="Send the report" timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} errorMessage="Your plan sends one report a week. Choose Every week." /> },
    { state: 'read-only', node: <ScheduleField label="Send the report" timeZone="Europe/London" defaultValue={{ repeats: 'week', days: ['mon'], time: '09:00' }} isReadOnly /> },
    { state: 'disabled', node: <ScheduleField label="Send the report" timeZone="Europe/London" defaultValue={{ repeats: 'day', time: '09:00' }} isDisabled /> },
  ],
  StatusLine: [
    { state: 'press Save: what changed, said politely', node: <StatusLineDemo /> },
    { state: 'a message', node: <StatusLine message="Copied the test ID." /> },
  ],
  CommandPalette: [
    { state: 'press K, or the button', wide: true, node: <PaletteDemo /> },
  ],
  Dialog: [
    { state: 'alertdialog (press it)', node: <DialogDemo /> },
    { state: 'what it looks like', wide: true, node: <div className="demo-mock"><div className="demo-mock-dialog"><h3>Delete this note?</h3><p>The note and its box are removed for everyone. This cannot be undone.</p><div className="demo-row demo-end"><Button>Keep it</Button><Button variant="danger">Delete note</Button></div></div></div> },
  ],
  Drawer: [
    {
      state: 'detail beside a list (press it)',
      node: (
        <DrawerTrigger>
          <Button>Open note 4</Button>
          <Drawer title="Note 4 · sign cut off" actions={<Button variant="primary">Resolve</Button>}>
            <KeyValue items={[{ id: 'at', label: 'At', value: '00:41' }, { id: 'by', label: 'By', value: 'Sam' }, { id: 'status', label: 'Status', value: 'open' }]} />
            <p className="demo-text">The sign on the left is cut off by the frame edge.</p>
          </Drawer>
        </DrawerTrigger>
      ),
    },
    {
      state: 'loading content',
      node: (
        <DrawerTrigger>
          <Button>Open a slow note</Button>
          <Drawer title="Note 9" isBusy>
            <Skeleton variant="text" lines={4} label="Loading the note…" />
          </Drawer>
        </DrawerTrigger>
      ),
    },
  ],
  TypedConfirm: [
    { state: 'in a dialog (press it)', node: <TypedConfirmDemo inDialog /> },
    { state: 'initialFocus="cancel": opens on Cancel', node: <TypedConfirmDemo inDialog initialFocus="cancel" /> },
    { state: 'the body in a page (initialFocus="none"): type PURGE to enable', wide: true, node: <TypedConfirmDemo inDialog={false} initialFocus="none" /> },
  ],
  Menu: [
    { state: 'a description, an item that says why it cannot act yet, and one that asks first', node: <MenuDemo /> },
    {
      state: 'in sections, from an icon button; one item is a link',
      node: (
        <Menu
          trigger={<IconButton label="Note actions" icon={<Icon name="more" />} />}
          sections={[
            { id: 'note', title: 'This note', items: [{ id: 'rename', label: 'Rename' }, { id: 'history', label: 'Open its history', href: '#menu' }] },
            { id: 'remove', title: 'Remove', items: [{ id: 'archive', label: 'Archive note' }, { id: 'delete', label: 'Delete note', tone: 'danger' }] },
          ]}
          placement="bottom start"
          testId="catalog.menu-sections"
        />
      ),
    },
    { state: 'a long list scrolls inside the menu', node: <Menu trigger={<Button>Move note 4</Button>} items={MANY_ACTIONS} placement="bottom start" testId="catalog.menu-long" /> },
  ],
  Toast: [
    { state: 'success with a link, neutral, and a failure with an action', node: <ToastDemo /> },
    { state: 'over a dialog', node: <ToastOverDialog /> },
  ],
  Tooltip: [
    { state: 'reach it with Tab, or rest the mouse on it', node: <Tooltip trigger={<IconButton label="Export" icon={<Icon name="download" />} />} text="Runs every night at 02:00 too." testId="catalog.tooltip-icon" /> },
    { state: 'a longer note, on a button in words', node: <Tooltip trigger={<Button>Send to readers</Button>} text="Goes to the 214 people who follow this report, in their own language and time zone." testId="catalog.tooltip-long" /> },
    { state: 'on a link, under it', node: <p className="demo-text">See <Tooltip trigger={<Link href="#tooltip">the March report</Link>} text="Last changed on 2 April." placement="bottom" testId="catalog.tooltip-link" /> for the numbers.</p> },
    { state: 'in a dialog', node: <TooltipInDialog /> },
  ],
  Popover: [
    {
      state: 'account menu (press it)',
      node: (
        <Popover trigger={<Button icon={<Icon name="user" />}>Account</Button>} title="Signed in as Sam">
          <RadioGroup label="Theme" variant="segmented" options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} defaultValue="system" />
          <Button variant="quiet">Sign out</Button>
        </Popover>
      ),
    },
    {
      state: 'in sections, ruled off (press it)',
      node: (
        <Popover trigger={<Button icon={<Icon name="user" />}>Account</Button>} title="Account" testId="catalog.account">
          <PopoverSection testId="catalog.account.who">
            <p className="demo-text">Signed in as Sam</p>
          </PopoverSection>
          <PopoverSection>
            <RadioGroup label="Theme" variant="segmented" options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} defaultValue="system" />
          </PopoverSection>
          <PopoverSection>
            <Button variant="quiet">Sign out</Button>
          </PopoverSection>
        </Popover>
      ),
    },
  ],
  Keymap: [
    { state: 'press N; open the menu or the drawer, then N waits and Esc closes', wide: true, node: <KeymapDemo /> },
    { state: 'EscapeLayer: a panel of the app’s own', node: <EscapeLayerDemo /> },
  ],
  Disclosure: [
    {
      state: 'sections in a card (a DisclosureGroup in a padding="none" body): a summary beside each name, one disabled with its reason, one open',
      wide: true,
      node: (
        <Card title="Export preset" sub="every export from this project" padding="none" testId="catalog.disclosure-card">
          <DisclosureGroup defaultExpandedKeys={['advanced']}>
            <Disclosure id="video" title="Video" summary="MP4 · H.264 · 1920 × 1080" testId="catalog.disclosure-video">
              <KeyValue items={[{ id: 'format', label: 'Format', value: 'MP4, H.264' }, { id: 'size', label: 'Frame size', value: '1920 × 1080' }, { id: 'rate', label: 'Frame rate', value: '25 fps' }]} />
            </Disclosure>
            <Disclosure id="audio" title="Audio" summary="AAC · normalised to −16 LUFS" reason="this preset exports video without sound" testId="catalog.disclosure-audio">
              <p>Sample rate 48 kHz, stereo.</p>
            </Disclosure>
            <Disclosure id="advanced" title="Advanced: keyframes, colour range and two-pass encoding" testId="catalog.disclosure-advanced">
              <p>A keyframe every 2 seconds, limited colour range, two passes. Most exports never need these.</p>
              <Cluster gap="2">
                <Button>Reset to defaults</Button>
              </Cluster>
            </Disclosure>
          </DisclosureGroup>
        </Card>
      ),
    },
    {
      state: 'rows that open: a DisclosureGroup of row Disclosures (several open), lining up with a RowList',
      wide: true,
      node: (
        <Stack gap="4">
          <Card title="Destinations" sub="3 places this video goes" padding="none">
            <DisclosureGroup defaultExpandedKeys={['site']} testId="catalog.disclosure-rows">
              <Disclosure id="site" variant="row" title="Main website" summary={<><Tag tone="success">On</Tag> Sent 14 Dec 2026</>} testId="catalog.disclosure-row-site">
                <KeyValue items={[{ id: 'page', label: 'Page', value: 'Videos, newest first' }, { id: 'delay', label: 'Goes live', value: 'within 10 minutes' }]} />
              </Disclosure>
              <Disclosure id="feed" variant="row" title="Partner feed for the regional news desks and their syndication partners" summary={<><Tag>Off</Tag> Not sent since 2 Nov 2026</>} testId="catalog.disclosure-row-feed">
                <p>An RSS feed the partners read every hour.</p>
              </Disclosure>
              <Disclosure id="archive" variant="row" title="Archive" summary="Kept for 7 years" reason="only an owner can change where exports are kept" testId="catalog.disclosure-row-archive">
                <p>Cold storage, restored on request.</p>
              </Disclosure>
            </DisclosureGroup>
          </Card>
          <Card title="Recent exports" sub="RowList, for comparison" padding="none">
            <RowList>
              <Row id="a" title="Spring launch film" meta="Sent 14 Dec 2026" />
              <Row id="b" title="Behind the scenes" meta="Sent 9 Dec 2026" />
            </RowList>
          </Card>
        </Stack>
      ),
    },
    {
      state: 'one open (allowsMultipleExpanded={false}): opening one closes the other, the pressed trigger keeps its place',
      wide: true,
      node: (
        <Card title="Export settings" padding="none">
          <DisclosureGroup allowsMultipleExpanded={false} defaultExpandedKeys={['video']} testId="catalog.disclosure-one-open">
            <Disclosure id="video" title="Video" summary="MP4 · H.264" testId="catalog.disclosure-one-video">
              <p>Format MP4, H.264, 1920 × 1080 at 25 fps. Two-pass encoding keeps the file small without losing detail in fast scenes.</p>
              <p>Change the frame size only when the destination asks for it.</p>
            </Disclosure>
            <Disclosure id="audio" title="Audio" summary="AAC" testId="catalog.disclosure-one-audio">
              <p>AAC at 192 kbit/s, normalised to −16 LUFS.</p>
            </Disclosure>
          </DisclosureGroup>
        </Card>
      ),
    },
    {
      state: 'inline: an answer under the line it answers, and one that cannot open yet',
      node: (
        <Stack gap="3">
          <div>
            <p className="demo-text">Suggested tags: Interview, Workshop, Behind the scenes.</p>
            <Disclosure variant="inline" title="Why these?" testId="catalog.disclosure-inline">
              <p>They match words in the title and in the first minute of the transcript. Nothing is added until you pick it.</p>
            </Disclosure>
          </div>
          <div>
            <p className="demo-text">Suggested chapters: none yet.</p>
            <Disclosure variant="inline" title="Why none?" reason="the transcript is not ready yet" testId="catalog.disclosure-inline-disabled">
              <p>Chapters come from pauses and topic changes in the transcript.</p>
            </Disclosure>
          </div>
        </Stack>
      ),
    },
    {
      state: 'foldBelow="medium", outside a card: closed under 600 px of its own width, open from it; the summary under the name when narrow',
      wide: true,
      node: (
        <Disclosure title="Captions" summary="English · burned in · 42 characters a line" foldBelow="medium" testId="catalog.disclosure-fold">
          <p>Captions follow the transcript and are burned into the picture, so every player shows them.</p>
        </Disclosure>
      ),
    },
  ],
  Card: [
    { state: 'heading, sub-line, actions', node: <Card title="Orders" sub="12 · newest first" actions={<Button size="sm" variant="quiet">Refresh</Button>}><p className="demo-text">One kind of content per card.</p></Card> },
    { state: 'whole card is a link', node: <Card title="Atlas" sub="project" href="#card"><p className="demo-text">Planning and review for the spring release.</p></Card> },
    {
      state: 'status: a Tag right after the heading, sub and actions at the end',
      wide: true,
      node: <Card title="Northfield Joinery Ltd" status={<Tag tone="warning">overdue</Tag>} sub="3 invoices" actions={<Button size="sm" variant="quiet">Export</Button>} testId="catalog.card-heading-status"><p className="demo-text">Three open invoices, the oldest due on 30 December.</p></Card>,
    },
    {
      state: 'status after a long title: the title wraps and the status follows it',
      node: <Card title="Shopfront refit for the corner unit on Canal Wharf, phase two" status={<Tag>draft</Tag>} sub="updated 2 days ago" testId="catalog.card-heading-status-long"><p className="demo-text">Waiting on the glazing quote before the survey.</p></Card>,
    },
    {
      state: 'status on a whole-card link: it describes the link',
      node: <Card title="Harbour Lane" status={<Tag tone="success">linked</Tag>} sub="project" href="#card" testId="catalog.card-heading-status-link"><p className="demo-text">Shopfront refit for a corner unit; the glazing quote is due on Friday.</p></Card>,
    },
    { state: 'flush body with a list', node: <Card title="Notes" sub="3 open" padding="none"><RowList><Row id="a" title="Sign cut off" meta="00:41" /><Row id="b" title="Logo too small" meta="01:10" /></RowList></Card> },
    { state: 'loading', node: <Card title="Stats" isBusy><Skeleton variant="text" lines={3} label="Loading stats…" /></Card> },
    { state: 'region: named by its heading, paragraphs a gap apart', node: <Card title="Members" region><p>Four people can edit this project.</p><p>Owners can invite more from the project settings.</p></Card> },
    {
      state: 'footer: wraps start-aligned under 30rem of card, one end-aligned row from 30rem',
      wide: true,
      node: (
        <Card title="Team members" sub="4 of 10 seats" testId="catalog.card-footer" footer={<><Button variant="quiet">Cancel invite</Button><Button>Resend invite</Button><Button variant="primary">Invite someone</Button></>}>
          <KeyValue items={[{ id: 'plan', label: 'Plan', value: 'Team, billed yearly' }, { id: 'seats', label: 'Seats', value: '4 of 10 used' }, { id: 'renews', label: 'Renews', value: '14 March 2027' }]} />
        </Card>
      ),
    },
    {
      state: 'footer in a narrow card: the card’s width decides, not the window’s',
      node: (
        <Card title="Harbour Lane" sub="12 open" testId="catalog.card-footer-narrow" footer={<><Button variant="quiet">Details</Button><Button>Duplicate</Button><Button variant="primary">Open project</Button></>}>
          <p className="demo-text">Shopfront, waiting on the glazing quote.</p>
        </Card>
      ),
    },
    {
      state: 'footer with full-width buttons: the whole row when narrow, natural width when wide',
      wide: true,
      node: (
        <Card title="Team members" sub="4 of 10 seats" testId="catalog.card-footer-full" footer={<><Button fullWidth>Resend invite</Button><Button variant="primary" fullWidth>Invite someone</Button></>}>
          <p className="demo-text">Full width is the app’s choice; the card makes it width-aware.</p>
        </Card>
      ),
    },
    {
      state: 'flush body: the list runs to the edges, the footer keeps its padding',
      wide: true,
      node: (
        <Card title="Notes" sub="3 open" padding="none" footer={<><Button variant="quiet">See all 24</Button><Button variant="primary">Add a note</Button></>}>
          <RowList><Row id="a" title="Sign cut off" meta="00:41" /><Row id="b" title="Logo too small" meta="01:10" /></RowList>
        </Card>
      ),
    },
    { state: 'footer: a plain StatusLine first, then the actions', wide: true, node: <CardStatusFooterDemo /> },
    {
      state: 'sections: ruled parts after the body, titled or not, padded under padding="none"',
      wide: true,
      node: (
        <Card title="Invoice INV-0042" sub="due 30 December" padding="none" footer={<><Button variant="quiet">Download PDF</Button><Button variant="primary">Mark as paid</Button></>}>
          <RowList><Row id="l1" title="Second fix, kitchen" meta="£820.00" /><Row id="l2" title="Materials" meta="£250.00" /></RowList>
          <CardSection id="address" title="Billing address"><KeyValue items={[{ id: 'name', label: 'Billed to', value: 'Northfield Joinery Ltd' }, { id: 'line', label: 'Address', value: '12 Canal Wharf, Unit 4B, Leeds' }]} /></CardSection>
          <CardSection id="note"><p className="demo-text">Paid by bank transfer within 14 days.</p></CardSection>
        </Card>
      ),
    },
    {
      state: 'loading: the root is busy over body, sections and footer; the app’s buttons keep their state',
      node: (
        <Card title="Invoice INV-0042" isBusy footer={<><Button variant="quiet">Download PDF</Button><Button variant="primary" isDisabled>Mark as paid</Button></>}>
          <Skeleton variant="text" lines={2} label="Loading the invoice" />
          <CardSection id="address" title="Billing address"><Skeleton variant="text" lines={2} /></CardSection>
        </Card>
      ),
    },
    {
      state: 'its heading names the list inside (region + headingId)',
      node: (
        <Card title="Saved searches" sub="2" region headingId="catalog-card-saved-heading" padding="none">
          <RowList labelledBy="catalog-card-saved-heading">
            <Row id="s1" title="Spring launch" meta="12 results" />
            <Row id="s2" title="Overdue invoices" meta="3 results" />
          </RowList>
        </Card>
      ),
    },
    {
      state: 'its heading names the table inside (headingId, no region)',
      wide: true,
      node: (
        <Card title="Health checks" headingId="catalog-card-health-heading" padding="none">
          <Table
            labelledBy="catalog-card-health-heading"
            rowKey={(j: Job) => j.id}
            rows={JOBS}
            columns={[
              { key: 'name', header: 'Check', isRowHeader: true, cell: (j: Job) => j.name },
              { key: 'took', header: 'Took (s)', numeric: true, cell: (j: Job) => (j.status === 'running' ? '—' : j.took.toFixed(1)) },
            ]}
          />
        </Card>
      ),
    },
  ],
  DataTable: [
    { state: 'sorted in the browser: press a header, select rows; stacked when narrow', wide: true, node: <OrdersToSend /> },
    { state: 'sorted by a server: the rows stay until the new order comes', wide: true, node: <OrdersFromServer /> },
    { state: 'one row at a time, compact', wide: true, node: <DataTable caption="Choose an order" density="compact" columns={ORDER_COLUMNS} rows={ORDER_ROWS} selectionMode="single" /> },
  ],
  PageHeader: [
    { state: 'page, with back link and actions', wide: true, node: <PageHeader title="Order 1041" sub="2 items · placed today" back={{ href: '#pageheader', label: 'Projects' }} actions={<><Button>Share</Button><Button variant="primary">Approve</Button></>} /> },
    { state: 'page, a sub-line and one action (on a phone the action goes under the title)', wide: true, node: <PageHeader title="Proofs" sub="Spring catalogue · 12 pages · in preview" actions={<Button variant="primary">Edit</Button>} /> },
    { state: 'size display: a landing page headline', wide: true, node: <PageHeader size="display" title="Field notes from the northern coast" actions={<Button href="#pageheader" variant="primary">Read the guides</Button>} /> },
    { state: 'entity, with kind and tags', wide: true, node: <PageHeader variant="entity" kind="Project" title="Atlas spring release" tags={<><Tag tone="success">on track</Tag><Tag>design</Tag><Tag tone="special">private</Tag></>} /> },
    { state: 'narrowTitle label: a long title, a sub-line and actions (under 37.5rem the title takes the label role and wraps in full)', wide: true, node: <PageHeader narrowTitle="label" title="Quarterly review of supplier contracts for the northern distribution centres" sub="12 contracts · due Friday" back={{ href: '#pageheader', label: 'Reviews' }} actions={<><Button>Share</Button><Button variant="primary">Export</Button></>} /> },
    { state: 'narrowTitle label: entity, a long name under its kind', wide: true, node: <PageHeader narrowTitle="label" variant="entity" kind="Project" title="Replacement of the harbour wall lighting along the eastern promenade" tags={<><Tag tone="success">on track</Tag><Tag>lighting</Tag></>} /> },
    { state: 'narrowTitle label: size display keeps its hero role', wide: true, node: <PageHeader narrowTitle="label" size="display" title="Field notes from the northern coast" /> },
    { state: 'page, the same long title without narrowTitle (the page-title role at every width)', wide: true, node: <PageHeader title="Quarterly review of supplier contracts for the northern distribution centres" sub="12 contracts · due Friday" actions={<Button variant="primary">Export</Button>} /> },
  ],
  InlineEdit: [
    { state: 'press Edit, then Enter to save or Escape to cancel', wide: true, node: <InlineEditDemo /> },
    { state: 'multiline', wide: true, node: <InlineEdit label="Note" multiline defaultValue={'Ring the bell at the side door.\nParking is behind the shop.'} onSave={() => undefined} testId="catalog.note" /> },
    { state: 'empty', node: <InlineEdit label="Short name" onSave={() => undefined} /> },
    { state: 'disabled', node: <InlineEdit label="Project name" defaultValue="Harbour refit" isDisabled onSave={() => undefined} /> },
  ],
  KeyValue: [
    { state: 'grid', node: <KeyValue items={[{ id: 'duration', label: 'Duration', value: '3 min 41 s' }, { id: 'size', label: 'File size', value: '84.2 MB' }, { id: 'res', label: 'Resolution', value: '1920 × 1080' }, { id: 'views', label: 'Views (48 h)', value: null }]} testId="media.facts" /> },
    {
      state: 'grid · columns={4}: four columns in a wide list, two from 22rem, one below',
      wide: true,
      node: (
        <KeyValue
          columns={4}
          items={[
            { id: 'model', label: 'Model', value: 'RX-8 Pro' },
            { id: 'serial', label: 'Serial', value: 'A7-30-1142' },
            { id: 'firmware', label: 'Firmware', value: '4.12.0' },
            { id: 'storage', label: 'Storage', value: '412 of 512 GB' },
            { id: 'seen', label: 'Last seen', value: '12:04:51 UTC' },
            { id: 'uptime', label: 'Uptime', value: '18 d 4 h' },
            { id: 'owner', label: 'Owner', value: 'Sam Okafor' },
            { id: 'location', label: 'Location', value: null },
          ]}
          testId="device.facts"
        />
      ),
    },
    { state: 'grid · columns={4} with three facts: never more columns than items', wide: true, node: <KeyValue columns={4} items={[{ id: 'started', label: 'Started', value: '09:12 UTC' }, { id: 'length', label: 'Length', value: '2 h 41 min' }, { id: 'frames', label: 'Frames', value: '184,220' }]} testId="session.facts" /> },
    { state: 'rows', node: <KeyValue layout="rows" items={[{ id: 'owner', label: 'Owner', value: 'Sam' }, { id: 'due', label: 'Due', value: '2026-12-04' }, { id: 'budget', label: 'Budget', value: null }]} missingText="Not set" /> },
    { state: 'missing values, one in its own words', node: <KeyValue layout="rows" items={[{ id: 'joined', label: 'Joined', value: '2026-03-02' }, { id: 'signin', label: 'Last sign-in', value: null, missingText: 'Never signed in' }, { id: 'team', label: 'Team', value: null }]} missingText="Not set" /> },
    { state: 'figure · 2 figures', node: <KeyValue size="figure" items={[{ id: 'visitors', label: 'Visitors today', value: '1,284' }, { id: 'signups', label: 'Sign-ups', value: '37' }]} testId="dashboard.today" /> },
    { state: 'figure · 3 figures, one not known', wide: true, node: <KeyValue size="figure" items={[{ id: 'revenue', label: 'Revenue this month', value: '£18,420' }, { id: 'orders', label: 'Orders', value: '612' }, { id: 'refunds', label: 'Refunds', value: null }]} missingText="Not counted yet" testId="dashboard.month" /> },
    {
      state: 'figure · in a flush Widget, above rows and facts (one inset for all)',
      wide: true,
      node: (
        <Widget title="This week" flush>
          <KeyValue size="figure" items={[{ id: 'queued', label: 'Queued', value: '4' }, { id: 'running', label: 'Running', value: '1' }, { id: 'review', label: 'In review', value: '2' }, { id: 'done', label: 'Done', value: '18' }]} testId="dashboard.week" />
          <RowList label="Running now">
            <Row id="export" href="#keyvalue" title="Export the spring catalogue" meta="Started 10:42" end={<Tag tone="info">running</Tag>} />
            <Row id="resize" href="#keyvalue" title="Resize product photos" meta="Queued" />
          </RowList>
          <KeyValue items={[{ id: 'updated', label: 'Updated', value: '10:45' }, { id: 'owner', label: 'Owner', value: 'Sam' }]} />
        </Widget>
      ),
    },
    { state: 'figure · 4 figures in one row when wide', wide: true, node: <KeyValue size="figure" items={[{ id: 'queued', label: 'Queued', value: '4' }, { id: 'running', label: 'Running', value: '1' }, { id: 'review', label: 'In review', value: '2' }, { id: 'done', label: 'Done', value: '18' }]} testId="dashboard.jobs" /> },
  ],
  RowList: [
    {
      state: 'named · link · note · selected',
      wide: true,
      node: (
        <div className="demo-surface">
          <RowList label="Notes">
            <Row id="n1" title="Sign cut off" meta={<><Tag tone="warning">open</Tag><span>00:41</span></>} actions={<Button size="sm" variant="quiet">Resolve</Button>} />
            <Row id="n2" href="#rowlist" title="Logo too small" meta={<><Tag tone="success">resolved</Tag><span>01:10</span></>} />
            <Row id="n3" href="#rowlist" title="Caption overlaps" meta={<span>02:03</span>} isSelected />
            <Row id="n4" time="14:02 UTC">Export finished for report 3.</Row>
          </RowList>
        </div>
      ),
    },
    {
      state: 'link rows · text held to 2 lines (lineClamp)',
      wide: true,
      node: (
        <div className="demo-surface">
          <RowList label="Failed exports">
            <Row id="f1" href="#rowlist" title="Export stopped" meta={<><span>14:02 UTC</span><Tag tone="danger">failed</Tag></>} lineClamp={2}>
              The storage service refused the upload after three retries because the bucket had reached its quota, so the export of the spring catalogue was stopped and nothing was written. Free some space or raise the quota, then run the export again.
            </Row>
            <Row id="f2" href="#rowlist" title="Export stopped" meta={<><span>13:47 UTC</span><Tag tone="danger">failed</Tag></>} lineClamp={2}>
              The connection timed out.
            </Row>
          </RowList>
        </div>
      ),
    },
    {
      state: 'start: an Avatar before the title, a failed row among them',
      wide: true,
      node: (
        <div className="demo-surface">
          <RowList label="Suppliers">
            <Row id="s1" href="#rowlist" start={<Avatar initials="HL" />} title="Harbour Lane" meta="3 open orders" />
            <Row id="s2" href="#rowlist" start={<Avatar initials="NJ" />} title="Northfield Joinery and Fitting Ltd, Leeds workshop" meta="sync stopped" tone="danger" end={<Tag tone="danger">failed</Tag>} />
            <Row id="s3" start={<Avatar initials="OK" />} title="Old Kiln Pottery" meta="no orders this month" />
          </RowList>
        </div>
      ),
    },
    { state: 'empty', node: <div className="demo-surface"><RowList emptyText="No notes on this preview yet." /></div> },
    { state: 'loading', node: <div className="demo-surface"><RowList isBusy><li style={{ padding: 14 }}><Skeleton variant="text" lines={2} label="Loading notes…" /></li></RowList></div> },
    { state: 'loading, no rows yet: words', node: <div className="demo-surface"><RowList isBusy loadingText="Loading notes…" /></div> },
    {
      state: 'link rows: one link each, named by everything it shows, title first',
      node: (
        <div className="demo-surface">
          <RowList label="Errors">
            <Row id="e1" href="#rowlist" title="ExportTimeout" meta="trace 4bf92f35" time="14:02 UTC">The export worker stopped answering.</Row>
            <Row id="e2" href="#rowlist" title="DatabaseDown" meta="trace 77c01d2e" time="13:48 UTC" end={<Tag tone="danger">open</Tag>} />
          </RowList>
        </div>
      ),
    },
  ],
  Table: [
    {
      state: 'caption, row headers, numbers',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table
            caption="Jobs this week"
            rowKey={(j) => j.id}
            rows={JOBS}
            columns={[
              { key: 'name', header: 'Job', isRowHeader: true, cell: (j) => j.name },
              { key: 'status', header: 'Status', cell: (j) => <Tag tone={j.status === 'done' ? 'success' : j.status === 'failed' ? 'danger' : 'info'}>{j.status}</Tag> },
              { key: 'took', header: 'Took (s)', numeric: true, cell: (j) => (j.status === 'running' ? '—' : j.took.toFixed(1)) },
            ]}
          />
        </div>
      ),
    },
    { state: 'empty', node: <div className="demo-surface"><Table caption="Jobs" captionVisibility="hidden" rowKey={(j: Job) => j.id} rows={[]} emptyText="No jobs have run yet." columns={[{ key: 'name', header: 'Job', cell: (j: Job) => j.name }, { key: 'took', header: 'Took (s)', numeric: true, cell: (j: Job) => j.took }]} /></div> },
    { state: 'loading, no rows yet: words', node: <div className="demo-surface"><Table caption="Jobs queued" captionVisibility="hidden" rowKey={(j: Job) => j.id} rows={[]} isBusy loadingText="Loading jobs…" columns={[{ key: 'name', header: 'Job', cell: (j: Job) => j.name }, { key: 'took', header: 'Took (s)', numeric: true, cell: (j: Job) => j.took }]} /></div> },
    {
      state: 'stacked under medium (the default stackBelow): one card per row under 600 px of its own width, a table from 600',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports this week" narrowLayout="stack" rowKey={(e) => e.id} rows={EXPORTS} columns={EXPORT_COLUMNS} testId="catalog.table-stack" />
        </div>
      ),
    },
    {
      state: 'stacked under expanded: one card per row under 840 px, for a table of more or wider columns',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports, stacked under expanded" narrowLayout="stack" stackBelow="expanded" rowKey={(e) => e.id} rows={EXPORTS_LONG} columns={EXPORT_COLUMNS_LONG} testId="catalog.table-stack-expanded" />
        </div>
      ),
    },
    {
      state: 'stacked, long values: the title wraps across the card, a path breaks in its column, a long label wraps beside its value',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports with long values" narrowLayout="stack" rowKey={(e) => e.id} rows={EXPORTS_LONG} columns={EXPORT_COLUMNS_LONG} testId="catalog.table-stack-long" />
        </div>
      ),
    },
    {
      state: 'stacked, compact density',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports, compact" narrowLayout="stack" density="compact" rowKey={(e) => e.id} rows={EXPORTS} columns={EXPORT_COLUMNS} testId="catalog.table-stack-compact" />
        </div>
      ),
    },
    {
      state: 'stacked in a Card, named by its heading: the Card’s padding leaves the region narrower than the Card',
      wide: true,
      node: (
        <Card title="Exports" headingId="catalog-exports-card-heading">
          <Table labelledBy="catalog-exports-card-heading" narrowLayout="stack" rowKey={(e) => e.id} rows={EXPORTS} columns={EXPORT_COLUMNS} testId="catalog.table-stack-card" />
        </Card>
      ),
    },
    {
      state: 'stacked with no row-header column: every line labelled, no title',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports, no row header" narrowLayout="stack" rowKey={(e) => e.id} rows={EXPORTS} columns={EXPORT_COLUMNS_NO_ROW_HEADER} testId="catalog.table-stack-no-row-header" />
        </div>
      ),
    },
    {
      state: 'stacked, the row header set on the second column: first while stacked, in the app’s order as a table',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports, status first" narrowLayout="stack" rowKey={(e) => e.id} rows={EXPORTS} columns={EXPORT_COLUMNS_STATUS_FIRST} testId="catalog.table-stack-status-first" />
        </div>
      ),
    },
    {
      state: 'stacked with an isAction column: a row’s controls on a full-width line, no label, wrapping 8 px apart',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports to act on" narrowLayout="stack" rowKey={(e) => e.id} rows={EXPORTS} columns={EXPORT_COLUMNS_ACTIONS} testId="catalog.table-stack-actions" />
        </div>
      ),
    },
    {
      state: 'scroll (the default) with an isAction column: the hidden record names stay inside the scroll region',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports to act on, scrolling" rowKey={(e) => e.id} rows={EXPORTS} columns={[...EXPORT_COLUMNS_ACTIONS.slice(0, 3), EXPORT_COLUMNS[3]!, EXPORT_COLUMNS[4]!, EXPORT_COLUMNS_ACTIONS[3]!]} testId="catalog.table-scroll-actions" />
        </div>
      ),
    },
    {
      state: 'stacked, empty: the one row says why across the card',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports, none yet" narrowLayout="stack" rowKey={(e: ExportRow) => e.id} rows={[]} emptyText="No exports yet." columns={EXPORT_COLUMNS} testId="catalog.table-stack-empty" />
        </div>
      ),
    },
    {
      state: 'stacked, loading with no rows yet: the words across the card',
      wide: true,
      node: (
        <div className="demo-surface">
          <Table caption="Exports, loading" narrowLayout="stack" rowKey={(e: ExportRow) => e.id} rows={[]} isBusy loadingText="Loading exports…" columns={EXPORT_COLUMNS} testId="catalog.table-stack-loading" />
        </div>
      ),
    },
  ],
  Tag: [
    { state: 'chip tones', wide: true, node: <div className="demo-row"><Tag>draft</Tag><Tag tone="info">express</Tag><Tag tone="success">published</Tag><Tag tone="warning">in review</Tag><Tag tone="danger">failed</Tag><Tag tone="special">private</Tag><Tag pattern="hatched">share 25%</Tag></div> },
    { state: 'pill: app status', wide: true, node: <div className="demo-row"><Tag shape="pill" pulse>2 workers online</Tag><Tag shape="pill" tone="warning">Rendering</Tag><Tag shape="pill" tone="danger">Upload failed</Tag><Tag shape="pill" dot="hollow">Idle</Tag></div> },
    {
      state: 'pill: links (44 px target; only the neutral dot pulses)',
      wide: true,
      node: (
        <div className="demo-row">
          <Tag shape="pill" href="#tag" pulse testId="catalog.tag-live">
            Live · 3 devices
          </Tag>
          <Tag shape="pill" tone="warning" href="#tag" testId="catalog.tag-warnings">
            2 warnings
          </Tag>
          <Tag shape="pill" tone="danger" href="#tag" testId="catalog.tag-offline">
            Recorder offline
          </Tag>
          <Tag shape="pill" tone="special">
            Beta
          </Tag>
        </div>
      ),
    },
    { state: 'pill: announced status (role=status)', wide: true, node: <div className="demo-row"><Tag shape="pill" tone="success" announce label="Connection">online</Tag><Tag shape="pill" tone="danger" announce label="Sync">stopped</Tag></div> },
  ],
  TagInput: [
    { state: 'type an address and press Enter; one with no @ is refused', wide: true, node: <TagInput label="Recipients" description="Press Enter after each address, or paste a list." defaultValue={['ada@example.com', 'alan@example.com']} maxTags={8} validate={(text) => (text.includes('@') ? null : 'Type an address with an @ in it.')} testId="catalog.recipients" /> },
    { state: 'empty', node: <TagInput label="Labels" description="Press Enter after each label." /> },
    { state: 'invalid', node: <TagInput label="Recipients" isInvalid errorMessage="Add at least one address." /> },
    { state: 'read-only · disabled', node: <div className="demo-stack"><TagInput label="Labels" defaultValue={['fragile', 'gift']} isReadOnly /><TagInput label="Labels" defaultValue={['fragile', 'gift']} isDisabled /></div> },
  ],
  TagGroup: [
    { state: 'removable filters (remove one)', wide: true, node: <FiltersDemo /> },
    { state: 'remove both: focus moves to Filter, and nothing shows while empty (Filter puts them back)', wide: true, node: <FocusWhenEmptyDemo /> },
    { state: 'static group', node: <TagGroup label="Topics" items={[{ id: 'a', label: 'design' }, { id: 'b', label: 'audio' }]} /> },
    { state: 'empty', node: <TagGroup label="Active filters" items={[]} onRemove={() => undefined} emptyText="No filters. Showing everything." /> },
  ],
  Code: [
    { state: 'in a sentence', wide: true, node: <p className="demo-text">Run <Code>npm run dev</Code> to start the preview, or set <Code>PREVIEW_PORT</Code> to choose its port.</p> },
    { state: 'in a notice', node: <Notice tone="danger" title="The database is not answering.">New entries wait until it is back. The server log says why: <Code testId="help.log-command">docker compose logs server</Code>.</Notice> },
  ],
  Kbd: [{ state: 'keys and combinations', wide: true, node: <p className="demo-text">Press <Kbd keys="/" /> to search, <Kbd keys="Esc" /> to close, or <Kbd keys={['Ctrl', 'K']} /> for commands.</p> }],
  Icon: [
    { state: 'the named set (decorative: words beside each)', wide: true, node: <ul className="demo-icons">{ICON_NAMES.map((n) => <li key={n}><Icon name={n} /><span>{n}</span></li>)}</ul> },
    { state: 'sizes xs · sm · md', node: <div className="demo-row"><Icon name="bell" size="xs" /><Icon name="bell" size="sm" /><Icon name="bell" /></div> },
    { state: 'standing alone, with a label', node: <p className="demo-text"><Icon name="bell" label="New messages" /> 3</p> },
  ],
  Avatar: [
    {
      state: 'initials: one, two, combining accents, an emoji sequence, three letters (two shown)',
      wide: true,
      node: (
        <ul className="demo-avatar-list">
          <li><Avatar initials="M" testId="catalog.avatar-mira" /><span>Mira</span></li>
          <li><Avatar initials="TW" testId="catalog.avatar-tomasz" /><span>Tomasz Wierzbicki-Lindqvist</span></li>
          <li><Avatar initials={'E\u0301O\u0304'} testId="catalog.avatar-emile" /><span>{'E\u0301mile O\u0304tsuka'}</span></li>
          <li><Avatar initials={'\u{1F469}\u{1F3FD}\u200D\u{1F527}'} testId="catalog.avatar-field-team" /><span>Field team</span></li>
          <li><Avatar initials="NJL" testId="catalog.avatar-northfield" /><span>Northfield Joinery Ltd</span></li>
        </ul>
      ),
    },
    {
      state: 'a picture, and a broken picture (the initials stay)',
      node: (
        <ul className="demo-avatar-list">
          <li><Avatar initials="HL" src={AVATAR_PICTURE} testId="catalog.avatar-harbour" /><span>Harbour Lane</span></li>
          <li><Avatar initials="OK" src={AVATAR_BROKEN} testId="catalog.avatar-kiln" /><span>Old Kiln Pottery</span></li>
        </ul>
      ),
    },
    {
      state: "in a RowList: Row's start slot (a link row, a failed row, a plain row)",
      wide: true,
      node: (
        <div className="demo-surface">
          <RowList label="Suppliers">
            <Row id="harbour" href="#avatar" start={<Avatar initials="HL" src={AVATAR_PICTURE} testId="catalog.avatar-row-harbour" />} title="Harbour Lane" meta="3 open orders" testId="catalog.avatar-rows.harbour" />
            <Row id="northfield" href="#avatar" start={<Avatar initials="NJ" testId="catalog.avatar-row-northfield" />} title="Northfield Joinery and Fitting Ltd, Leeds workshop" meta="sync stopped" tone="danger" end={<Tag tone="danger">failed</Tag>} testId="catalog.avatar-rows.northfield" />
            <Row id="kiln" start={<Avatar initials="OK" testId="catalog.avatar-row-kiln" />} title="Old Kiln Pottery" meta="no orders this month" testId="catalog.avatar-rows.kiln" />
          </RowList>
        </div>
      ),
    },
    {
      state: 'in a Card heading: the app wraps the mark and the name (8 px gap)',
      wide: true,
      node: (
        <div className="demo-cards">
          <Card title={<span className="demo-avatar-heading"><span className="demo-avatar-mark"><Avatar initials="HL" src={AVATAR_PICTURE} testId="catalog.avatar-card-harbour" /></span><span>Harbour Lane</span></span>} href="#avatar" sub="project" testId="catalog.avatar-card-link">
            <p>Shopfront refit for a corner unit; the glazing quote is due on Friday.</p>
          </Card>
          <Card title={<span className="demo-avatar-heading"><span className="demo-avatar-mark"><Avatar initials="NJ" testId="catalog.avatar-card-northfield" /></span><span>Northfield Joinery and Fitting Ltd, Leeds workshop</span></span>} sub="customer" testId="catalog.avatar-card-long">
            <p>Three open invoices, the oldest due on 30 December.</p>
          </Card>
          <Card title={<span className="demo-avatar-heading"><span className="demo-avatar-mark"><Avatar initials="M" /></span><span>Mira</span></span>} sub="owner" actions={<Button variant="quiet">Edit</Button>}>
            <p>Joined March 2024. Manages billing and the team.</p>
          </Card>
        </div>
      ),
    },
  ],
  AppBar: [
    { state: 'an app: brand, workspace switcher, account', wide: true, node: <div className="demo-surface"><AppBar name="Atlas" logo={<img src={MARK} alt="" />} homeHref="#appbar" actions={<Popover trigger={<Button variant="quiet" icon={<Icon name="user" />}>Sam</Button>} title="Signed in as Sam"><Button variant="quiet">Sign out</Button></Popover>}><Popover trigger={<Button variant="quiet" icon={<img src={MARK} alt="" />} detail="Client" iconEnd={<Icon name="chevron-down" size="sm" />}>Acme Ltd</Button>} title="Workspaces"><RowList label="Workspaces"><Row id="acme" href="#appbar" title="Acme Ltd" meta="Client" end={<Tag shape="pill" tone="warning" dot>2 waiting</Tag>} isSelected /><Row id="beacon" href="#appbar" title="Beacon" meta="Campaign" /><Row id="harbour" href="#appbar" title="Harbour" meta="Project" /></RowList><Link href="#appbar" variant="standalone">All workspaces</Link></Popover></AppBar></div> },
    { state: 'a long name on the account button, held to one line (Button lineClamp)', wide: true, node: <div className="demo-surface"><AppBar name="Atlas" logo={<img src={MARK} alt="" />} homeHref="#appbar" testId="catalog.appbar-name" actions={<Popover trigger={<Button variant="quiet" size="sm" icon={<Icon name="user" size="sm" />} lineClamp={1}>Alexandra Wilhelmina Konstantinopoulou-Fitzgerald of the Northern Harbour Photography and Printmaking Collective</Button>} title="Alexandra Wilhelmina Konstantinopoulou-Fitzgerald of the Northern Harbour Photography and Printmaking Collective"><Button variant="quiet">Sign out</Button></Popover>} /></div> },
    { state: 'a long name beside a workspace switcher', wide: true, node: <div className="demo-surface"><AppBar name="Atlas" logo={<img src={MARK} alt="" />} homeHref="#appbar" testId="catalog.appbar-name-switcher" actions={<Popover trigger={<Button variant="quiet" size="sm" icon={<Icon name="user" size="sm" />} lineClamp={1}>Alexandra Wilhelmina Konstantinopoulou-Fitzgerald of the Northern Harbour Photography and Printmaking Collective</Button>} title="Alexandra Wilhelmina Konstantinopoulou-Fitzgerald of the Northern Harbour Photography and Printmaking Collective"><Button variant="quiet">Sign out</Button></Popover>}><Popover trigger={<Button variant="quiet" size="sm" icon={<img src={MARK} alt="" />} detail="Client" iconEnd={<Icon name="chevron-down" size="sm" />}>Acme Ltd</Button>} title="Workspaces"><RowList label="Workspaces"><Row id="acme" href="#appbar" title="Acme Ltd" meta="Client" isSelected /></RowList></Popover></AppBar></div> },
    { state: 'a status: before the actions, a row of its own on a compact bar', wide: true, node: <div className="demo-surface"><AppBar name="Atlas" logo={<img src={MARK} alt="" />} homeHref="#appbar" status={<StatusLine message="3 of 8 photos ready" />} actions={<Button variant="quiet" icon={<Icon name="user" />}>Sam</Button>} /></div> },
    { state: 'a content site: brand, section links, one call to action', wide: true, node: <div className="demo-surface"><AppBar name="Northwind" logo={<img src={MARK} alt="" />} homeHref="#appbar" actions={<Button href="#appbar" variant="primary" size="sm">Subscribe</Button>}><Cluster as="nav" gap="1" label="Sections"><Link href="#appbar" variant="standalone">Guides</Link><Link href="#appbar" variant="standalone">Field notes</Link><Link href="#appbar" variant="standalone">About</Link></Cluster></AppBar></div> },
  ],
  Figure: [
    { state: '16:9 photo, cover, with a caption', node: <Figure src={LANDSCAPE} alt="Hills under an orange sun" fit="cover" caption="The ridge path at dusk." /> },
    { state: 'a logo on its own ground: dark (fixed in both schemes)', node: <Figure src={LOGO_FOR_DARK} alt="Northwind logo for dark grounds" ground="dark" ratio="4/3" /> },
    { state: 'an embed the app sizes (ratio auto, mediaHeight 200)', node: <Figure ratio="auto" mediaHeight={200} caption="An iframe with no style of its own."><iframe title="An embedded sample page" srcDoc={EMBED_DOC} /></Figure> },
    { state: 'light ground and checker for transparent files', node: <div className="demo-row"><Figure src={LOGO_FOR_LIGHT} alt="Northwind logo for light grounds" ground="light" ratio="4/3" /><Figure src={MARK} alt="Northwind mark" ground="checker-light" ratio="1/1" /></div> },
  ],
  Compare: [
    { state: 'layout auto: side by side when its own box is 600 px or wider, stacked below', wide: true, node: <Compare before={{ src: SKETCH, alt: 'Pencil sketch of the ridge: hills, the sun and the valley in grey outline' }} after={{ src: LANDSCAPE, alt: 'Render of the ridge: green hills under an orange sun' }} beforeLabel="Reference" afterLabel="Render" caption="Shot 12, render 3 against the approved sketch." /> },
    { state: 'layout side at any width', wide: true, node: <Compare before={{ src: SKETCH, alt: 'Pencil sketch of the ridge' }} after={{ src: LANDSCAPE, alt: 'Render of the ridge' }} layout="side" /> },
    { state: 'layout stacked at any width', node: <Compare before={{ src: SKETCH, alt: 'Pencil sketch of the ridge' }} after={{ src: LANDSCAPE, alt: 'Render of the ridge' }} layout="stacked" /> },
    { state: 'long labels and a long caption wrap; the frames stay equal', wide: true, node: <Compare before={{ src: SKETCH, alt: 'Pencil sketch of the ridge' }} after={{ src: LANDSCAPE, alt: 'Render of the ridge' }} beforeLabel="Reference frame from the approved storyboard, shot 12, panel 3 of 4" afterLabel="Render" caption="Similarity 0.94, above the 0.90 asked for. The score is the app's caption; Compare draws no verdict of its own." /> },
    { state: 'transparent images on the checker ground, ratio 1/1', wide: true, node: <Compare before={{ src: MARK, alt: 'The old mark: a teal circle with a white triangle' }} after={{ src: LOGO_FOR_LIGHT, alt: 'The new wordmark: a brown circle and the word Northwind' }} ratio="1/1" ground="checker-light" beforeLabel="Old" afterLabel="New" /> },
  ],
  MediaTile: [
    {
      state: 'image, font and file tiles in a Grid',
      wide: true,
      node: (
        <Grid minItemWidth="sm" gap="4">
          <GridItem itemKey="dark"><MediaTile title="northwind-logo-dark.svg" meta="SVG · 320 × 120 · 2 KB" preview={{ kind: 'image', src: LOGO_FOR_DARK, alt: 'Logo for dark grounds', ground: 'dark' }} actions={<Button href={LOGO_FOR_DARK} size="sm" icon={<Icon name="download" size="sm" />}>Download</Button>} /></GridItem>
          <GridItem itemKey="banner"><MediaTile title="field-notes-banner.svg" meta="SVG · 1280 × 400 · 3 KB" preview={{ kind: 'image', src: BANNER, alt: 'Field Notes banner' }} actions={<Button href={BANNER} size="sm" icon={<Icon name="download" size="sm" />}>Download</Button>} /></GridItem>
          <GridItem itemKey="font"><MediaTile title="Source Sans 3" meta="WOFF2 · 4 weights" preview={{ kind: 'font', family: 'var(--font-body)', sample: 'Aa Bb 123' }} /></GridItem>
          <GridItem itemKey="pdf"><MediaTile title="brand-guidelines.pdf" meta="PDF · 12 pages · 1.4 MB" preview={{ kind: 'file', label: 'PDF' }} actions={<Button href="#mediatile" size="sm">Download</Button>} /></GridItem>
        </Grid>
      ),
    },
  ],
  Prose: [
    {
      state: 'an article: headings, lists, a quote, code',
      wide: true,
      node: (
        <Prose>
          <h2>Before you set out</h2>
          <p>The ridge path is about <strong>9 km</strong> and climbs 400 m. Check the <a href="#prose">forecast</a> the evening before; the top is exposed.</p>
          <ul><li>Water, at least a litre each</li><li>A layer for the summit</li><li>The paper map: the signal drops past the gate</li></ul>
          <h3>Parking</h3>
          <p>Use the village car park, not the lay-by. Pay with <code>NW-RIDGE</code> in the app.</p>
          <blockquote>The best light is the hour before sunset, from the second cairn.</blockquote>
        </Prose>
      ),
    },
  ],
  FilterBar: [
    { state: 'filters kept in the address: open the panel, take a chip off, or clear all', wide: true, node: <FilterBarDemo /> },
    {
      state: 'beside a search, with none set',
      wide: true,
      node: (
        <FilterBar label="Filter customers" filters={ORDER_FILTERS} search={<SearchField label="Search customers" variant="toolbar" placeholder="Name or town" />} resultCount={1284}>
          {(value) => <TextField name="customer" label="Customer" defaultValue={value.customer?.[0] ?? ''} />}
        </FilterBar>
      ),
    },
  ],
  FieldGroup: [
    { state: 'a date range: press the button, then put either day right', wide: true, node: <DateRangeDemo /> },
    {
      state: 'stack: an address',
      wide: true,
      node: (
        <FieldGroup label="Delivery address" description="Where the order goes." testId="catalog.address">
          <TextField label="Street" />
          <TextField label="Postcode" width="s" />
          <Select label="Country" options={[{ id: 'fr', label: 'France' }, { id: 'gb', label: 'United Kingdom' }]} defaultValue="gb" />
        </FieldGroup>
      ),
    },
    { state: 'row, in a form: press Save, and the summary links the error to the first box', wide: true, node: <HoursFormDemo /> },
    {
      state: 'disabled',
      node: (
        <FieldGroup label="Print size" description="Set by the paper you chose." layout="row" isDisabled testId="catalog.print-size">
          <NumberField label="Width" unit="mm" defaultValue={210} />
          <NumberField label="Height" unit="mm" defaultValue={297} />
        </FieldGroup>
      ),
    },
  ],
  ActionReview: [
    { state: 'press Approve, or Reject (which fails the first time)', wide: true, node: <ActionReviewDemo /> },
    {
      state: 'can be undone',
      node: <ActionReview action="Move 3 orders to Packing" target="Orders 1042, 1043 and 1044" effects={['The packing team sees them at once.']} reversibility="undoable" onApprove={async () => undefined} onReject={async () => undefined} />,
    },
    {
      state: 'nobody knows whether it can be undone, and no effects were given',
      node: <ActionReview action="Run a script on the files" target="scripts/tidy-up.sh" effects={[]} reversibility="unknown" requestedBy="Tidy-up assistant" onApprove={async () => undefined} onReject={async () => undefined} />,
    },
    {
      state: 'sending the choice',
      node: <ActionReview action="Delete 14 recordings" target="Archive / March" effects={['Links to them stop working.']} reversibility="permanent" pendingChoice="approve" onApprove={() => undefined} onReject={() => undefined} />,
    },
    {
      state: 'approved · expired',
      wide: true,
      node: (
        <div className="demo-stack">
          <ActionReview action="Move 3 orders to Packing" target="Orders 1042, 1043 and 1044" effects={['The packing team sees them at once.']} reversibility="undoable" status="approved" statusDetail="By Mira Novak, 14:02" onApprove={() => undefined} onReject={() => undefined} />
          <ActionReview action="Delete 14 recordings" target="Archive / March" effects={['Links to them stop working.']} reversibility="permanent" status="expired" statusDetail="Nobody decided by 15:00. Nothing was deleted." onApprove={() => undefined} onReject={() => undefined} />
        </div>
      ),
    },
  ],
  AccessGrant: [{ state: 'press Grant with nothing chosen, then grant, then revoke (it fails the first time)', wide: true, node: <AccessGrantDemo /> }],
  ActivityTrail: [
    { state: 'press Undo (the labels fail the first time)', wide: true, node: <ActivityTrailDemo /> },
    {
      state: 'the night the clocks go back: 01:30 comes twice',
      wide: true,
      node: (
        <ActivityTrail
          label="Activity in the night of 25 October"
          timeZone="Europe/London"
          events={[
            { id: 'second', at: '2026-10-25T01:30:00Z', actor: { kind: 'system', name: 'Nightly import' }, action: 'Added 3 products', target: 'Stock' },
            { id: 'first', at: '2026-10-25T00:30:00Z', actor: { kind: 'system', name: 'Nightly import' }, action: 'Added 48 products', target: 'Stock' },
          ]}
        />
      ),
    },
  ],
  RunView: [{ state: 'press Pause, or Stop (the first stop is not taken)', wide: true, node: <RunViewDemo /> }],
  ChangeSet: [
    { state: 'open a change, choose, and send (printing the labels fails the first time)', wide: true, node: <ChangeSetDemo /> },
    { state: '1,000 changes, each needing the one before it', wide: true, node: <ChangeSet label="All price changes" changes={MANY_CHANGES} ifOneFails="stops" onSend={async () => undefined} /> },
  ],
  FileField: [
    { state: 'kept by the field, for a form to submit', node: <FileField label="Invoices" name="invoices" accept={['.pdf', '.png']} maxSizeBytes={5 * 1024 * 1024} allowsMultiple testId="catalog.invoices" /> },
    { state: 'uploaded by the app (the second one fails)', node: <UploadDemo /> },
    { state: 'invalid', node: <FileField label="Invoice" isInvalid errorMessage="Choose the invoice." /> },
    { state: 'read-only · disabled', node: <div className="demo-stack"><FileField label="Invoice" files={[{ id: 'a', name: 'march-invoice.pdf', sizeBytes: 1468006 }]} isReadOnly /><FileField label="Invoice" isDisabled /></div> },
  ],
  Form: [
    { state: 'press Save with the boxes empty: summary + inline errors', wide: true, node: <FormDemo /> },
    { state: 'enter 41 and press Save: the page refuses it, the summary takes focus', wide: true, node: <LimitFormDemo /> },
    { state: 'with a schema: press Save delivery, and a check that takes time finds three problems', wide: true, node: <SchemaFormDemo /> },
    { state: 'press Print: the server refuses it, and one error is about no field; change the first page and press Print again', wide: true, node: <PrintFormDemo /> },
  ],
  TextField: [
    { state: 'with hint', node: <TextField label="Project name" description="As it appears to clients." /> },
    { state: 'optional, short width', node: <TextField label="Reference" markOptional width="s" variant="mono" /> },
    { state: 'multiline', node: <TextField label="Note" multiline rows={3} placeholder="For example: the sign is cut off" /> },
    { state: 'multiline, grows from 2 rows to 6: type in it', node: <TextField label="Aim" multiline grows rows={2} maxRows={6} defaultValue="More people book a visit from the home page." /> },
    { state: 'invalid', node: <TextField label="Email" defaultValue="sam" isInvalid errorMessage="Enter an email address with an @, like sam@example.com." /> },
    { state: 'read-only', node: <TextField label="Project id" variant="mono" isReadOnly value="prj_7f2a9c" /> },
    { state: 'disabled', node: <TextField label="Owner" isDisabled defaultValue="Sam" /> },
  ],
  NumberField: [
    { state: 'unit and range in words', node: <NumberField label="Keep notes for" unit="days" minValue={1} maxValue={365} defaultValue={30} /> },
    { state: 'refuses out of range (commitBehavior validate): kept as typed, the range in words', node: <NumberField label="Share" unit="%" minValue={0} maxValue={100} defaultValue={250} commitBehavior="validate" validationBehavior="aria" /> },
    { state: 'read-only', node: <NumberField label="Seats" isReadOnly defaultValue={4} /> },
    { state: 'invalid', node: <NumberField label="Share" unit="%" isInvalid errorMessage="Enter a share from 0 to 100." defaultValue={120} /> },
  ],
  Slider: [
    { state: 'drag it, click the track or use the keys: onChange follows each step, onChangeEnd sends once', node: <SliderDemo /> },
    { state: 'fractionDigits 1 · at the minimum · at the maximum', node: <div className="demo-stack"><Slider label="Bandwidth" unit="kHz" minValue={5} maxValue={25} step={0.5} fractionDigits={1} defaultValue={12.5} /><Slider label="Threshold" unit="dB" minValue={-60} maxValue={0} defaultValue={-60} /><Slider label="Gain" unit="dB" minValue={0} maxValue={50} defaultValue={50} /></div> },
    { state: 'disabled', node: <Slider label="Gain" unit="dB" minValue={0} maxValue={50} defaultValue={30} isDisabled /> },
  ],
  SearchField: [
    { state: 'page', node: <SearchField label="Search notes" placeholder="Title or time" /> },
    { state: 'toolbar (label visually hidden)', node: <SearchField label="Search projects" variant="toolbar" placeholder="Search projects" defaultValue="atlas" /> },
  ],
  LogView: [
    { state: 'press Write 50 lines: it follows them; scroll up and it pauses, and counts what comes', wide: true, node: <LogDemo /> },
    { state: 'markup in a line is shown as text', wide: true, node: <LogView label="Request log" lines={[{ id: 1, level: 'warning', text: 'Comment refused: <script>alert(1)</script> <b>hello</b>' }]} /> },
  ],
  LoadMore: [
    { state: 'press Load older: the second load fails once, the third page is the last', wide: true, node: <LoadMoreDemo /> },
    { state: 'loading', node: <LoadMore label="Load older" isBusy busyText="Loading older errors…" /> },
    { state: 'nothing more', node: <LoadMore label="Load older" hasMore={false} endText="No older errors." /> },
    { state: 'a link', node: <LoadMore label="Load older" href="#loadmore" /> },
  ],
  SecretField: [
    { state: 'signing in: press Show password', node: <SecretField label="Password" purpose="current-password" defaultValue="tin-lamp-harbour" testId="catalog.secret" /> },
    { state: 'choosing one', node: <SecretField label="New password" purpose="new-password" description="At least 12 characters." isRequired /> },
    { state: 'a key: never shown', node: <SecretField label="API key" purpose="secret" description="Copy it from your account page. It is not shown again." /> },
    { state: 'invalid', node: <SecretField label="New password" purpose="new-password" defaultValue="lamp" isInvalid errorMessage="Use at least 12 characters." /> },
    { state: 'read-only · disabled', node: <div className="demo-stack"><SecretField label="Recovery code" purpose="secret" canReveal isReadOnly defaultValue="7K2F-91QX" /><SecretField label="Password" purpose="current-password" isDisabled /></div> },
  ],
  Combobox: [
    { state: 'type, or press the arrow', node: <Combobox label="Assignee" options={STAFF} emptyText="Nobody has that name." /> },
    { state: 'searched by a server', node: <ServerCombobox /> },
    { state: 'chosen', node: <Combobox label="Assignee" options={STAFF} defaultValue="grace-hopper" /> },
    { state: 'words of its own (allowsCustomValue)', node: <Combobox label="Courier" options={[{ id: 'post', label: 'Post' }, { id: 'bike', label: 'Bicycle' }]} allowsCustomValue defaultInputValue="Next door" /> },
    { state: 'invalid', node: <Combobox label="Assignee" options={STAFF} isInvalid errorMessage="Choose who packs it." /> },
    { state: 'read-only · disabled', node: <div className="demo-stack"><Combobox label="Assignee" options={STAFF} defaultValue="ada-lovelace" isReadOnly /><Combobox label="Assignee" options={STAFF} defaultValue="ada-lovelace" isDisabled /></div> },
  ],
  Select: [
    { state: 'closed (press it)', node: <Select label="Project" options={OPTIONS} /> },
    { state: 'chosen', node: <Select label="Project" options={OPTIONS} defaultValue="beacon" /> },
    { state: 'invalid', node: <Select label="Project" options={OPTIONS} isInvalid errorMessage="Choose a project." /> },
  ],
  Checkbox: [
    { state: 'unchecked · checked · indeterminate', node: <div className="demo-stack"><Checkbox>Show resolved notes</Checkbox><Checkbox defaultSelected>Email me a copy</Checkbox><Checkbox isIndeterminate>All topics</Checkbox></div> },
    { state: 'with a description (it describes the checkbox, not part of its name)', node: <Checkbox description="Kept for 30 days, then deleted.">Show resolved notes</Checkbox> },
    { state: 'invalid · disabled', node: <div className="demo-stack"><Checkbox isInvalid errorMessage="Tick this to agree to the terms.">I agree to the terms</Checkbox><Checkbox isDisabled>Locked by the owner</Checkbox></div> },
    { state: 'group', node: <CheckboxGroup label="Show notes that are" options={[{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved', description: 'Kept for 30 days.' }]} defaultValue={['open']} /> },
  ],
  RadioGroup: [
    { state: 'segmented', node: <RadioGroup label="Theme" variant="segmented" options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} defaultValue="system" /> },
    { state: 'list with explanations', node: <RadioGroup label="Delete" options={[{ value: 'old', label: 'Older than 30 days', description: 'Keeps the last month.' }, { value: 'all', label: 'Everything', description: 'Cannot be undone.' }]} defaultValue="old" /> },
    { state: 'with a group description', node: <RadioGroup label="Purge scope" description="Deleted notes cannot be brought back." options={[{ value: 'old', label: 'Older than 30 days', description: 'Keeps the last month.' }, { value: 'all', label: 'Everything' }]} defaultValue="old" /> },
    { state: 'read-only', node: <RadioGroup label="Plan" isReadOnly options={[{ value: 'team', label: 'Team', description: 'Up to 12 seats.' }, { value: 'studio', label: 'Studio' }]} defaultValue="team" /> },
    { state: 'invalid', node: <RadioGroup label="Provider" options={[{ value: 'a', label: 'Local' }, { value: 'b', label: 'Cloud' }]} isInvalid errorMessage="Choose where the files are stored." /> },
    { state: 'short labels: a list, a row, segmented (each option still 44 px wide)', node: <div className="demo-stack"><RadioGroup label="Errors" options={[{ value: 'all', label: 'All' }, { value: 'new', label: 'New' }]} defaultValue="all" /><RadioGroup label="Show" orientation="horizontal" options={[{ value: 'all', label: 'All' }, { value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} defaultValue="all" /><RadioGroup label="Sound" variant="segmented" options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} defaultValue="on" /></div> },
  ],
  Switch: [
    { state: 'on (press it: pending, then done)', node: <SwitchDemo /> },
    { state: 'off · failed', node: <Switch errorMessage="Could not turn uploads on: the server is busy.">Upload automatically</Switch> },
    { state: 'disabled, with its reason', node: <Switch isDisabled disabledReason="Connect a storage account first.">Back up nightly</Switch> },
    { state: 'a short label', node: <Switch>On</Switch> },
  ],
  ToggleGroup: [
    { state: 'row (press one: pending while the app changes the view)', node: <ViewSwitchDemo /> },
    { state: 'row, items with detail and status, one disabled', node: <ToggleGroup label="Rate" items={[{ id: 'low', label: 'Low', detail: '8 kHz' }, { id: 'mid', label: 'Mid', detail: '16 kHz' }, { id: 'high', label: 'High', detail: '48 kHz', status: 'busy', isDisabled: true }]} defaultValue="mid" /> },
    { state: 'a filter that can be off (press the pressed one to let it go)', node: <ToggleGroup label="Length" items={[{ id: 'short', label: 'Short' }, { id: 'medium', label: 'Medium' }, { id: 'long', label: 'Long' }]} allowsNone /> },
    { state: 'row, six items: wraps when it does not fit', node: <ToggleGroup label="Mode" items={['AM', 'FM', 'NFM', 'WFM', 'USB', 'LSB'].map((m) => ({ id: m.toLowerCase(), label: m }))} defaultValue="nfm" /> },
    { state: 'pending (aria-busy, presses refused)', node: <ToggleGroup label="Layout" items={[{ id: 'grid', label: 'Grid' }, { id: 'rows', label: 'Rows' }]} value="grid" isPending /> },
    { state: 'scroll: the app changes the value from outside', wide: true, node: <DevicePickerDemo /> },
  ],
  Skeleton: [
    { state: 'text', node: <Skeleton variant="text" lines={3} label="Loading…" /> },
    { state: 'line · block', node: <div className="demo-stack"><Skeleton width="60%" /><Skeleton variant="block" height="5rem" /></div> },
  ],
  EmptyState: [
    { state: 'empty, with one action', node: <div className="demo-surface"><EmptyState title="No notes on this preview yet." action={<Button variant="primary">Add a note</Button>}>Notes you draw on the frame appear here.</EmptyState></div> },
    { state: 'empty, announced: a search with no results (said politely)', node: <div className="demo-surface"><EmptyState title="No notes match “atlas”." announce>Try fewer words, or clear the filters.</EmptyState></div> },
    { state: 'error, with trace id and Try again', node: <div className="demo-surface"><EmptyState variant="error" title="The notes could not be loaded." traceId="4f2a9c1e" onRetry={() => undefined}>The server did not answer in time. Nothing was lost.</EmptyState></div> },
    { state: 'error that fails again: each failure is announced', node: <div className="demo-surface"><FailsAgain /></div> },
  ],
  Progress: [
    { state: 'running', node: <Progress label="Exporting report 3" value={42} valueText="120 of 286 pages" /> },
    { state: 'done · stopped', node: <div className="demo-stack"><Progress label="Captions" value={100} status="done" /><Progress label="Upload" value={64} status="stopped" valueText="the connection dropped" /></div> },
    { state: 'indeterminate (static)', node: <Progress label="Preparing the export" /> },
  ],
  Meter: [
    { state: 'normal · warning · danger', node: <div className="demo-stack"><Meter label="Storage used" value={12} maxValue={40} valueText="12 of 40 GB" thresholds={{ warning: 30, danger: 38 }} /><Meter label="Storage used" value={33} maxValue={40} valueText="33 of 40 GB" thresholds={{ warning: 30, danger: 38, warningText: 'filling up' }} /><Meter label="Storage used" value={39} maxValue={40} valueText="39 of 40 GB" thresholds={{ warning: 30, danger: 38, dangerText: 'nearly full' }} /></div> },
    { state: 'unknown', node: <Meter label="Signal" value={null} /> },
    { state: 'instant (an audio level, many updates a second)', node: <Meter label="Audio level" value={-12} minValue={-60} maxValue={0} valueText="−12.0 dBFS" instant /> },
  ],
  Tabs: [
    {
      state: 'with a badge; arrow keys move',
      wide: true,
      node: (
        <Tabs
          label="Review views"
          tabs={[
            { id: 'frames', label: 'Frames', content: <p className="demo-text">The frame strip goes here.</p> },
            { id: 'notes', label: 'Notes', badge: 4, content: <p className="demo-text">Four notes on this preview.</p> },
            { id: 'history', label: 'History', content: <p className="demo-text">Three renders.</p> },
            { id: 'locked', label: 'Exports', content: null, isDisabled: true },
          ]}
        />
      ),
    },
    { state: 'link tabs (an href each, selectedKey from the URL); panel loading · empty', wide: true, node: <LinkTabsDemo /> },
    { state: 'a long row loaded on its last tab: the selected tab followed into view, each hidden end fades (narrow the page)', wide: true, node: <LongLinkTabsDemo /> },
    {
      state: 'button tabs opened on a late tab (defaultSelectedKey): followed on load, a half-hidden tab brought clear of the fade when chosen',
      wide: true,
      node: (
        <Tabs
          label="Report views"
          tabs={REPORT_VIEWS.map((v) => ({ id: v.toLowerCase().replace(' ', '-'), label: v, ...(v === 'Exceptions' ? { badge: 3 } : {}), content: <p className="demo-text">The report, {v.toLowerCase()}.</p> }))}
          defaultSelectedKey="exceptions"
          testId="catalog.report-tabs"
        />
      ),
    },
    {
      state: 'right to left: the row starts at the right and the start fades there',
      wide: true,
      node: (
        <div dir="rtl" lang="ar">
          <Tabs
            label="طرق عرض السجل"
            tabs={RECORD_VIEWS_AR.map((v, i) => ({ id: `view-${i}`, label: v, content: <p className="demo-text">صفحة «{v}» لهذا السجل.</p> }))}
            defaultSelectedKey="view-10"
            testId="catalog.rtl-tabs"
          />
        </div>
      ),
    },
    {
      state: 'followSelected={false}: the row stays at its start, the selected tab out of view on a phone',
      wide: true,
      node: (
        <Tabs
          label="Report views"
          tabs={REPORT_VIEWS.map((v) => ({ id: v.toLowerCase().replace(' ', '-'), label: v, content: <p className="demo-text">The report, {v.toLowerCase()}.</p> }))}
          defaultSelectedKey="notes"
          followSelected={false}
        />
      ),
    },
  ],
  Breadcrumbs: [
    {
      state: 'above a page header',
      wide: true,
      node: (
        <Stack gap="1">
          <Breadcrumbs items={TRAIL} current="Order 1042" testId="catalog.breadcrumbs" />
          <PageHeader title="Order 1042" sub="placed 12 March · 3 items" />
        </Stack>
      ),
    },
    { state: 'in a narrow place it folds to the page above; press the button for every level', node: <div style={{ inlineSize: 'min(18rem, 100%)' }}><Breadcrumbs items={TRAIL} current="Order 1042" label="Narrow breadcrumbs" testId="catalog.breadcrumbs-narrow" /></div> },
  ],
  Pagination: [
    { state: 'press the numbers, Previous and Next', wide: true, node: <Pagination pageCount={12} label="Order pages" testId="catalog.pagination" /> },
    { state: 'links, for a list a server draws', wide: true, node: <Pagination page={3} pageCount={5} href="#pagination-{page}" label="Result pages" /> },
    { state: 'in a narrow place', node: <div style={{ inlineSize: 'min(18rem, 100%)' }}><Pagination defaultPage={3} pageCount={12} label="Narrow pages" /></div> },
  ],
  Tree: [
    { state: 'arrow keys move, open and close; Invoices fails to load once, then loads', wide: true, node: <ProjectFiles /> },
    { state: 'one item chosen', node: <Tree label="Move to" items={[PROJECT_FOLDER, { id: 'archive', label: 'Archive', disabledReason: 'Only an owner can use it.' }]} selectionMode="single" defaultExpandedKeys={['designs']} defaultSelectedKey="covers" /> },
  ],
  DiffView: [
    { state: 'code: a press shows the lines that did not change', wide: true, node: <DiffView label="Changes to settings.js" before={SETTINGS_BEFORE} after={SETTINGS_AFTER} contextLines={1} testId="catalog.diff-code" /> },
    { state: 'side by side, where there is room', wide: true, node: <DiffView label="Changes to settings.js, side by side" before={SETTINGS_BEFORE} after={SETTINGS_AFTER} layout="split" testId="catalog.diff-split" /> },
    { state: '10,000 lines, every third one changed', wide: true, node: <DiffView label="Changes to the log" before={LOG_BEFORE.join('\n')} after={LOG_AFTER} testId="catalog.diff-large" /> },
  ],
  JsonView: [
    { state: 'an event: press a row, or use the arrow keys', wide: true, node: <JsonView label="Event" value={WEBHOOK} defaultOpenLevels={2} testId="catalog.json-event" /> },
    { state: 'a list of 10,000, folded into ranges', wide: true, node: <JsonView label="Readings" value={LARGE} defaultOpenLevels={0} testId="catalog.json-large" /> },
  ],
  ChapterList: [
    { state: 'an episode under its player: thumbnails, markers, the current shot followed as it plays (press a shot to seek)', wide: true, node: <FollowingChapters /> },
    { state: 'text only: a podcast\'s tracks', wide: true, node: <ChapterList chapters={TRACKS} currentId="interview" onSelect={() => undefined} /> },
    { state: 'empty', wide: true, node: <ChapterList chapters={[]} /> },
    { state: 'loading', wide: true, node: <ChapterList chapters={[]} isBusy /> },
  ],
  StepList: [
    { state: 'a long run under its page header, as a phone shows it: the summary names the current step and the failed one', wide: true, node: <LongRunDemo /> },
    { state: 'running: done, current with its progress, not started', wide: true, node: <StepList label={STEP_LABEL} steps={[...IMPORT_DONE, IMPORT_RUNNING, IMPORT_STOCK, IMPORT_SEND]} /> },
    {
      state: 'a person stopped the run: a square, and no failure',
      wide: true,
      node: <StepList label={STEP_LABEL} steps={[...IMPORT_DONE, { id: 'import', name: 'Import 2,480 orders', status: 'stopped', meta: '1,042 orders were imported before it stopped. They are kept.' }, IMPORT_STOCK, IMPORT_SEND]} />,
    },
    {
      state: 'a step that waits on a person: still current, the app’s word and the link in its meta say so',
      wide: true,
      node: (
        <StepList
          label={STEP_LABEL}
          steps={[
            ...IMPORT_DONE,
            {
              id: 'review',
              name: 'Review the 169 new customers',
              status: 'current',
              stateText: 'Waiting for you',
              meta: (
                <>
                  <span>A person approves the new accounts before the orders go in.</span>
                  <Link href="#steplist">Review the new customers</Link>
                </>
              ),
            },
            { id: 'import', name: 'Import 2,480 orders', status: 'next', meta: 'About 5 min' },
            IMPORT_STOCK,
          ]}
        />
      ),
    },
    {
      state: 'a step failed and the run stopped: aria-current on the failed step',
      wide: true,
      node: (
        <StepList
          label={STEP_LABEL}
          steps={[
            ...IMPORT_DONE,
            {
              id: 'import',
              name: 'Import 2,480 orders',
              status: 'failed',
              meta: (
                <>
                  <span>Stopped at 62%: 14 rows have a date the importer cannot read.</span>
                  <Link href="#steplist">Open the error report</Link>
                </>
              ),
            },
            IMPORT_STOCK,
            IMPORT_SEND,
          ]}
        />
      ),
    },
    {
      state: 'a step failed and a later step is running: the root stays pending',
      wide: true,
      node: (
        <StepList
          label={STEP_LABEL}
          steps={[
            ...IMPORT_DONE.slice(0, 2),
            { id: 'images', name: 'Check the product images', status: 'failed', meta: '3 images could not be read; the import goes on without them.' },
            IMPORT_RUNNING,
            IMPORT_STOCK,
            IMPORT_SEND,
          ]}
        />
      ),
    },
    {
      state: 'every step done: no aria-current',
      wide: true,
      node: (
        <StepList
          label={STEP_LABEL}
          steps={[
            ...IMPORT_DONE,
            { id: 'import', name: 'Import 2,480 orders', status: 'done', meta: 'Took 4 min 12 s' },
            { ...IMPORT_STOCK, status: 'done', meta: 'Took 48 s' },
            { ...IMPORT_SEND, status: 'done', meta: 'Sent at 09:21' },
          ]}
        />
      ),
    },
    { state: 'busy: the steps are loading', wide: true, node: <StepList label={STEP_LABEL} steps={[]} isBusy /> },
    { state: 'empty', wide: true, node: <StepList label={STEP_LABEL} steps={[]} /> },
  ],
  AppNav: [
    { state: 'rail (desktop)', node: <div className="demo-rail"><AppNav layout="rail" items={NAV} currentId="review" label="Demo rail" header={<strong className="demo-brand">Atlas</strong>} /></div> },
    { state: 'rail, compact (railSize="compact")', node: <div className="demo-rail"><AppNav layout="rail" railSize="compact" items={NAV} currentId="review" label="Demo compact rail" header={<strong className="demo-brand">A</strong>} /></div> },
    { state: 'tab bar (phone)', node: <div className="demo-tabbar"><AppNav layout="tabbar" items={NAV} currentId="review" label="Demo tab bar" /></div> },
    { state: 'tab bar with More (6 items; the sheet rows carry a detail line)', node: <div className="demo-tabbar"><AppNav layout="tabbar" items={NAV_MANY} currentId="settings" label="Demo tab bar with more" /></div> },
  ],
  Theme: [
    { state: 'Munero', node: <Theme theme="munero"><div className="demo-nest"><Cluster gap="2"><Button variant="primary">Save</Button><Button>Cancel</Button></Cluster></div></Theme> },
    { state: 'Harbour, an app\'s own theme', node: <Theme theme="harbour"><div className="demo-nest"><Cluster gap="2"><Button variant="primary">Save</Button><Button>Cancel</Button></Cluster></div></Theme> },
    { state: 'dark subtree', node: <Theme colorScheme="dark"><div className="demo-nest"><Cluster gap="2"><Button variant="primary">Save</Button><Button>Cancel</Button></Cluster></div></Theme> },
    { state: 'compact subtree', node: <Theme density="compact"><div className="demo-nest"><Cluster gap="2"><Button variant="primary">Save</Button><Button>Cancel</Button></Cluster></div></Theme> },
  ],
  Stack: [
    { state: 'gap 2', node: <Stack gap="2"><DemoBox label="One" /><DemoBox label="Two" /><DemoBox label="Three" /></Stack> },
    { state: 'gap section', node: <Stack gap="section"><DemoBox label="Section" /><DemoBox label="Section" /></Stack> },
  ],
  Cluster: [
    { state: 'wraps by content', wide: true, node: <Cluster gap="2"><Button variant="primary">Approve</Button><Button>Box a note</Button><Button variant="quiet">Skip</Button><Tag shape="pill" tone="success" dot>ready</Tag><Tag shape="pill" tone="warning" dot>2 open</Tag></Cluster> },
    { state: 'justify between', wide: true, node: <Cluster justify="between"><strong>Atlas</strong><Button size="sm">Sign out</Button></Cluster> },
  ],
  Grid: [
    { state: 'spans: 8 + 4 from expanded, stacked on compact', wide: true, node: <Grid><GridItem span={{ compact: 4, medium: 8, expanded: 8 }}><DemoBox label="8" /></GridItem><GridItem span={{ compact: 4, medium: 8, expanded: 4 }}><DemoBox label="4" /></GridItem></Grid> },
    { state: 'auto-fit, minItemWidth sm', wide: true, node: <Grid minItemWidth="sm"><GridItem><DemoBox label="A" /></GridItem><GridItem><DemoBox label="B" /></GridItem><GridItem><DemoBox label="C" /></GridItem><GridItem><DemoBox label="D" /></GridItem></Grid> },
  ],
  Container: [{ state: 'text width', wide: true, node: <Container width="text" gutters={false}><DemoBox label="A readable measure for running text" /></Container> }],
  Split: [
    { state: 'side end, md', wide: true, node: <Split side={<DemoBox label="Side" />}><DemoBox label="Main" /></Split> },
    {
      state: 'sideSticky with a sideAction: side by side the side sticks to the top as the page scrolls, the action above the part that scrolls',
      wide: true,
      node: (
        <Split sideSticky sideAction={<Button variant="primary">Send for sign-off</Button>} side={<DemoBox label="Before you send: the side's own content" />} sideAs="aside" sideLabel="Sign-off" testId="catalog.sticky-split">
          <DemoBox label="Main: the page" />
        </Split>
      ),
    },
  ],
  AppShell: [
    { state: 'at 360 px: stacked, tab bar at the bottom (the Layout page shows the wide layouts)', wide: true, node: <ShellFrame narrow title="AppShell demo at 360 px" /> },
    { state: 'actionBar at 360 px: the page action on the tab bar (the Split stacked, so the bar holds it)', wide: true, node: <ShellFrame narrow actions="split" title="AppShell demo at 360 px with an action bar" /> },
    { state: 'actionBar at the card width with a sticky Split: pinned side by side, the side holds the action and the shell renders no bar', wide: true, node: <ShellFrame actions="split" title="AppShell demo with a sticky Split side holding the page action" /> },
    { state: 'actionBar with no sticky Split: the bar at the bottom edge at every width', wide: true, node: <ShellFrame actions="bar" title="AppShell demo with an action bar and no sticky Split" /> },
  ],
  Widget: [
    { state: 'ready', node: <Widget title="Open tasks" sub="4"><p className="demo-text">4 tasks need a review.</p></Widget> },
    { state: 'loading', node: <Widget title="Open tasks" state="loading" /> },
    { state: 'empty', node: <Widget title="Inbox" state="empty" emptyText="Messages from your team show here." /> },
    { state: 'error', node: <Widget title="Numbers" state="error" error={{ reason: 'The stats service did not answer.', traceId: 'a1b2c3', onRetry: () => undefined }} /> },
  ],
  WidgetGrid: [
    { state: 'static (not editing)', wide: true, node: <MiniWidgetGrid editing={false} /> },
    { state: 'editing: handle (wide grids), Arrange menu, Remove; Add, Undo, Reset, Done in the full page', wide: true, node: <MiniWidgetGrid editing /> },
  ],
}
