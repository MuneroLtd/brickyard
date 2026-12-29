// The stress page (?page=stress; add &dir=rtl for Arabic, right to left, and &only=menu,dialog for those components
// alone): every component with content that breaks
// layouts — a very long unbroken word, long German compounds, numbers with many digits, Arabic, and empty values.
// tests/visual runs its clipping, overflow, focus-ring, overlap and target checks on it in every theme, scheme,
// width and engine. Overlays sit in [data-overlay-demo] so the suite can open them; nothing here is example usage.
// Components marked data-stress-twin="<key>" appear twice, inside Prose and on their own: the suite checks the two
// draw alike, so Prose never restyles a component inside it.
import { type ReactNode, useId, useState } from 'react'
import { ActionReview } from '@munero/brickyard/ActionReview'
import { AccessGrant } from '@munero/brickyard/AccessGrant'
import { ActivityTrail } from '@munero/brickyard/ActivityTrail'
import { RunView } from '@munero/brickyard/RunView'
import { ChangeSet } from '@munero/brickyard/ChangeSet'
import { AppNav } from '@munero/brickyard/AppNav'
import { Breadcrumbs } from '@munero/brickyard/Breadcrumbs'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { CommandPalette } from '@munero/brickyard/CommandPalette'
import { DateTimeField } from '@munero/brickyard/DateTimeField'
import { Disclosure, DisclosureGroup } from '@munero/brickyard/Disclosure'
import { Checkbox, CheckboxGroup } from '@munero/brickyard/Checkbox'
import { Cluster } from '@munero/brickyard/Cluster'
import { Container } from '@munero/brickyard/Container'
import { CopyButton } from '@munero/brickyard/CopyButton'
import { Dialog, DialogActions, DialogBody } from '@munero/brickyard/Dialog'
import { Drawer, DrawerTrigger } from '@munero/brickyard/Drawer'
import { FieldGroup } from '@munero/brickyard/FieldGroup'
import { EmptyState, LoadFailure } from '@munero/brickyard/EmptyState'
import { FileField } from '@munero/brickyard/FileField'
import { FilterBar } from '@munero/brickyard/FilterBar'
import { Form } from '@munero/brickyard/Form'
import { Grid, GridItem } from '@munero/brickyard/Grid'
import { IconButton } from '@munero/brickyard/IconButton'
import { InlineEdit } from '@munero/brickyard/InlineEdit'
import { Kbd } from '@munero/brickyard/Kbd'
import { Code } from '@munero/brickyard/Code'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { Link } from '@munero/brickyard/Link'
import { Menu } from '@munero/brickyard/Menu'
import { LoadMore } from '@munero/brickyard/LoadMore'
import { LogView } from '@munero/brickyard/LogView'
import { Meter } from '@munero/brickyard/Meter'
import { Notice } from '@munero/brickyard/Notice'
import { NumberField } from '@munero/brickyard/NumberField'
import { SaveBar } from '@munero/brickyard/SaveBar'
import { ScheduleField } from '@munero/brickyard/ScheduleField'
import { Slider } from '@munero/brickyard/Slider'
import { DataTable } from '@munero/brickyard/DataTable'
import { PageHeader } from '@munero/brickyard/PageHeader'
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
import { Split } from '@munero/brickyard/Split'
import { Stack } from '@munero/brickyard/Stack'
import { StatusLine } from '@munero/brickyard/StatusLine'
import { Switch } from '@munero/brickyard/Switch'
import { Table } from '@munero/brickyard/Table'
import { Tabs } from '@munero/brickyard/Tabs'
import { ToggleGroup } from '@munero/brickyard/ToggleGroup'
import { Tag } from '@munero/brickyard/Tag'
import { TagGroup } from '@munero/brickyard/TagGroup'
import { TagInput } from '@munero/brickyard/TagInput'
import { TextField } from '@munero/brickyard/TextField'
import { createToasts, ToastRegion } from '@munero/brickyard/Toast'
import { Tooltip } from '@munero/brickyard/Tooltip'
import { TypedConfirm } from '@munero/brickyard/TypedConfirm'
import { Tree } from '@munero/brickyard/Tree'
import { DiffView } from '@munero/brickyard/DiffView'
import { JsonView } from '@munero/brickyard/JsonView'
import { Widget } from '@munero/brickyard/Widget'
import { Icon } from '@munero/brickyard/Icon'
import { AppBar } from '@munero/brickyard/AppBar'
import { Figure } from '@munero/brickyard/Figure'
import { Compare } from '@munero/brickyard/Compare'
import { MediaTile } from '@munero/brickyard/MediaTile'
import { Prose } from '@munero/brickyard/Prose'
import { Theme } from '@munero/brickyard/Theme'
import { keyedTid } from '@munero/brickyard/testing'
import { LANDSCAPE, MARK } from './media'

/** One kind of stress content. `empty` marks the case where every optional value is left out or null. */
interface Texts {
  readonly kind: string
  readonly label: string
  readonly title: string
  readonly word: string
  readonly sentence: string
  readonly value: string
  readonly number: string
  readonly empty: boolean
}

const LONG = 'Supercalifragilisticexpialidocious_prj_7f2a9c1e4b5d6a7f8e9d0c1b2a3f4e5d6c7b'

const LTR: readonly Texts[] = [
  { kind: 'long unbroken word', label: `Save ${LONG}`, title: `Report ${LONG}`, word: LONG, sentence: `Open ${LONG} to leave notes on the release.`, value: LONG, number: '1234567890123456789', empty: false },
  {
    kind: 'German',
    label: 'Datenschutzgrundverordnungsbestimmungen speichern',
    title: 'Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung',
    word: 'Rechtsschutzversicherungsgesellschaften',
    sentence: 'Die Kraftfahrzeug-Haftpflichtversicherungsbedingungen wurden für alle Projektbeteiligten aktualisiert.',
    value: 'Donaudampfschifffahrtsgesellschaftskapitän',
    number: '9.876.543.210,99 €',
    empty: false,
  },
  {
    kind: 'many digits',
    label: 'Export 123456789012345678 rows',
    title: 'Invoice 000012345678901234567890',
    word: '12345678901234567890123456789012',
    sentence: 'Total 98,765,432,109,876.54 across 1,234,567,890 records.',
    value: '98,765,432,109,876.54',
    number: '123456789012345678901234567890',
    empty: false,
  },
  { kind: 'empty values', label: 'Save', title: 'Untitled', word: 'x', sentence: '', value: '', number: '', empty: true },
]

const RTL: readonly Texts[] = [
  { kind: 'Arabic', label: 'حفظ الملاحظة', title: 'مراجعة الإصدار الثالث', word: 'والمستشفيات', sentence: 'افتح المراجعة لترك ملاحظات على الإصدار.', value: 'سام', number: '١٢٣٤٥٦٧٨٩٠', empty: false },
  {
    kind: 'Arabic, long',
    label: 'حفظ جميع الملاحظات المفتوحة والمغلقة للمراجعة النهائية قبل النشر',
    title: 'تقرير المراجعة النهائية للإصدار الربيعي لمشروع الأطلس مع جميع الملاحظات',
    word: 'فأسقيناكموهاوالمستشفياتالمتخصصةبالأمراضالمزمنةوالمستعصية',
    sentence: 'تم تحديث شروط التأمين الإلزامي على المركبات لجميع المشاركين في المشروع، ويجب مراجعتها قبل نهاية الشهر.',
    value: 'فأسقيناكموهاوالمستشفياتالمتخصصة',
    number: '٩٨٧٬٦٥٤٬٣٢١٬٠٩٨٫٧٦',
    empty: false,
  },
  {
    kind: 'Arabic with numbers and code',
    label: 'تصدير 123456789012345678 صفًا',
    title: 'الفاتورة 000012345678901234567890',
    word: 'prj_7f2a9c1e4b5d6a7f8e9d0c1b2a3f',
    sentence: 'المجموع 98,765,432,109,876.54 في 1,234,567,890 سجلًا (prj_7f2a9c1e4b5d).',
    value: '98,765,432,109,876.54',
    number: '123456789012345678901234567890',
    empty: false,
  },
  { kind: 'empty values', label: 'حفظ', title: 'بلا عنوان', word: 'x', sentence: '', value: '', number: '', empty: true },
]

