// Brickyard in two more kinds of site, each a page of its own with its own landmarks (so nothing nests inside the
// catalogue's banner): an app page (?page=shell: a project tool in AppShell) and a content site (?page=site: a
// publication's home with an article and a press kit). The third kind, a dashboard, is the catalogue's Dashboard page.
// Brand-neutral, made-up content; only Brickyard components and layout primitives, no page CSS.
import { AppBar } from '@munero/brickyard/AppBar'
import { AppNav } from '@munero/brickyard/AppNav'
import { AppShell } from '@munero/brickyard/AppShell'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Cluster } from '@munero/brickyard/Cluster'
import { Container } from '@munero/brickyard/Container'
import { Figure } from '@munero/brickyard/Figure'
import { Grid, GridItem } from '@munero/brickyard/Grid'
import { Icon } from '@munero/brickyard/Icon'
import { KeyValue } from '@munero/brickyard/KeyValue'
import { Link } from '@munero/brickyard/Link'
import { MediaTile } from '@munero/brickyard/MediaTile'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Popover } from '@munero/brickyard/Popover'
import { Prose } from '@munero/brickyard/Prose'
import { Row, RowList } from '@munero/brickyard/RowList'
import { Split } from '@munero/brickyard/Split'
import { Stack } from '@munero/brickyard/Stack'
import { Tag } from '@munero/brickyard/Tag'
import { TextField } from '@munero/brickyard/TextField'
import { BANNER, LANDSCAPE, LOGO_FOR_DARK, LOGO_FOR_LIGHT, MARK } from './media'

const APP_NAV = [
  { id: 'home', label: 'Home', href: '#home', icon: <Icon name="home" /> },
  { id: 'projects', label: 'Projects', href: '#projects', icon: <Icon name="folder" /> },
  { id: 'files', label: 'Files', href: '#files', icon: <Icon name="file" /> },
  { id: 'people', label: 'People', href: '#people', icon: <Icon name="users" /> },
]

/** The rail's size on the app page: ?rail=compact shows the compact rail (the visual suite measures both). */
const RAIL_SIZE = new URLSearchParams(window.location.search).get('rail') === 'compact' ? 'compact' : 'wide'

/**
 * The app page's page action (?actions=…): split, a Split with sideSticky whose side holds the action while it is
 * pinned and the shell's action bar holds it otherwise; split-tall, the same with a side taller than most windows;
 * split-start, the side first; bar, a Split that does not stick, so the bar holds the action at every width. The visual
 * suite drives all four (tests/visual/appshell.spec.ts, split.spec.ts).
 */
type PageActions = 'split' | 'split-tall' | 'split-start' | 'bar'
const ACTIONS = ((value: string | null): PageActions | null => (value === 'split' || value === 'split-tall' || value === 'split-start' || value === 'bar' ? value : null))(new URLSearchParams(window.location.search).get('actions'))

const CHECKS = ['Drawings match the survey', 'Budget lines agreed', 'Permit applied for', 'Supplier quotes attached']
const MORE_CHECKS = ['Site access booked', 'Skip hire confirmed', 'Neighbours told', 'Asbestos survey filed', 'Fire plan updated', 'Insurance renewed', 'Electrician booked', 'Plumber booked', 'Tiles ordered', 'Kitchen delivery date set', 'Snagging list started', 'Handover date agreed', 'Waste notes filed', 'Scaffold signed off', 'Window sizes checked', 'Paint colours chosen', 'Flooring samples approved', 'Lighting plan agreed', 'Heating survey done', 'Final invoice drafted']

/** The page action in the shell's action bar: one action and one short line, on one row; the line leaves under 22rem. */
function BarAction() {
  return (
    <Cluster gap="4" justify="between" align="center" noWrap>
      <p className="demo-bar-line">Goes to 3 reviewers</p>
      <Button variant="primary" testId="shell.send">Send for sign-off</Button>
    </Cluster>
  )
}

/** The same action at the top of a pinned side: the button, then its line. */
function SideAction() {
  return (
    <Stack gap="1-5">
      <Button variant="primary" testId="shell.send">Send for sign-off</Button>
      <p className="demo-side-line">Goes to 3 reviewers</p>
    </Stack>
  )
}

