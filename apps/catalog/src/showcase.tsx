// Two of the catalogue's showcase pages (the app page and the content site are in sites.tsx): Layout (the primitives and nested themes, live) and Dashboard (a WidgetGrid page
// built from a demo registry, saved in this browser). Example content is brand-neutral (a generic project tool).
import { useLayoutEffect, useState } from 'react'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Cluster } from '@munero/brickyard/Cluster'
import { Container } from '@munero/brickyard/Container'
import { Grid, GridItem } from '@munero/brickyard/Grid'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { Meter } from '@munero/brickyard/Meter'
import { Notice } from '@munero/brickyard/Notice'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Progress } from '@munero/brickyard/Progress'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Split } from '@munero/brickyard/Split'
import { Stack } from '@munero/brickyard/Stack'
import { Tag } from '@munero/brickyard/Tag'
import { Theme } from '@munero/brickyard/Theme'
import { Widget } from '@munero/brickyard/Widget'
import { createWidgetRegistry, defineWidget, type PageLayout, resolveLayout, validateLayout, WidgetGrid } from '@munero/brickyard/WidgetGrid'
import { CopyBlock } from '../../copy'
import './examples.css'


function Box({ label }: { readonly label: string }) {
  return <div className="demo-box">{label}</div>
}

/** The app page (?page=shell) in a frame; `actions` gives it its page action (sites.tsx, ACTIONS). */
export function ShellFrame({ narrow = false, actions, title }: { readonly narrow?: boolean; readonly actions?: 'split' | 'bar'; readonly title: string }) {
  const q = new URLSearchParams(window.location.search)
  q.set('page', 'shell')
  q.delete('width')
  if (actions) q.set('actions', actions)
  else q.delete('actions')
  return <iframe className="demo-frame" data-narrow={narrow || undefined} title={title} src={`${window.location.pathname}?${q}`} />
}

export function LayoutPage() {
  return (
    <Container testId="layout.page">
      <Stack gap="section">
        <PageHeader title="Layout" sub="6 primitives · token gaps · container-aware" />
        <p className="demo-text">Each primitive measures its own width against the theme&rsquo;s breakpoints, so a Grid in a sidebar behaves like a Grid on a phone.</p>
        <Card title="Stack" sub="vertical rhythm, a token gap">
          <Stack gap="3">
            <Box label="Block one" />
            <Box label="Block two" />
            <Box label="Block three" />
          </Stack>
        </Card>
        <Card title="Cluster" sub="a row that wraps">
          <Cluster gap="2">
            <Button variant="primary">Approve</Button>
            <Button>Box a note</Button>
            <Button variant="quiet">Skip</Button>
            <Tag shape="pill" tone="success" dot>ready</Tag>
            <Tag shape="pill" tone="warning" dot>2 open notes</Tag>
          </Cluster>
        </Card>
        <Card title="Grid: spans per size class" sub="4 / 8 / 12 columns">
          <Grid testId="layout.grid">
            <GridItem span={{ compact: 4, medium: 8, expanded: 8 }}><Box label="Main: 8 of 12 from expanded" /></GridItem>
            <GridItem span={{ compact: 4, medium: 8, expanded: 4 }}><Box label="Side: 4 of 12" /></GridItem>
            <GridItem span={{ compact: 2, medium: 4, expanded: 3 }}><Box label="3" /></GridItem>
            <GridItem span={{ compact: 2, medium: 4, expanded: 3 }}><Box label="3" /></GridItem>
            <GridItem span={{ compact: 4, medium: 8, expanded: 6 }}><Box label="6" /></GridItem>
          </Grid>
        </Card>
        <Card title="Grid: auto-fit" sub="as many columns as fit at minItemWidth sm">
          <Grid minItemWidth="sm" as="ul" label="Demo tiles">
            {['Logo', 'Banner', 'Avatar', 'Square post', 'Fonts', 'Guide'].map((t) => (
              <GridItem key={t} as="li"><Box label={t} /></GridItem>
            ))}
          </Grid>
        </Card>
        <Card title="Split" sub="sidebar until main would drop under half">
          <Split side={<Box label="Notes (side)" />} sideAs="aside" sideLabel="Demo notes" sideWidth="md">
            <Box label="Player (main)" />
          </Split>
        </Card>
        <Card title="AppShell" sub="its own width decides: tab bar, rail, rail + aside" padding="none">
          <Stack gap="3">
            <ShellFrame narrow title="AppShell demo at 360 px: stacked, tab bar at the bottom" />
            <ShellFrame title="AppShell demo at the card's width: rail, and the aside beside main from 1200 px" />
          </Stack>
        </Card>
        <Card title="Nested themes" sub="a theme, scheme or density on a subtree">
          <Stack gap="3">
            <Theme theme="munero" testId="layout.nest.munero">
              <div className="demo-nest"><Cluster gap="2"><strong>Munero</strong><Button variant="primary">Primary</Button><Button>Secondary</Button><Tag shape="pill" tone="info" dot>info</Tag></Cluster></div>
            </Theme>
            <Theme theme="harbour" testId="layout.nest.harbour">
              <div className="demo-nest"><Cluster gap="2"><strong>Harbour, an app's own theme</strong><Button variant="primary">Primary</Button><Button>Secondary</Button><Tag shape="pill" tone="info" dot>info</Tag></Cluster></div>
              <Theme colorScheme="dark" density="compact" testId="layout.nest.dark">
                <div className="demo-nest"><Cluster gap="2"><strong>…dark and compact inside it</strong><Button variant="primary">Primary</Button><Button>Secondary</Button></Cluster></div>
              </Theme>
            </Theme>
          </Stack>
        </Card>
      </Stack>
    </Container>
  )
}