export const STRESS_RTL = new URLSearchParams(window.location.search).get('dir') === 'rtl'
const KINDS = STRESS_RTL ? RTL : LTR

/** A region Card whose heading names its list, and a Card whose heading names its table (ids unique per kind). */
function StressNamedCards({ t }: { readonly t: Texts }) {
  const id = useId()
  return (
    <>
      <Card title={t.title} region headingId={`${id}-list`} padding="none">
        <RowList labelledBy={`${id}-list`} emptyText="—">
          {t.empty ? null : <Row id="a" href="#stress-card" title={t.word} meta={<span>{t.number}</span>} />}
        </RowList>
      </Card>
      <Card title={t.label} headingId={`${id}-table`} padding="none">
        <Table
          labelledBy={`${id}-table`}
          rowKey={(r: { id: string }) => r.id}
          rows={t.empty ? [] : [{ id: '1' }]}
          isBusy={t.empty}
          loadingText={t.label}
          columns={[
            { key: 'name', header: t.word, isRowHeader: true, cell: () => t.title },
            { key: 'n', header: t.number || '#', numeric: true, cell: () => t.number },
          ]}
        />
      </Card>
    </>
  )
}

function OverlayDemo({ children }: { readonly children: ReactNode }) {
  return <div data-overlay-demo="">{children}</div>
}

function StressToast({ t }: { readonly t: Texts }) {
  const [toasts] = useState(createToasts)
  return (
    <OverlayDemo>
      <Button onPress={() => toasts.show({ id: 'stress', title: t.title, text: t.sentence, tone: 'danger', action: { label: t.label, onPress: () => undefined } })}>{t.label}</Button>
      <ToastRegion toasts={toasts} label={t.label} closeLabel={t.word} closeAllLabel={t.label} />
    </OverlayDemo>
  )
}

function StressDialog({ t }: { readonly t: Texts }) {
  const [open, setOpen] = useState(false)
  return (
    <OverlayDemo>
      <Button onPress={() => setOpen(true)}>{t.label}</Button>
      <Dialog title={t.title} isOpen={open} onOpenChange={setOpen}>
        <DialogBody>
          <p>{t.empty ? null : t.sentence}</p>
          <KeyValue items={[{ id: 'v', label: t.word, value: t.empty ? null : t.value }]} />
        </DialogBody>
        <DialogActions>
          <Button onPress={() => setOpen(false)}>{t.word}</Button>
          <Button variant="primary" onPress={() => setOpen(false)}>
            {t.label}
          </Button>
        </DialogActions>
      </Dialog>
    </OverlayDemo>
  )
}

function StressTypedConfirm({ t }: { readonly t: Texts }) {
  const [open, setOpen] = useState(false)
  return (
    <OverlayDemo>
      <Button variant="danger" onPress={() => setOpen(true)}>
        {t.label}
      </Button>
      <Dialog title={t.title} isOpen={open} onOpenChange={setOpen}>
        <TypedConfirm word={t.empty ? 'DELETE' : t.word.slice(0, 24)} actionLabel={t.label} pendingLabel={t.label} pending={false} onConfirm={() => setOpen(false)} onCancel={() => setOpen(false)}>
          <p>{t.empty ? null : t.sentence}</p>
        </TypedConfirm>
      </Dialog>
    </OverlayDemo>
  )
}

const opts = (t: Texts) => [
  { id: 'a', label: t.label, description: t.empty ? undefined : t.sentence },
  { id: 'b', label: t.word },
  { id: 'c', label: t.number || t.label },
]

type Render = (t: Texts) => ReactNode
const navItems = (t: Texts) => [
  { id: 'home', label: t.word, href: '#stress-appnav', icon: <Icon name="home" /> },
  { id: 'projects', label: t.label, href: '#stress-appnav', icon: <Icon name="grid" /> },
  { id: 'review', label: t.number || t.label, href: '#stress-appnav', icon: <Icon name="eye" /> },
  { id: 'brand', label: t.title, href: '#stress-appnav', icon: <Icon name="palette" /> },
  { id: 'stats', label: t.value || t.label, href: '#stress-appnav', icon: <Icon name="chart" /> },
  { id: 'settings', label: t.word, href: '#stress-appnav', icon: <Icon name="settings" /> },
]
const Box = ({ label }: { readonly label: string }) => <div className="demo-box">{label}</div>

/** A primary Button link, a RowList, a Code in a sentence and a Table: rendered inside Prose and again outside it, to compare. */
function ProseTwins({ t }: { readonly t: Texts }) {
  return (
    <>
      <div data-stress-twin="button">
        <Button href="#stress-prose" variant="primary">
          {t.label}
        </Button>
      </div>
      <div data-stress-twin="rowlist">
        <RowList label={t.label}>
          <Row id="a" href="#stress-prose" title={t.word} meta={<span>{t.number}</span>} />
          <Row id="b" title={t.title} meta={<span>{t.value}</span>} />
        </RowList>
      </div>
      <div data-stress-twin="code">
        <Code>{t.word}</Code>
      </div>
      <div data-stress-twin="table">
        <Table caption={t.title} rowKey={(r: { id: string }) => r.id} rows={[{ id: '1' }]} columns={[{ key: 'a', header: t.label, isRowHeader: true, cell: () => t.word }, { key: 'b', header: t.number || '#', numeric: true, cell: () => t.number }]} />
      </div>
    </>
  )
}

