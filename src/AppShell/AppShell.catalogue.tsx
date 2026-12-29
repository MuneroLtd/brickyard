// AppShell in each catalogue state, rendered under one root testId: the component index (index.json) measures them.
import type { CatalogueEntry } from '../component-index'
import { Box } from '../../apps/catalog/src/Box'
import { MARK } from '../../apps/catalog/src/media'
import { AppNav } from '../AppNav/AppNav'
import { Button } from '../Button/Button'
import { Icon } from '../Icon/Icon'
import { AppBar } from '../AppBar/AppBar'
import { Card } from '../Card/Card'
import { Container } from '../Container/Container'
import { KeyValue } from '../KeyValue/KeyValue'
import { PageHeader } from '../PageHeader/PageHeader'
import { Row, RowList } from '../RowList/RowList'
import { Stack } from '../Stack/Stack'
import { Tag } from '../Tag/Tag'
import { AppShell } from './AppShell'

const nav = <AppNav items={[{ id: 'home', label: 'Home', href: '/', icon: <Icon name="home" /> }]} currentId="home" label="Main" />

export const states: CatalogueEntry['states'] = [
  {
    name: 'header, nav, main and aside',
    render: ({ testId }) => (
      <AppShell
        header={
          <AppBar
            name="Atlas"
            homeHref="/"
            logo={<img src={MARK} alt="" />}
            actions={
              <Button variant="quiet" icon={<Icon name="user" />}>
                Sam
              </Button>
            }
          />
        }
        nav={
          <AppNav
            items={[
              { id: 'projects', label: 'Projects', href: '/', icon: <Icon name="grid" /> },
              { id: 'reports', label: 'Reports', href: '/reports', icon: <Icon name="chart" /> },
              { id: 'people', label: 'People', href: '/people', icon: <Icon name="user" /> },
              { id: 'settings', label: 'Settings', href: '/settings', icon: <Icon name="settings" /> },
            ]}
            currentId="projects"
          />
        }
        aside={
          <Card title="Due this week">
            <KeyValue
              items={[
                { id: 'sign', label: 'Hang the sign', value: 'Wednesday' },
                { id: 'photos', label: 'Choose the photos', value: 'Friday' },
              ]}
            />
          </Card>
        }
        testId={testId}
      >
        <Container>
          <Stack gap="4">
            <PageHeader title="Projects" sub="3 open" actions={<Button variant="primary">New project</Button>} />
            <Card title="Open projects" padding="none">
              <RowList label="Open projects">
                <Row id="quay" href="/projects/quay" title="Quay Street refit" meta="Harbour Lane" end={<Tag tone="success">on track</Tag>} />
                <Row id="menu" href="/projects/menu" title="Autumn menu" meta="Old Kiln Pottery" end={<Tag tone="warning">waiting</Tag>} />
                <Row id="photos" href="/projects/photos" title="Shopfront photos" meta="Mira Okafor" end={<Tag tone="success">on track</Tag>} />
              </RowList>
            </Card>
          </Stack>
        </Container>
      </AppShell>
    ),
  },
  {
    name: 'with an action bar (the page action, after the aside)',
    render: ({ testId }) => (
      <AppShell header={<AppBar name="Atlas" />} nav={nav} aside={<p>Details</p>} actionBar={<Button variant="primary">Send for sign-off</Button>} testId={testId}>
        <Container>
          <h1>Quay Street refit</h1>
        </Container>
      </AppShell>
    ),
  },
]

/** Its page shows the first state in a frame, which is narrower than a desktop window. */
export const example: CatalogueEntry['example'] = {
  note: 'The aside sits under the page here. It moves beside the page once the shell is 1,200 px wide.',
}

/** Its small picture, in a list of components. */
export const preview: CatalogueEntry['preview'] = {
  fit: 'width',
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-1)' }}>
      <div style={{ gridColumn: '1 / -1' }}>
        <Box>Header</Box>
      </div>
      <Box height="5rem">Menu</Box>
      <Box height="5rem">Page</Box>
    </div>
  ),
}