// ---- the dashboard: a demo registry built only from existing components ----

const registry = createWidgetRegistry([
  defineWidget({
    id: 'demo.next',
    title: 'Next release',
    description: 'What goes out next, and when.',
    defaultSize: { w: 6, h: 2 },
    minSize: { w: 4, h: 2 },
    maxSize: { w: 12, h: 4 },
    render: () => (
      <Widget title="Next release" sub="scheduled">
        <KeyValue items={[{ id: 'what', label: 'What', value: 'Atlas 2.4' }, { id: 'when', label: 'When', value: 'Sat 6 Dec, 17:00 UTC (in 8 days)' }, { id: 'status', label: 'Status', value: <Tag shape="pill" tone="success" dot>ready</Tag> }]} />
      </Widget>
    ),
  }),
  defineWidget({
    id: 'demo.tasks',
    title: 'Waiting on you',
    description: 'Reviews and approvals that need you.',
    defaultSize: { w: 6, h: 3 },
    minSize: { w: 4, h: 2 },
    maxSize: { w: 12, h: 6 },
    render: () => (
      <Widget title="Waiting on you" sub="3" flush>
        <RowList label="Waiting on you">
          <Row id="t1" title="Onboarding flow" meta="2 questions for you" href="#t1" actions={<Tag shape="pill" tone="warning" dot>question</Tag>} />
          <Row id="t2" title="Pricing page" meta="All notes resolved: ready to approve" href="#t2" actions={<Tag shape="pill" tone="success" dot>ready</Tag>} />
          <Row id="t3" title="Release notes" meta="New preview: read and note" href="#t3" actions={<Tag shape="pill">new</Tag>} />
        </RowList>
      </Widget>
    ),
  }),
  defineWidget<{ metric: 'members' | 'views' }>({
    id: 'demo.number',
    title: 'Number',
    description: 'One headline number: members or views.',
    defaultSize: { w: 3, h: 2 },
    minSize: { w: 2, h: 1 },
    maxSize: { w: 6, h: 3 },
    configSchema: { type: 'object', properties: { metric: { type: 'string', enum: ['members', 'views'] } }, required: ['metric'], additionalProperties: false },
    defaultConfig: { metric: 'members' },
    label: (c) => (c.metric === 'views' ? 'Views' : 'Members'),
    render: ({ config }) => (
      <Widget title={config.metric === 'views' ? 'Views' : 'Members'} sub="last 28 days">
        <p className="demo-big">{config.metric === 'views' ? '48,210' : '1,204'}</p>
      </Widget>
    ),
  }),
  defineWidget({
    id: 'demo.jobs',
    title: 'Running now',
    description: 'Jobs in progress.',
    defaultSize: { w: 6, h: 2 },
    minSize: { w: 3, h: 2 },
    maxSize: { w: 12, h: 4 },
    render: () => (
      <Widget title="Running now" sub="1">
        <Progress label="Export · Atlas 2.4" value={62} />
      </Widget>
    ),
  }),
  defineWidget({
    id: 'demo.storage',
    title: 'Storage',
    description: 'How full the project storage is.',
    defaultSize: { w: 3, h: 2 },
    minSize: { w: 2, h: 2 },
    maxSize: { w: 6, h: 3 },
    render: () => (
      <Widget title="Storage">
        <Meter label="Used" value={71} valueText="71 of 100 GB" />
      </Widget>
    ),
  }),
  defineWidget({
    id: 'demo.inbox',
    title: 'Inbox',
    description: 'Messages from your team (empty in the demo).',
    defaultSize: { w: 6, h: 2 },
    minSize: { w: 3, h: 2 },
    maxSize: { w: 12, h: 4 },
    render: () => <Widget title="Inbox" state="empty" emptyTitle="No messages" emptyText="Messages from your team show here." />,
  }),
])