const STRESS: Record<string, Render> = {
  Button: (t) => (
    <div className="demo-row">
      <Button variant="primary">{t.label}</Button>
      <Button icon={<Icon name="download" />}>{t.word}</Button>
      <Button size="sm" variant="quiet">
        {t.number || t.label}
      </Button>
      <Button fullWidth variant="danger">
        {t.title}
      </Button>
    </div>
  ),
  IconButton: (t) => <IconButton label={t.label} icon={<Icon name="close" />} />,
  CopyButton: (t) => (
    <Stack gap="3">
      <CopyButton value={t.value} label={t.label} showLabel copiedText={t.word} failedText={t.sentence || t.word} />
      <div className="demo-text">
        {t.word} <CopyButton value={t.value} label={t.label} copiedText={t.word} failedText={t.sentence || t.word} />
      </div>
    </Stack>
  ),
  InlineEdit: (t) => (
    <Stack gap="3">
      <InlineEdit label={t.label} defaultValue={t.value} onSave={() => undefined} />
      <InlineEdit label={t.word} defaultValue={t.empty ? '' : t.sentence} multiline onSave={() => undefined} />
    </Stack>
  ),
  Link: (t) => (
    <Stack gap="2">
      {/* the inline variant is for a link in a sentence (2.5.5's inline exception), so it always has one */}
      <p className="demo-text">
        {t.sentence || t.label} <Link href="#stress-link">{t.word}</Link>
      </p>
      <Link href="#stress-link" variant="standalone">
        {t.title}
      </Link>
      <Link href="#stress-link" variant="back">
        {t.label}
      </Link>
    </Stack>
  ),
  Notice: (t) => (
    <Stack gap="2">
      <Notice variant="banner" tone="warning" title={t.title} actions={<Button size="sm">{t.label}</Button>}>
        {t.empty ? null : t.sentence}
      </Notice>
      <Notice tone="danger" showIcon title={t.word}>
        {t.empty ? null : t.value}
      </Notice>
      <Notice variant="inline">{t.sentence || t.label}</Notice>
      <Notice tone="info" title={t.label}>
        <p>{t.sentence || t.word}</p>
        <ul>
          <li>{t.word}</li>
          <li>{t.number || t.label}</li>
        </ul>
      </Notice>
    </Stack>
  ),
  SaveBar: (t) => (
    <Stack gap="3">
      <div>
        <SaveBar unsaved={t.empty ? [] : [t.label, t.word, t.title]} error={t.empty ? undefined : t.sentence} onSave={() => undefined} onDiscard={() => undefined} words={{ save: t.label, discard: t.word }} />
      </div>
      <div>
        <SaveBar unsaved={[t.label]} onSave={() => undefined} onDiscard={() => undefined} />
      </div>
    </Stack>
  ),
  StatusLine: (t) => <StatusLine message={t.empty ? null : t.sentence} />,
  CommandPalette: (t) => (
    <OverlayDemo>
      <CommandPalette
        trigger={<Button>{t.label}</Button>}
        title={t.title}
        actions={[
          { id: 'a', label: t.word, description: t.empty ? undefined : t.sentence },
          { id: 'b', label: t.title, disabledReason: t.sentence || t.word },
          { id: 'c', label: t.label },
        ]}
        onAction={() => undefined}
        closeLabel={t.label}
      />
    </OverlayDemo>
  ),
  Dialog: (t) => <StressDialog t={t} />,
  Drawer: (t) => (
    <OverlayDemo>
      <DrawerTrigger>
        <Button>{t.label}</Button>
        <Drawer title={t.title} actions={<Button variant="primary">{t.label}</Button>}>
          <KeyValue items={[{ id: 'a', label: t.word, value: t.empty ? null : t.value }, { id: 'n', label: t.label, value: t.empty ? null : t.number }]} />
          <p className="demo-text">{t.sentence}</p>
        </Drawer>
      </DrawerTrigger>
    </OverlayDemo>
  ),
  TypedConfirm: (t) => <StressTypedConfirm t={t} />,
  Menu: (t) => (
    <OverlayDemo>
      <Menu
        trigger={<Button iconEnd={<Icon name="chevron-down" size="sm" />}>{t.label}</Button>}
        items={[
          { id: 'a', label: t.word, icon: <Icon name="edit" size="sm" /> },
          { id: 'b', label: t.title, description: t.empty ? undefined : t.sentence },
          { id: 'c', label: t.label, disabledReason: t.sentence || t.word },
        ]}
        sections={[{ id: 'more', title: t.title, items: [{ id: 'd', label: t.value || t.word, tone: 'danger' }] }]}
      />
    </OverlayDemo>
  ),
  Popover: (t) => (
    <OverlayDemo>
      <Popover trigger={<Button icon={<Icon name="user" />}>{t.label}</Button>} title={t.title}>
        <PopoverSection>
          <p className="demo-text">{t.sentence}</p>
        </PopoverSection>
        <PopoverSection>
          <Button variant="quiet">{t.word}</Button>
        </PopoverSection>
      </Popover>
    </OverlayDemo>
  ),
  Toast: (t) => <StressToast t={t} />,
  Tooltip: (t) => (
    <OverlayDemo>
      <Tooltip trigger={<Button>{t.label}</Button>} text={t.sentence || t.word} />
    </OverlayDemo>
  ),
  Disclosure: (t) => (
    <Stack gap="3">
      <Card title={t.label} padding="none">
        <DisclosureGroup>
          <Disclosure id="a" title={t.title} summary={t.empty ? undefined : t.word}>
            <p className="demo-text">{t.sentence || t.label}</p>
          </Disclosure>
          <Disclosure id="b" title={t.word} summary={t.empty ? undefined : t.value} reason={t.sentence || t.label}>
            <p className="demo-text">{t.label}</p>
          </Disclosure>
        </DisclosureGroup>
      </Card>
      <DisclosureGroup>
        <Disclosure id="a" variant="row" title={t.title} summary={t.empty ? undefined : t.number || t.word}>
          <p className="demo-text">{t.sentence || t.word}</p>
        </Disclosure>
      </DisclosureGroup>
      <Disclosure variant="inline" title={t.label}>
        <p className="demo-text">{t.sentence || t.word}</p>
      </Disclosure>
    </Stack>
  ),
  Card: (t) => (
    <Stack gap="3">
      <Card title={t.title} sub={t.empty ? undefined : t.word} actions={<Button size="sm" variant="quiet">{t.label}</Button>}>
        <p className="demo-text">{t.sentence}</p>
      </Card>
      <StressNamedCards t={t} />
      {/* a status beside the heading: the title wraps first and the status follows it, sub and actions stay at the end */}
      <Card title={t.title} status={<Tag>{t.empty ? 'new' : t.word}</Tag>} sub={t.empty ? undefined : t.number || t.word} actions={<Button size="sm" variant="quiet">{t.label}</Button>}>
        <p className="demo-text">{t.sentence || t.label}</p>
      </Card>
      {/* the whole card is one link: a short title's own box is small, but the pointer target is the card (its ::after) */}
      <Card title="Atlas" status={t.empty ? undefined : <Tag>{t.word}</Tag>} sub={t.empty ? undefined : t.word} href="#stress-card">
        <p className="demo-text">{t.sentence || t.label}</p>
      </Card>
    </Stack>
  ),
  PageHeader: (t) => (
    <Stack gap="4">
      <PageHeader
        title={t.title}
        sub={t.empty ? undefined : t.sentence}
        back={{ href: '#stress-pageheader', label: t.word }}
        actions={
          <>
            <Button>{t.word}</Button>
            <Button variant="primary">{t.label}</Button>
          </>
        }
        tags={t.empty ? undefined : <Tag tone="success">{t.value}</Tag>}
      />
      {/* size display: the largest type in Brickyard, with a long title and a long word, wraps inside the frame */}
      <PageHeader size="display" title={t.empty ? t.title : t.title + ' ' + t.word} actions={<Button variant="primary">{t.label}</Button>} />
      {/* narrowTitle label: under 37.5rem the title in the label role, a long title and a long word wrap in full, nothing cut */}
      <PageHeader narrowTitle="label" title={t.empty ? t.title : t.title + ' ' + t.word} sub={t.empty ? undefined : t.sentence} actions={<Button variant="primary">{t.label}</Button>} />
    </Stack>
  ),
  KeyValue: (t) => (
    <Stack gap="3">
      <KeyValue items={[{ id: 'a', label: t.word, value: t.empty ? null : t.value }, { id: 'b', label: t.label, value: t.empty ? null : t.number }, { id: 'c', label: t.title, value: t.empty ? null : t.sentence }]} />
      <KeyValue layout="rows" items={[{ id: 'a', label: t.word, value: t.empty ? null : t.value }, { id: 'b', label: t.label, value: t.empty ? null : t.number }]} />
      {/* under 22rem at every page width: the label goes over the value */}
      <div className="stress-narrow">
        <KeyValue layout="rows" items={[{ id: 'a', label: t.label, value: t.empty ? null : t.sentence }, { id: 'b', label: t.word, value: t.empty ? null : t.number }]} />
      </div>
      {/* figure: large values wrap inside their column at every column count (2, 3 and 4) */}
      <KeyValue size="figure" items={[{ id: 'a', label: t.word, value: t.empty ? null : t.number }, { id: 'b', label: t.label, value: t.empty ? null : t.value }, { id: 'c', label: t.title, value: t.empty ? null : t.number }, { id: 'd', label: t.word, value: t.empty ? null : t.word }]} />
      <KeyValue size="figure" items={[{ id: 'a', label: t.title, value: t.empty ? null : t.value }, { id: 'b', label: t.word, value: t.empty ? null : t.number }, { id: 'c', label: t.label, value: t.empty ? null : t.word }]} />
      <div className="stress-narrow">
        <KeyValue size="figure" items={[{ id: 'a', label: t.label, value: t.empty ? null : t.number }, { id: 'b', label: t.word, value: t.empty ? null : t.value }]} />
      </div>
      {/* short real-world figures in boxes just under, at and over the 2-column width: a figure such as £18,420 must
          never break between its digits (figures.spec.ts checks each one renders on one line) */}
      {['stress-w19', 'stress-w20', 'stress-w22'].map((box) => (
        <div key={box} className={box}>
          <KeyValue size="figure" items={[{ id: 'revenue', label: 'Revenue', value: '£18,420' }, { id: 'visitors', label: 'Visitors', value: '1,284' }, { id: 'orders', label: 'Orders', value: '612' }, { id: 'signups', label: 'Sign-ups', value: '37' }]} testId="stress.figures" />
        </div>
      ))}
      {/* columns={4}: four columns once the list is 62.5rem wide (the page at 1440 px), long values wrapping inside their
          column, and never more columns than items (keyvalue-columns.spec.ts counts them) */}
      <KeyValue columns={4} items={[{ id: 'a', label: t.word, value: t.empty ? null : t.value }, { id: 'b', label: t.label, value: t.empty ? null : t.number }, { id: 'c', label: t.title, value: t.empty ? null : t.sentence }, { id: 'd', label: t.word, value: t.empty ? null : t.word }, { id: 'e', label: t.label, value: t.empty ? null : t.number }]} testId="stress.facts-four" />
      <KeyValue columns={4} items={[{ id: 'a', label: t.word, value: t.empty ? null : t.value }, { id: 'b', label: t.label, value: t.empty ? null : t.number }, { id: 'c', label: t.title, value: t.empty ? null : t.sentence }]} testId="stress.facts-three" />
      {/* in a flush Widget: figures, rows and a default KeyValue share one inset */}
      <Widget title={t.title} flush>
        <KeyValue size="figure" items={[{ id: 'a', label: t.word, value: t.empty ? null : t.number }, { id: 'b', label: t.label, value: t.empty ? null : t.value }, { id: 'c', label: t.title, value: t.empty ? null : t.word }]} />
        <RowList label={t.label}>
          <Row id="a" href="#stress-keyvalue" title={t.title} meta={t.empty ? undefined : t.sentence} end={<Tag tone="warning">{t.number || t.word}</Tag>} />
        </RowList>
        <KeyValue items={[{ id: 'a', label: t.word, value: t.empty ? null : t.value }]} />
      </Widget>
    </Stack>
  ),
  LogView: (t) => (
    <LogView
      label={`${t.label} log`}
      lines={[
        { id: 1, time: t.number || undefined, level: 'error', text: t.word },
        { id: 2, time: t.word, level: 'warning', text: t.sentence },
        { id: 3, text: t.title },
      ]}
      isStreaming
      actions={<Button>{t.label}</Button>}
      words={{ following: t.title, pause: t.word, warning: t.word }}
    />
  ),
  LoadMore: (t) => (
    <Stack gap="3">
      <LoadMore label={t.label} />
      <LoadMore label={t.label} isBusy busyText={t.title} error={<LoadFailure title={t.title} traceId={t.word}>{t.empty ? undefined : t.sentence}</LoadFailure>} />
      <LoadMore label={t.label} hasMore={false} endText={t.sentence || t.label} />
      <LoadMore label={t.label} href="#stress-loadmore" />
    </Stack>
  ),
  RowList: (t) => (
    <div className="stress-surface">
      {t.empty ? (
        <Stack gap="2">
          <RowList emptyText="—" />
          <RowList isBusy loadingText={t.label} />
        </Stack>
      ) : (
        <RowList label={t.label}>
          <Row id="e" href="#stress-rowlist" title={t.title} meta={<span>{t.number}</span>} time={t.value} end={<Tag tone="danger">{t.word}</Tag>}>{t.sentence}</Row>
          <Row id="a" title={t.title} meta={<><Tag tone="warning">{t.word}</Tag><span>{t.number}</span></>} actions={<Button size="sm" variant="quiet">{t.label}</Button>} />
          <Row id="b" href="#stress-rowlist" title={t.word} meta={<span>{t.value}</span>} />
          <Row id="c" time={t.number}>{t.sentence}</Row>
          <Row id="d" title={t.label} meta={<span>{t.number}</span>} actions={<><Button size="sm">{t.word}</Button><Button size="sm" variant="quiet">{t.title}</Button></>} />
          <Row id="e" href="#stress-rowlist" title={t.title} meta={<span>{t.number}</span>} lineClamp={2}>
            {t.sentence} {t.word} {t.sentence} {t.value} {t.sentence}
          </Row>
        </RowList>
      )}
    </div>
  ),
  DataTable: (t) => (
    <div className="stress-surface">
      <DataTable
        caption={t.title}
        columns={[
          { key: 'name', header: t.label, isSortable: true },
          { key: 'n', header: t.number || '#', isSortable: true, numeric: true },
        ]}
        rows={t.empty ? [] : [{ id: '1', label: t.label, cells: { name: t.word, n: t.number } }, { id: '2', label: t.title, cells: { name: t.title, n: t.number }, isDisabled: true, disabledReason: t.title }]}
        emptyText="—"
        defaultSort={{ column: 'name', direction: 'ascending' }}
        selectionMode="multiple"
        defaultSelectedKeys={['1']}
        selectionActions={<Button size="sm">{t.label}</Button>}
        words={{ selected: t.label, selectAll: t.word }}
        narrowLayout="stack"
      />
    </div>
  ),
  Table: (t) => (
    <div className="stress-surface">
      <Table
        caption={t.title}
        rowKey={(r: { id: string }) => r.id}
        rows={t.empty ? [] : [{ id: '1' }, { id: '2' }]}
        emptyText="—"
        columns={[
          { key: 'name', header: t.label, isRowHeader: true, cell: () => t.word },
          { key: 'status', header: t.title, cell: () => <Tag tone="info">{t.value}</Tag> },
          { key: 'n', header: t.number || '#', numeric: true, cell: () => t.number },
        ]}
      />
    </div>
  ),
  Tag: (t) => (
    <div className="demo-row">
      <Tag>{t.word}</Tag>
      <Tag tone="success">{t.label}</Tag>
      <Tag shape="pill" tone="warning" dot>
        {t.title}
      </Tag>
      {t.number ? <Tag pattern="hatched">{t.number}</Tag> : null}
    </div>
  ),
  TagInput: (t) => (
    <Stack gap="3">
      <TagInput label={t.title} description={t.empty ? undefined : t.sentence} defaultValue={[t.word, t.number || t.label, t.sentence || t.title]} />
      <TagInput label={t.title} defaultValue={[t.word]} isInvalid errorMessage={t.sentence || t.label} />
      <TagInput label={t.title} defaultValue={[t.word, t.label]} isReadOnly />
    </Stack>
  ),
  TagGroup: (t) => (
    <Stack gap="3">
      <TagGroup label={t.title} items={t.empty ? [] : [{ id: 'a', label: t.word }, { id: 'b', label: t.label }, { id: 'c', label: t.number }]} onRemove={() => undefined} emptyText="—" />
      {/* static (no onRemove): each tag is still a row a press focuses, so it must reach 44 x 44 too, a two-letter one included */}
      <TagGroup label={t.label} items={t.empty ? [] : [{ id: 'a', label: t.word }, { id: 'b', label: t.word.slice(0, 2) }]} emptyText="—" />
    </Stack>
  ),
  Kbd: (t) => (
    <p className="demo-text">
      {t.sentence} <Kbd keys={['Ctrl', 'Shift', t.word.slice(0, 18)]} />
    </p>
  ),
  Code: (t) => (
    <Stack gap="3">
      <p className="demo-text">
        {t.sentence} <Code>{t.word}</Code> {t.value ? <Code>{t.value}</Code> : null}
      </p>
      {/* inside text smaller than body text, where 0.9em of it would fall under the smallest size Brickyard sets */}
      <Notice tone="warning" title={t.title}>
        {t.sentence || t.label} <Code>{t.word}</Code>
      </Notice>
      <Notice variant="inline">
        {t.label} <Code>{t.value || t.word}</Code>
      </Notice>
      <div className="stress-surface">
        <RowList label={t.label}>
          <Row id="a" href="#stress-code" title={t.title} meta={<span><Code>{t.word}</Code></span>}>
            {t.sentence || t.label} <Code>{t.value || t.word}</Code>
          </Row>
          <Row id="b" time={t.number}>
            {t.sentence || t.label} <Code>{t.word}</Code>
          </Row>
        </RowList>
      </div>
      <KeyValue items={[{ id: 'a', label: <Code>{t.word}</Code>, value: <Code>{t.value || t.word}</Code> }, { id: 'b', label: t.label, value: t.empty ? null : <Code>{t.number}</Code> }]} />
      <KeyValue layout="rows" items={[{ id: 'a', label: <Code>{t.word}</Code>, value: <Code>{t.value || t.word}</Code> }]} />
    </Stack>
  ),
  ActionReview: (t) => (
    <Stack gap="3">
      <ActionReview
        action={t.title}
        target={t.value || t.word}
        effects={t.empty ? [] : [t.sentence, t.word, t.number]}
        reversibility="unknown"
        requestedBy={t.empty ? undefined : t.word}
        statusDetail={t.empty ? undefined : t.sentence}
        error={t.empty ? undefined : t.sentence}
        approveLabel={t.label}
        rejectLabel={t.word}
        onApprove={() => undefined}
        onReject={() => undefined}
      />
      <ActionReview action={t.word} target={t.label} effects={[t.title]} reversibility="undoable" status="approved" statusDetail={t.word} onApprove={() => undefined} onReject={() => undefined} />
    </Stack>
  ),
  AccessGrant: (t) => (
    <AccessGrant
      requestedBy={{ kind: 'agent', name: t.word, onBehalfOf: t.label }}
      reason={t.sentence}
      permissions={[
        { id: 'a', label: t.title, target: t.value || t.word, risk: { level: 'high', reason: t.sentence || t.word } },
        { id: 'b', label: t.word, target: t.label, risk: { level: 'unknown' }, description: t.sentence },
      ]}
      periods={[
        { id: 'a', label: t.label },
        { id: 'b', label: t.word, isOpenEnded: true },
      ]}
      timeZone="America/Argentina/Buenos_Aires"
      revokeEffect={t.sentence}
      statusDetail={t.sentence}
      error={{ choice: 'grant', reason: t.sentence || t.word }}
      onGrant={() => undefined}
      onDeny={() => undefined}
      onRevoke={() => undefined}
    />
  ),
  FilterBar: (t) => (
    <Stack gap="3">
      <FilterBar label={t.title} filters={[{ key: 'a', label: t.label || 'A' }, { key: 'b', label: t.word || 'B' }]} defaultValue={t.empty ? {} : { a: [t.word, t.sentence], b: [t.value, t.number] }} resultCount={t.empty ? null : 1234567} isBusy search={<SearchField label={t.label || 'Search'} variant="toolbar" />}>
        {() => <TextField name="a" label={t.label || 'A'} />}
      </FilterBar>
      <FilterBar label={t.label || 'Filters'} filters={[{ key: 'a', label: t.word || 'A' }]} defaultValue={t.empty ? {} : { a: [t.word] }} resultCount={0} words={t.empty ? {} : { openWithCount: t.label, clear: t.label, noResults: t.sentence }}>
        {() => <TextField name="a" label={t.word || 'A'} />}
      </FilterBar>
    </Stack>
  ),
  ActivityTrail: (t) => (
    <ActivityTrail
      label={t.label}
      timeZone="America/Argentina/Buenos_Aires"
      events={[
        { id: 'a', at: '2026-12-26T14:02:00Z', actor: { kind: 'agent', name: t.word, onBehalfOf: t.label }, action: t.title, target: t.value || t.word, details: t.empty ? undefined : t.sentence, undo: { status: 'failed', reason: t.sentence || t.word, canRetry: true } },
        { id: 'b', at: '2026-12-25T14:02:00Z', actor: { kind: 'system', name: t.label }, action: t.word, target: t.title, undone: { by: { kind: 'human', name: t.word }, at: '2026-12-26T14:02:00Z' } },
      ]}
      onUndo={() => undefined}
    />
  ),
  RunView: (t) => (
    <RunView
      name={t.title}
      status="running"
      statusDetail={t.sentence}
      timeZone="America/Argentina/Buenos_Aires"
      startedBy={{ kind: 'agent', name: t.word, onBehalfOf: t.label }}
      startedAt="2026-12-26T14:02:00Z"
      cost={t.value}
      costLimit={t.word}
      error={{ choice: 'stop', reason: t.sentence || t.word }}
      onPause={() => undefined}
      onStop={() => undefined}
      words={{ stop: t.word, pause: t.label }}
    >
      {t.empty ? null : <p>{t.sentence}</p>}
    </RunView>
  ),
  ChangeSet: (t) => (
    <ChangeSet
      label={t.label}
      ifOneFails="unknown"
      error={t.empty ? undefined : t.sentence}
      changes={[
        { id: 'a', revision: '1', title: t.title, target: t.value || t.word, effects: t.empty ? [] : [t.sentence, t.word, t.number], reversibility: 'unknown', risk: { level: 'high', reason: t.sentence || t.word }, requestedBy: { kind: 'agent', name: t.word, onBehalfOf: t.label } },
        { id: 'b', revision: '1', title: t.word, target: t.label, effects: [t.title], reversibility: 'undoable', risk: { level: 'standard' }, dependsOn: ['a'] },
        { id: 'c', revision: '1', title: t.label, target: t.word, effects: [t.number], reversibility: 'permanent', risk: { level: 'unknown' }, status: 'failed', statusDetail: t.sentence || t.word },
      ]}
      onSend={() => undefined}
      onRetry={() => undefined}
    />
  ),
  FieldGroup: (t) => (
    <Stack gap="3">
      <FieldGroup label={t.title} description={t.empty ? undefined : t.sentence} errorMessage={t.sentence || t.label}>
        <TextField label={t.label} defaultValue={t.value} />
        <TextField label={t.word} width="s" defaultValue={t.number} />
      </FieldGroup>
      <FieldGroup label={t.word} layout="row">
        <TextField label={t.label} width="s" defaultValue={t.number} />
        <TextField label={t.word} width="xs" defaultValue={t.value} isInvalid errorMessage={t.word} />
        <NumberField label={t.title} unit={t.empty ? undefined : t.word} />
      </FieldGroup>
    </Stack>
  ),
  FileField: (t) => (
    <Stack gap="3">
      <FileField label={t.title} description={t.empty ? undefined : t.sentence} accept={['.pdf', 'image/*']} maxSizeBytes={5242880} files={[{ id: 'a', name: t.word, sizeBytes: 1468006, progress: 40 }, { id: 'b', name: t.title, sizeBytes: 0, error: t.sentence || t.label }]} />
      <FileField label={t.title} isInvalid errorMessage={t.sentence || t.label} />
    </Stack>
  ),
  Form: (t) => (
    <div data-press-demo="">
      <Form onSubmit={() => undefined} summaryTitle={t.title}>
        <TextField name="a" label={t.label} isRequired errorMessage={t.sentence || t.label} />
        <div>
          <Button type="submit" variant="primary">
            {t.word}
          </Button>
        </div>
      </Form>
    </div>
  ),
  TextField: (t) => (
    <Stack gap="3">
      <TextField label={t.title} description={t.empty ? undefined : t.sentence} defaultValue={t.value} />
      <TextField label={t.word} variant="mono" width="s" markOptional defaultValue={t.number} />
      <TextField label={t.label} isInvalid errorMessage={t.sentence || t.label} defaultValue={t.word} />
      <TextField label={t.label} multiline rows={2} defaultValue={t.sentence} />
      {/* compact density: field text must still be at least 16 px (a smaller size makes iOS zoom the page) */}
      <Theme density="compact" surface={false}>
        <Stack gap="2">
          <TextField label={t.word} defaultValue={t.value} />
          <SearchField label={t.label} variant="toolbar" defaultValue={t.number} />
          <NumberField label={t.title} unit={t.word.slice(0, 12)} />
        </Stack>
      </Theme>
    </Stack>
  ),
  NumberField: (t) => <NumberField label={t.title} unit={t.word.slice(0, 30)} description={t.empty ? undefined : t.sentence} errorMessage={t.label} />,
  Slider: (t) => (
    <Stack gap="3">
      <Slider label={t.title} unit={t.word.slice(0, 12)} minValue={-99999} maxValue={0} defaultValue={-88888} />
      <Slider label={t.label} unit={t.empty ? undefined : t.word.slice(0, 30)} minValue={0} maxValue={1000} step={0.5} fractionDigits={2} defaultValue={512.5} isDisabled />
    </Stack>
  ),
  SearchField: (t) => (
    <Stack gap="3">
      <SearchField label={t.title} placeholder={t.word} defaultValue={t.value} />
      <SearchField label={t.label} variant="toolbar" placeholder={t.label} defaultValue={t.number} />
    </Stack>
  ),
  DateTimeField: (t) => (
    <Stack gap="3">
      <DateTimeField label={t.title} timeZone="America/Argentina/Buenos_Aires" description={t.empty ? undefined : t.sentence} defaultValue={t.empty ? null : '2027-01-02T12:00:00Z'} words={{ open: t.label }} />
      <DateTimeField label={t.label} timeZone="Europe/London" granularity="day" isInvalid errorMessage={t.sentence || t.label} defaultValue="2027-01-02" />
      <DateTimeField label={t.word} timeZone="Europe/London" isReadOnly defaultValue="2027-07-02T12:00:00Z" words={t.empty ? {} : { zone: t.sentence }} />
    </Stack>
  ),
  ScheduleField: (t) => (
    <Stack gap="4">
      <ScheduleField label={t.title} timeZone="America/Argentina/Buenos_Aires" description={t.empty ? undefined : t.sentence} errorMessage={t.empty ? undefined : t.sentence} defaultValue={t.empty ? null : { repeats: 'week', days: ['mon', 'wed'], time: '09:00' }} words={{ repeats: t.label, everyWeek: t.label, days: t.word }} />
      <ScheduleField label={t.label} timeZone="Europe/London" defaultValue={{ repeats: 'month', day: 'last', time: '01:30' }} words={{ lastDay: t.word, time: t.word, nextRuns: t.label }} />
    </Stack>
  ),
  SecretField: (t) => (
    <Stack gap="3">
      <SecretField label={t.title} purpose="current-password" description={t.empty ? undefined : t.sentence} defaultValue={t.value} revealLabel={t.label} />
      <SecretField label={t.label} purpose="new-password" width="m" isInvalid errorMessage={t.sentence || t.label} defaultValue={t.word} />
      <SecretField label={t.word} purpose="secret" markOptional defaultValue={t.number} />
    </Stack>
  ),
  Combobox: (t) => (
    <Stack gap="3">
      <OverlayDemo>
        <Combobox label={t.title} options={opts(t)} defaultValue={t.empty ? undefined : 'b'} description={t.empty ? undefined : t.sentence} />
      </OverlayDemo>
      <Combobox label={t.title} options={opts(t)} isInvalid errorMessage={t.sentence || t.label} error={<LoadFailure title={t.title} onRetry={() => undefined} />} />
    </Stack>
  ),
  Select: (t) => (
    <OverlayDemo>
      <Select label={t.title} options={opts(t)} defaultValue={t.empty ? undefined : 'b'} description={t.empty ? undefined : t.sentence} />
    </OverlayDemo>
  ),
  Checkbox: (t) => (
    <Stack gap="3">
      <Checkbox description={t.empty ? undefined : t.sentence}>{t.label}</Checkbox>
      <Checkbox isInvalid errorMessage={t.sentence || t.label}>
        {t.word}
      </Checkbox>
      <CheckboxGroup label={t.title} options={[{ value: 'a', label: t.word }, { value: 'b', label: t.number || t.label, description: t.empty ? undefined : t.sentence }]} />
    </Stack>
  ),
  RadioGroup: (t) => (
    <Stack gap="3">
      <RadioGroup label={t.title} variant="segmented" options={[{ value: 'a', label: t.word }, { value: 'b', label: t.number || t.label }, { value: 'c', label: t.label }]} defaultValue="a" />
      <RadioGroup label={t.label} options={[{ value: 'a', label: t.word, description: t.empty ? undefined : t.sentence }, { value: 'b', label: t.title }]} isInvalid errorMessage={t.sentence || t.label} />
    </Stack>
  ),
  ToggleGroup: (t) => (
    <Stack gap="3">
      <ToggleGroup label={t.title} items={[{ id: 'a', label: t.word }, { id: 'b', label: t.number || t.label, detail: t.empty ? undefined : t.sentence }, { id: 'c', label: t.label, status: t.empty ? undefined : t.value }]} defaultValue="a" />
      <ToggleGroup label={t.label} variant="scroll" items={[{ id: 'a', label: t.word, detail: t.empty ? undefined : t.number }, { id: 'b', label: t.title, status: t.empty ? undefined : t.value }, { id: 'c', label: t.label, detail: t.empty ? undefined : t.sentence }]} defaultValue="b" isPending />
    </Stack>
  ),
  Switch: (t) => (
    <Stack gap="3">
      <Switch description={t.empty ? undefined : t.sentence}>{t.label}</Switch>
      <Switch errorMessage={t.sentence || t.label}>{t.word}</Switch>
      <Switch isDisabled disabledReason={t.sentence || t.label}>
        {t.title}
      </Switch>
    </Stack>
  ),
  Skeleton: (t) => <Skeleton variant="text" lines={3} label={t.label} />,
  EmptyState: (t) => (
    <Stack gap="3">
      <div className="stress-surface">
        <EmptyState title={t.title} action={<Button variant="primary">{t.label}</Button>}>
          {t.empty ? null : t.sentence}
        </EmptyState>
      </div>
      <div className="stress-surface">
        <EmptyState variant="error" title={t.word} traceId={t.empty ? undefined : t.number || t.word} onRetry={() => undefined}>
          {t.empty ? null : t.sentence}
        </EmptyState>
      </div>
    </Stack>
  ),
  Progress: (t) => (
    <Stack gap="3">
      <Progress label={t.title} value={42} valueText={t.empty ? undefined : t.sentence} />
      <Progress label={t.word} value={64} status="stopped" valueText={t.empty ? undefined : t.value} />
    </Stack>
  ),
  Meter: (t) => (
    <Stack gap="3">
      <Meter label={t.title} value={33} maxValue={40} valueText={t.empty ? undefined : t.number} thresholds={{ warning: 30, danger: 38, warningText: t.word }} />
      <Meter label={t.label} value={t.empty ? null : 12} maxValue={40} />
      <Meter label={t.word} value={-12} minValue={-60} maxValue={0} valueText={t.empty ? undefined : t.number} instant />
    </Stack>
  ),
  Tabs: (t) => (
    <Tabs
      label={t.title}
      tabs={[
        { id: 'a', label: t.word, content: <p className="demo-text">{t.sentence}</p> },
        { id: 'b', label: t.label, badge: t.empty ? undefined : 1234567, content: null },
        { id: 'c', label: t.number || t.label, content: null },
      ]}
    />
  ),
  Breadcrumbs: (t) => (
    <Stack gap="3">
      <Breadcrumbs
        label={`${t.label} path`}
        items={[
          { id: 'a', label: t.word, href: '#stress-breadcrumbs' },
          { id: 'b', label: t.title, href: '#stress-breadcrumbs' },
          { id: 'c', label: t.label, href: '#stress-breadcrumbs' },
        ]}
        current={t.value || t.title}
      />
      <Breadcrumbs label={`${t.label} short path`} items={[{ id: 'a', label: t.title, href: '#stress-breadcrumbs' }]} current={t.word} />
    </Stack>
  ),
  Pagination: (t) => (
    <Stack gap="3">
      <Pagination page={1234} pageCount={56789} href="#stress-pagination" label={`${t.label} pages`} words={{ previous: t.word, previousPage: t.word, next: t.label, nextPage: t.label, count: `${t.title} {page} / {pageCount}` }} />
      <Pagination defaultPage={2} pageCount={9} label={`${t.label} short`} />
    </Stack>
  ),
  Tree: (t) => (
    <Tree
      label={`${t.label} tree`}
      items={[
        { id: 'a', label: t.title, description: t.label, children: [{ id: 'b', label: t.word, children: [{ id: 'c', label: t.title, children: [{ id: 'd', label: t.word, disabledReason: t.title }] }] }] },
        { id: 'e', label: t.label, hasChildren: true, loadError: t.title },
      ]}
      defaultExpandedKeys={['a', 'b', 'c', 'e']}
      selectionMode="single"
      defaultSelectedKey="b"
      words={{ retry: t.word }}
    />
  ),
  DiffView: (t) => (
    <DiffView
      label={`${t.label} changes`}
      before={[t.title, t.word, ...Array.from({ length: 20 }, (_, i) => String(i)), t.label].join('\n')}
      after={[t.title + ' ' + t.word, t.word, ...Array.from({ length: 20 }, (_, i) => String(i)), t.number].join('\n')}
      layout="split"
      words={{ linesAdded: t.title, linesRemoved: t.title, showUnchanged: t.title, before: t.word, after: t.word }}
    />
  ),
  JsonView: (t) => <JsonView label={`${t.label} data`} value={{ [t.label || 'a']: t.title, [t.word || 'b']: [t.word, { [t.title || 'c']: t.word }] }} defaultOpenLevels={3} words={{ items: t.title, field: t.word }} />,
  AppNav: (t) => (
    <Stack gap="3">
      <div className="stress-rail">
        <AppNav layout="rail" items={navItems(t).slice(0, 4)} currentId="review" label={`${t.label} rail`} header={<strong className="demo-brand">{t.word}</strong>} />
      </div>
      <OverlayDemo>
        <div className="stress-tabbar">
          <AppNav layout="tabbar" items={navItems(t)} currentId="settings" label={`${t.label} tab bar`} />
        </div>
      </OverlayDemo>
    </Stack>
  ),
  Cluster: (t) => (
    <Cluster gap="2">
      <Button variant="primary">{t.label}</Button>
      <Tag shape="pill" tone="success" dot>
        {t.word}
      </Tag>
    </Cluster>
  ),
  Grid: (t) => (
    <Grid minItemWidth="sm">
      <GridItem>
        <Box label={t.word} />
      </GridItem>
      <GridItem>
        <Box label={t.title} />
      </GridItem>
    </Grid>
  ),
  Container: (t) => (
    <Stack gap="3">
      <Container width="text" gutters={false}>
        <Box label={t.sentence || t.word} />
      </Container>
      {/* in a Stack (a flex column) with content wider than the frame: a code block scrolls inside the measure, the
          Container never grows past the frame */}
      <Container width="text" gutters={false}>
        <Prose>
          <pre>{`const ${t.empty ? 'x' : 'value'} = '${t.value || t.word} ${t.number} ${t.word}'`}</pre>
        </Prose>
      </Container>
      <Container width="text">
        <Prose>
          <pre>{`npm config set @scope:registry https://registry.example.org/api/packages/${t.word}/npm/`}</pre>
        </Prose>
      </Container>
    </Stack>
  ),
  Split: (t) => (
    <Split side={<Box label={t.word} />}>
      <Box label={t.title} />
    </Split>
  ),
  Widget: (t) => (
    <Stack gap="3">
      <Widget title={t.title} sub={t.empty ? undefined : t.number} actions={<Button size="sm" variant="quiet">{t.label}</Button>}>
        <p className="demo-text">{t.sentence}</p>
      </Widget>
      <Widget title={t.word} state="error" error={{ reason: t.sentence || t.label, traceId: t.number || 'x', onRetry: () => undefined }} />
    </Stack>
  ),
  AppBar: (t) => (
    <Stack gap="3">
      <AppBar name={t.word} logo={<img src={MARK} alt="" />} homeHref="#stress-appbar" actions={<Button size="sm">{t.label}</Button>}>
        <Button variant="quiet">{t.title}</Button>
      </AppBar>
      {/* a person's name held to one line, beside another action and a switcher */}
      <AppBar name={t.word} logo={<img src={MARK} alt="" />} homeHref="#stress-appbar" actions={<><Button size="sm">{t.label}</Button><Button size="sm" icon={<Icon name="user" size="sm" />} lineClamp={1}>{t.title}</Button></>}>
        <Button variant="quiet" size="sm" iconEnd={<Icon name="chevron-down" size="sm" />}>{t.label}</Button>
      </AppBar>
      {/* width="text": the row sits in a text column, never narrower than the gutter allows at 320 px */}
      <AppBar name={t.title} logo={<img src={MARK} alt="" />} homeHref="#stress-appbar" width="text" actions={<Button size="sm">{t.label}</Button>}>
        <Link href="#stress-appbar" variant="standalone">{t.word}</Link>
      </AppBar>
      {/* no logo: on a narrow bar the name must stay, or the home link has nothing to show or hit */}
      <AppBar name={t.label} homeHref="#stress-appbar">
        <Button variant="quiet">{t.word}</Button>
      </AppBar>
      {/* the switcher pattern with long names: the name gives way before the kind, both wrap, the chevron stays */}
      <AppBar name={t.label} logo={<img src={MARK} alt="" />} homeHref="#stress-appbar" actions={<Button size="sm" icon={<Icon name="user" />}>{t.word}</Button>}>
        <OverlayDemo>
          <Popover trigger={<Button variant="quiet" icon={<img src={MARK} alt="" />} detail={t.empty ? undefined : t.word} iconEnd={<Icon name="chevron-down" size="sm" />}>{t.title}</Button>} title={t.label}>
            <RowList label={t.label}>
              <Row id="a" href="#stress-appbar" title={t.title} meta={t.empty ? undefined : t.word} end={<Tag tone="warning">{t.number || t.word}</Tag>} isSelected />
              <Row id="b" href="#stress-appbar" title={t.value || t.label} meta={t.empty ? undefined : t.label} />
            </RowList>
            <Link href="#stress-appbar" variant="standalone">{t.label}</Link>
          </Popover>
        </OverlayDemo>
      </AppBar>
      {/* a long name and two actions: the bar wraps, never wider than its frame */}
      <AppBar name={t.title} logo={<img src={MARK} alt="" />} homeHref="#stress-appbar" actions={<><Button size="sm">{t.label}</Button><Button size="sm" variant="primary">{t.word}</Button></>}>
        <Button variant="quiet">{t.value || t.label}</Button>
      </AppBar>
    </Stack>
  ),
  Figure: (t) => (
    <Stack gap="3">
      <Figure src={LANDSCAPE} alt={t.title} caption={t.empty ? undefined : t.sentence} />
      <div className="demo-row">
        <Figure src={MARK} alt={t.word} ratio="auto" ground="checker-light" caption={t.empty ? undefined : t.label} />
        <Figure src={MARK} alt={t.word} ratio="auto" ground="checker-dark" caption={t.empty ? undefined : t.value} />
      </div>
      {/* an embed sized by the app: full width at every page width, its caption wraps */}
      <Figure ratio="auto" mediaHeight={160} caption={t.empty ? undefined : t.sentence}>
        <iframe title={t.title} srcDoc={`<!doctype html><meta name="color-scheme" content="light dark"><p>${t.word}</p>`} />
      </Figure>
      {/* an embed whose page paints its whole canvas (the pattern the Figure README gives): the rounded corners clip it */}
      <Figure ratio="16/9" testId="stress.painted-embed">
        <iframe title={t.label} srcDoc={`<!doctype html><meta name="color-scheme" content="light dark"><style>html{background:#c4122f;color:#fff;font:16px system-ui}</style><p>${t.word}</p>`} />
      </Figure>
    </Stack>
  ),
  Compare: (t) => (
    <Stack gap="3">
      {/* long labels and caption under auto layout: the labels wrap under their frames, the frames stay the same size */}
      <Compare before={{ src: LANDSCAPE, alt: t.title }} after={{ src: MARK, alt: t.word }} beforeLabel={t.title} afterLabel={t.empty ? undefined : t.label} caption={t.empty ? undefined : t.sentence} />
      {/* forced side by side in a narrow box: two small frames, labels still under each, nothing wider than its frame */}
      <div className="stress-narrow">
        <Compare before={{ src: MARK, alt: t.word }} after={{ src: LANDSCAPE, alt: t.label }} beforeLabel={t.word} afterLabel={t.value || t.label} layout="side" ratio="1/1" ground="checker-dark" />
      </div>
    </Stack>
  ),
  MediaTile: (t) => (
    <div className="demo-row">
      <MediaTile title={t.word} meta={t.empty ? undefined : `PNG · ${t.number} × ${t.number}`} preview={{ kind: 'image', src: MARK, alt: t.title, ground: 'checker-light' }} actions={<Button size="sm">{t.label}</Button>} />
      {/* text previews: a long sample and a long type label wrap, never cut off */}
      <div className="stress-narrow">
        <MediaTile title={t.label} meta={t.empty ? undefined : t.number} preview={{ kind: 'font', family: 'serif', sample: `${t.title} ${t.sentence}` }} />
      </div>
      <div className="stress-narrow">
        <MediaTile title={t.title} preview={{ kind: 'file', label: `${t.word} ${t.number}` }} actions={<Button size="sm">{t.label}</Button>} />
      </div>
    </div>
  ),
  Prose: (t) => (
    <Stack gap="3">
      <Prose>
        <h2>{t.title}</h2>
        <p>
          {t.sentence || t.label} <a href="#stress-prose">{t.word}</a> <code>{t.value}</code>
        </p>
        <ul>
          <li>{t.label}</li>
          <li>{t.number}</li>
        </ul>
        <blockquote>{t.sentence || t.label}</blockquote>
        {/* wider than the measure: they scroll, and take focus while they do */}
        <pre>{t.value + ' ' + t.word + ' ' + t.number + ' ' + t.title}</pre>
        <table>
          <thead>
            <tr>
              <th>{t.label}</th>
              <th>{t.title}</th>
              <th>{t.word}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t.value}</td>
              <td>{t.number}</td>
              <td>{t.sentence}</td>
            </tr>
          </tbody>
        </table>
        {/* components inside keep their own look: each has a twin outside Prose below */}
        <ProseTwins t={t} />
      </Prose>
      <ProseTwins t={t} />
    </Stack>
  ),
}

