// An app in a theme of its own, written as docs/THEMING.md says: `npx @munero/brickyard theme harbour.tokens.json`
// writes harbour.css beside this file, and the provider lists the theme. It uses only the package's public entries, so the same
// file builds against the source (tests/visual/own-theme.spec.ts) and against an installed package. The address picks
// the view: ?scheme=dark, ?density=compact, ?theme=munero.
import '@munero/brickyard/styles.css'
import './harbour.css'
import { harbour } from './harbour'
import { AppBar } from '@munero/brickyard/AppBar'
import { AppNav } from '@munero/brickyard/AppNav'
import { AppShell } from '@munero/brickyard/AppShell'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Cluster } from '@munero/brickyard/Cluster'
import { Container } from '@munero/brickyard/Container'
import { Dialog, DialogActions, DialogBody } from '@munero/brickyard/Dialog'
import { Icon } from '@munero/brickyard/Icon'
import { Notice } from '@munero/brickyard/Notice'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Stack } from '@munero/brickyard/Stack'
import { Switch } from '@munero/brickyard/Switch'
import { Tag } from '@munero/brickyard/Tag'
import { TextField } from '@munero/brickyard/TextField'
import { Theme } from '@munero/brickyard/Theme'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

const themes = [harbour]

const NAV = [
  { id: 'orders', label: 'Orders', href: '#orders', icon: <Icon name="menu" /> },
  { id: 'people', label: 'People', href: '#people', icon: <Icon name="user" /> },
  { id: 'find', label: 'Find', href: '#find', icon: <Icon name="search" /> },
]

/** The same card on the page and inside the nested theme, so the two themes can be compared. */
function Berth({ area }: { readonly area: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Card title="Berth 14" sub="Free from 09:00" status={<Tag tone="success">Ready</Tag>} testId={`${area}.card`}>
      <Stack gap="4-5">
        <TextField label="Vessel" description="As it is written on the hull." defaultValue="Kittiwake" testId={`${area}.vessel`} />
        <TextField label="Length in metres" isInvalid errorMessage="Give a length in metres." defaultValue="long" testId={`${area}.length`} />
        <Switch defaultSelected testId={`${area}.power`}>Shore power</Switch>
        <Cluster gap="2">
          <Button variant="primary" testId={`${area}.book`}>Book the berth</Button>
          <Button testId={`${area}.hold`}>Hold it</Button>
          <Button variant="danger" onPress={() => setOpen(true)} testId={`${area}.release`}>Release</Button>
        </Cluster>
      </Stack>
      <Dialog title="Release berth 14?" isOpen={open} onOpenChange={setOpen} testId={`${area}.confirm`}>
        <DialogBody><p>Kittiwake loses the berth, and the next boat in the queue is offered it.</p></DialogBody>
        <DialogActions>
          <Button onPress={() => setOpen(false)}>Keep it</Button>
          <Button variant="danger" onPress={() => setOpen(false)}>Release the berth</Button>
        </DialogActions>
      </Dialog>
    </Card>
  )
}

function App() {
  const view = new URLSearchParams(window.location.search)
  const scheme = view.get('scheme')
  return (
    <BrickyardProvider
      theme={view.get('theme') ?? 'harbour'}
      themes={themes}
      colorScheme={scheme === 'dark' || scheme === 'light' ? scheme : 'system'}
      density={view.get('density') === 'compact' ? 'compact' : 'comfortable'}
    >
      <AppShell header={<AppBar name="Harbour office" />} nav={<AppNav items={NAV} currentId="orders" testId="app.nav" />} testId="app.shell">
        <Container>
          <Stack gap="section">
            <PageHeader title="Berths" sub="12 free tonight" actions={<Button variant="primary">Add a berth</Button>} />
            <Notice tone="warning" title="Gale warning from 21:00.">Double the lines on the outer wall.</Notice>
            <Berth area="page" />
            <Theme theme={view.get('theme') === 'munero' ? 'harbour' : 'munero'} testId="nested.area">
              <Berth area="nested" />
            </Theme>
          </Stack>
        </Container>
      </AppShell>
    </BrickyardProvider>
  )
}

const root = document.getElementById('root')
if (root) createRoot(root).render(<App />)