/** The project's facts, a card of key values. */
function SiteFacts() {
  return (
    <Card title="Site facts">
      <KeyValue
        columns={4}
        items={[
          { id: 'client', label: 'Client', value: 'Harbour Ltd' },
          { id: 'site', label: 'Site', value: '12 Quay Street' },
          { id: 'started', label: 'Started', value: '6 Jan 2027' },
          { id: 'due', label: 'Due', value: '14 Mar 2027' },
          { id: 'budget', label: 'Budget', value: '£48,000' },
          { id: 'spent', label: 'Spent', value: '£31,250' },
          { id: 'lead', label: 'Site lead', value: 'Priya Shah' },
          { id: 'permit', label: 'Permit', value: null },
        ]}
        testId="project.facts"
      />
    </Card>
  )
}

/** What is waiting on the user: the app page's main column beside its Split side. */
function WaitingCard() {
  return (
    <Card title="Waiting on you" sub="3" padding="none">
      <RowList label="Waiting on you">
        <Row id="a" href="#a" title="Kitchen drawings v4" meta="Uploaded by Priya · 2 h ago" end={<Tag shape="pill" tone="warning" dot>needs review</Tag>} />
        <Row id="b" href="#b" title="Tile supplier quote" meta="£2,340 · expires Friday" end={<Tag shape="pill" tone="info" dot>new</Tag>} />
        <Row id="c" href="#c" title="Site visit notes" meta="2 questions for you" end={<Tag shape="pill" tone="special" dot>question</Tag>} />
      </RowList>
    </Card>
  )
}

/** An app page: a project tool's project page in AppShell, with an AppBar (switcher, account) over the rail. */
export function ShellPage() {
  return (
    <AppShell
      header={
        <AppBar
          name="Atlas"
          logo={<img src={MARK} alt="" />}
          homeHref="#home"
          actions={
            <Popover trigger={<Button variant="quiet" icon={<Icon name="user" />}>Sam</Button>} title="Signed in as Sam">
              <Button variant="quiet">Sign out</Button>
            </Popover>
          }
          testId="shell.bar"
        >
          <Popover trigger={<Button variant="quiet" icon={<img src={MARK} alt="" />} detail="Client" iconEnd={<Icon name="chevron-down" size="sm" />} testId="shell.switcher">Harbour Ltd</Button>} title="Workspaces">
            <RowList label="Workspaces">
              <Row id="harbour" href="#home" title="Harbour Ltd" meta="Client" end={<Tag shape="pill" tone="warning" dot>3 waiting</Tag>} isSelected />
              <Row id="beacon" href="#home" title="Beacon" meta="Internal" />
            </RowList>
            <Link href="#home" variant="standalone">All workspaces</Link>
          </Popover>
        </AppBar>
      }
      nav={<AppNav items={APP_NAV} currentId="projects" label="Workspace sections" railSize={RAIL_SIZE} />}
      actionBar={ACTIONS ? <BarAction /> : undefined}
      testId="shell.app"
    >
      <Container width="wide">
        <Stack gap="section">
          <PageHeader title="Quay Street refit" sub="Harbour Ltd · due 14 March" actions={ACTIONS ? undefined : <Button variant="primary">Send for sign-off</Button>} />
          {ACTIONS ? (
            <Split
              side={
                <Card title="Before you send">
                  <ul>
                    {(ACTIONS === 'split-tall' ? [...CHECKS, ...MORE_CHECKS] : CHECKS).map((check) => (
                      <li key={check}>{check}</li>
                    ))}
                  </ul>
                </Card>
              }
              sideAction={<SideAction />}
              sideSticky={ACTIONS !== 'bar'}
              sidePosition={ACTIONS === 'split-start' ? 'start' : 'end'}
              sideWidth="lg"
              sideAs="aside"
              sideLabel="Sign-off"
              sideBodyLabel="Before you send"
              testId="shell.split"
            >
              <Stack gap="section">
                <WaitingCard />
                <SiteFacts />
                <TextField label="Note for the reviewers" multiline testId="shell.note" />
              </Stack>
            </Split>
          ) : (
            <Split side={<Card title="Facts"><KeyValue layout="rows" items={[{ id: 'owner', label: 'Owner', value: 'Sam Okafor' }, { id: 'budget', label: 'Budget', value: '£48,000' }, { id: 'spent', label: 'Spent', value: '£31,250' }]} /></Card>} sideWidth="md" sideAs="aside" sideLabel="Project facts">
              <WaitingCard />
            </Split>
          )}
          {ACTIONS ? null : <SiteFacts />}
        </Stack>
      </Container>
    </AppShell>
  )
}