/** The components &only names; without it, every one. */
const ONLY = new URLSearchParams(window.location.search).get('only')?.split(',')
const SHOWN = Object.entries(STRESS).filter(([name]) => !ONLY || ONLY.includes(name.toLowerCase()))

export function StressPage() {
  return (
    <Container testId="stress.page">
      <Stack gap="section">
        <PageHeader
          title={STRESS_RTL ? 'اختبار التحمل' : 'Stress test'}
          sub={STRESS_RTL ? 'العربية، من اليمين إلى اليسار' : 'Every component with content that breaks layouts: a very long unbroken word, German compounds, many digits and empty values.'}
          actions={
            <Link href={STRESS_RTL ? '?page=stress' : '?page=stress&dir=rtl'} variant="standalone" testId="stress.direction">
              {STRESS_RTL ? (
                <span lang="en-GB" dir="ltr">
                  English, left to right
                </span>
              ) : (
                <span lang="ar" dir="rtl">
                  العربية، من اليمين إلى اليسار
                </span>
              )}
            </Link>
          }
        />
        {SHOWN.map(([name, render]) => (
          <section key={name} id={`stress-${name.toLowerCase()}`} className="component" aria-labelledby={`stress-${name.toLowerCase()}-h`} data-testid={keyedTid('stress', name.toLowerCase())}>
            <h2 id={`stress-${name.toLowerCase()}-h`} className="stress-h">
              {name}
            </h2>
            <div className="stage-inner">
              {KINDS.map((t) => (
                <figure key={t.kind} className="cell wide">
                  <figcaption>{t.kind}</figcaption>
                  <div className="cell-body">{render(t)}</div>
                </figure>
              ))}
            </div>
          </section>
        ))}
      </Stack>
    </Container>
  )
}