const DEFAULT_LAYOUT: PageLayout = {
  version: 1,
  page: 'catalog.dashboard',
  columns: { compact: 4, medium: 8, expanded: 12 },
  items: [
    { id: 'next', type: 'demo.next', x: 0, y: 0, w: 6, h: 2 },
    { id: 'members', type: 'demo.number', x: 6, y: 0, w: 3, h: 2, config: { metric: 'members' } },
    { id: 'views', type: 'demo.number', x: 9, y: 0, w: 3, h: 2, config: { metric: 'views' } },
    { id: 'tasks', type: 'demo.tasks', x: 0, y: 2, w: 6, h: 3 },
    { id: 'jobs', type: 'demo.jobs', x: 6, y: 2, w: 6, h: 2 },
    { id: 'storage', type: 'demo.storage', x: 6, y: 4, w: 3, h: 2 },
  ],
}
const KEY = 'brickyard.catalog.dashboard'

function loadLayout(testMode: boolean): { readonly layout: PageLayout; readonly problem?: string } {
  if (testMode) return { layout: DEFAULT_LAYOUT }
  let stored: unknown
  try {
    stored = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    stored = null
  }
  const r = resolveLayout(stored, DEFAULT_LAYOUT, registry)
  return r.problem ? { layout: r.layout, problem: r.problem } : { layout: r.layout }
}

/** The page as the catalogue shows it. The site gives the example its own heading and words (apps/site, Examples). */
export function DashboardPage({ testMode }: { readonly testMode: boolean }) {
  return (
    <Container testId="dashboard.page">
      <Stack gap="section">
        <PageHeader title="Dashboard" sub="a WidgetGrid page · saved in this browser" />
        <DashboardExample testMode={testMode} />
      </Stack>
    </Container>
  )
}

export function DashboardExample({ testMode = false }: { readonly testMode?: boolean }) {
  // The first draw is the default layout, as a page rendered on a server has it; this browser's own follows.
  const [layout, setLayout] = useState(DEFAULT_LAYOUT)
  const [problem, setProblem] = useState<string>()
  useLayoutEffect(() => {
    const saved = loadLayout(testMode)
    setLayout(saved.layout)
    setProblem(saved.problem)
  }, [testMode])
  const check = validateLayout(layout, registry)
  return (
      <Stack gap="section">
        <p className="demo-text">Press Edit layout to add, remove, move and resize widgets: on a wide screen drag a handle or use the arrow keys on it; at any width use each widget&rsquo;s Arrange menu (on a phone it moves a widget up or down the stack). Reset to default brings the original back.</p>
        {problem ? <Notice tone="warning" title="Your saved layout couldn't be used">{problem}. Showing the default.</Notice> : null}
        <WidgetGrid
          layout={layout}
          defaultLayout={DEFAULT_LAYOUT}
          registry={registry}
          label="Dashboard widgets"
          testId="dashboard.widgets"
          onLayoutChange={(next, change) => {
            setLayout(next)
            if (testMode) return
            if (change.kind === 'reset') localStorage.removeItem(KEY)
            else localStorage.setItem(KEY, JSON.stringify(next))
          }}
        />
        <Card title="The layout as data" sub={check.valid ? 'valid' : `${check.errors.length} problem(s)`}>
          <Stack gap="3">
            <p className="demo-text">This JSON is all a page is. An agent can redesign the page by writing one, checking it with <code>validateLayout(layout, registry)</code> and saving it through the app. The schema is <code>schemas.pageLayout</code> in index.json.</p>
            <CopyBlock label="Layout JSON" text={JSON.stringify(layout, null, 2)} testId="dashboard.json" />
            <CopyBlock label="Widget registry (what the app publishes in test-map.json)" text={JSON.stringify(registry.describe(), null, 2)} testId="dashboard.registry" />
          </Stack>
        </Card>
      </Stack>
  )
}