/** A content site: a publication's home page with a lead story, an article and a press kit. */
export function SitePage() {
  return (
    <>
      <header>
        <AppBar
          name="Northwind"
          logo={<img src={MARK} alt="" />}
          homeHref="?page=site"
          actions={<Button href="#subscribe" variant="primary" size="sm">Subscribe</Button>}
          width="page"
          testId="site.bar"
        >
          <Cluster as="nav" gap="4" label="Sections">
            <Link href="#guides" variant="standalone">Guides</Link>
            <Link href="#notes" variant="standalone">Field notes</Link>
            <Link href="#press" variant="standalone">Press</Link>
          </Cluster>
        </AppBar>
      </header>
      <main id="main" tabIndex={-1}>
        <Container>
          <Stack gap="section">
            <Stack gap="4">
              <PageHeader title="Walk the long way round" sub="Field notes from the northern coast, every Thursday." actions={<Button href="#guides" variant="primary" icon={<Icon name="arrow-right" size="sm" />}>Read the guides</Button>} />
              <Figure src={BANNER} alt="Northwind Field Notes banner" ratio="auto" />
            </Stack>

            <section aria-labelledby="guides-h" id="guides">
              <Stack gap="4">
                <h2 id="guides-h" className="by-visually-hidden">Guides</h2>
                <Grid minItemWidth="md" gap="4">
                  {[
                    ['ridge', 'The ridge path', '9 km · moderate'],
                    ['bay', 'Three bays in a day', '14 km · long'],
                    ['woods', 'The old wood loop', '5 km · easy'],
                  ].map(([key, title, sub]) => (
                    <GridItem key={key} itemKey={key}>
                      <Card href={`#${key}`} title={title} sub={sub} media={<Figure src={LANDSCAPE} alt="" ratio="16/9" fit="cover" />}>
                        <p>Where to park, where the path is hard to find, and the best place to stop.</p>
                      </Card>
                    </GridItem>
                  ))}
                </Grid>
              </Stack>
            </section>

            <section aria-labelledby="notes-h" id="notes">
              <Container width="text" gutters={false}>
                <Stack gap="3">
                  <h2 id="notes-h" className="by-visually-hidden">Latest field note</h2>
                  <Prose as="article" size="lg">
                    <h2>Before you set out</h2>
                    <p>The ridge path is about <strong>9 km</strong> and climbs 400 m. Check the <a href="#forecast">forecast</a> the evening before; the top is exposed.</p>
                    <ul>
                      <li>Water, at least a litre each</li>
                      <li>A layer for the summit</li>
                      <li>The paper map: the signal drops past the gate</li>
                    </ul>
                    <Figure src={LANDSCAPE} alt="The ridge seen from the car park" caption="The ridge from the village car park." fit="cover" />
                    <h3>Parking</h3>
                    <p>Use the village car park, not the lay-by. Pay with <code>NW-RIDGE</code> in the app.</p>
                    <blockquote>The best light is the hour before sunset, from the second cairn.</blockquote>
                  </Prose>
                </Stack>
              </Container>
            </section>

            <section aria-labelledby="press-h" id="press">
              <Stack gap="4">
                <Prose><h2 id="press-h">Press kit</h2></Prose>
                <Grid minItemWidth="sm" gap="4">
                  <GridItem itemKey="dark"><MediaTile title="northwind-logo-dark.svg" meta="SVG · 320 × 120" preview={{ kind: 'image', src: LOGO_FOR_DARK, alt: 'Logo for dark grounds', ground: 'dark' }} actions={<Button href={LOGO_FOR_DARK} size="sm" icon={<Icon name="download" size="sm" />}>Download</Button>} /></GridItem>
                  <GridItem itemKey="light"><MediaTile title="northwind-logo-light.svg" meta="SVG · 320 × 120" preview={{ kind: 'image', src: LOGO_FOR_LIGHT, alt: 'Logo for light grounds', ground: 'light' }} actions={<Button href={LOGO_FOR_LIGHT} size="sm" icon={<Icon name="download" size="sm" />}>Download</Button>} /></GridItem>
                  <GridItem itemKey="mark"><MediaTile title="northwind-mark.svg" meta="SVG · 120 × 120 · transparent" preview={{ kind: 'image', src: MARK, alt: 'The Northwind mark', ground: 'checker-light' }} actions={<Button href={MARK} size="sm" icon={<Icon name="download" size="sm" />}>Download</Button>} /></GridItem>
                  <GridItem itemKey="pdf"><MediaTile title="press-pack.pdf" meta="PDF · 6 pages" preview={{ kind: 'file', label: 'PDF' }} actions={<Button href="#press" size="sm">Download</Button>} /></GridItem>
                </Grid>
              </Stack>
            </section>
          </Stack>
        </Container>
      </main>
    </>
  )
}
