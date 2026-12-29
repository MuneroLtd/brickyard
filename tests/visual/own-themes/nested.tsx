// Two themes of an app's own, nested both ways: Harbour, then Quay in it, then Harbour in that, each with everything that
// opens over the page. own-theme.spec.ts copies this beside the example app, writes quay.tokens.json from the example's
// theme, and runs the command on both files.
import '@munero/brickyard/styles.css'
import './harbour.css'
import './quay.css'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Cluster } from '@munero/brickyard/Cluster'
import { Drawer } from '@munero/brickyard/Drawer'
import { Popover } from '@munero/brickyard/Popover'
import { Select } from '@munero/brickyard/Select'
import { Theme } from '@munero/brickyard/Theme'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

const breakpoints = { medium: 560, expanded: 900, large: 1280, xlarge: 1720 }
const themes = [{ id: 'harbour', label: 'Harbour', breakpoints }, { id: 'quay', label: 'Quay', breakpoints }]
const TIDES = [{ id: 'high', label: 'High' }, { id: 'low', label: 'Low' }]

function Area({ id }: { readonly id: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Card title={id} testId={`${id}.card`}>
      <Select label="Tide" options={TIDES} defaultValue="high" testId={`${id}.tide`} />
      <Cluster gap="2">
        <Button variant="primary" testId={`${id}.main`}>Moor</Button>
        <Popover trigger={<Button testId={`${id}.more`}>More</Button>} title="More" testId={`${id}.popover`}>
          <Button variant="primary" testId={`${id}.popover-main`}>Moor here</Button>
        </Popover>
        <Button onPress={() => setOpen(true)} testId={`${id}.details`}>Details</Button>
      </Cluster>
      <Drawer title="Details" isOpen={open} onOpenChange={setOpen} testId={`${id}.drawer`}>
        <Button variant="primary" testId={`${id}.drawer-main`}>Moor now</Button>
      </Drawer>
    </Card>
  )
}

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <BrickyardProvider theme="harbour" themes={themes} colorScheme={new URLSearchParams(location.search).get('scheme') === 'dark' ? 'dark' : 'light'}>
      <Area id="outer" />
      <Theme theme="quay">
        <Area id="middle" />
        <Theme theme="harbour">
          <Area id="inner" />
        </Theme>
      </Theme>
    </BrickyardProvider>,
  )
}
