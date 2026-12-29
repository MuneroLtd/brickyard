// The first view: what Brickyard is, then one framed example. Its largest part is the state the ramp has now, the word a
// test would find (read from the page, useStates); joined under it are the card with the button that changes it and the
// test that waits for it. The rest of the evening's screen stands beside. The field's colour says the same as the word:
// cobalt while the test waits, the theme's success colour once it passes.
import { type ReactNode, useState } from 'react'
import { Button } from '@munero/brickyard/Button'
import { Card } from '@munero/brickyard/Card'
import { Container } from '@munero/brickyard/Container'
import { Icon } from '@munero/brickyard/Icon'
import { Meter } from '@munero/brickyard/Meter'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Progress } from '@munero/brickyard/Progress'
import { Table } from '@munero/brickyard/Table'
import { Tag } from '@munero/brickyard/Tag'
import { Theme } from '@munero/brickyard/Theme'
import { ToggleGroup } from '@munero/brickyard/ToggleGroup'
import facts from 'virtual:brickyard/index-facts'
import { usePrefs } from '../../prefs'
import { BOARDING_TEST } from './boardingTest'
import styles from './FirstView.module.css'
import type { Boarding } from './useBoarding'

type Words = Readonly<Record<'idle' | 'pending' | 'success', string>>

/** What the test waits for, over its code, in each state. The first is the longest, and keeps its room in the others. */
const SAY: Words = {
  idle: 'This test waits for the ramp to go up.',
  pending: 'The test is still waiting.',
  success: 'The ramp is up: the test passes.',
}

/** What a press of the button does, over the button. The first is the longest here too. */
const PRESS: Words = {
  idle: 'Press to turn the word above to success.',
  pending: 'The ramp is going up.',
  success: 'Press to go back to idle.',
}

const at = (words: Words, state: string) => (state === 'pending' || state === 'success' ? words[state] : words.idle)

/** The word the test waits for is marked in the code. */
const AWAITED = "'success'"
const [BEFORE = '', AFTER = ''] = BOARDING_TEST.split(AWAITED)

const SHOW = [
  { id: 'all', label: 'All' },
  { id: 'to-leave', label: 'Still to leave' },
] as const

interface Sailing {
  readonly id: string
  readonly time: string
  readonly to: ReactNode
  readonly status: ReactNode
  readonly hasLeft?: boolean
}

/** The destination of the sailing in the example, which says that its status follows the button. */
function Reacts() {
  return (
    <>
      Lighthouse Island
      <span className={styles.reacts}>follows the button</span>
    </>
  )
}

/** The rest of the evening's screen: who is on board, and the sailings, which can be cut to those still to leave. */
function Screen({ boarding }: { readonly boarding: Boarding }) {
  const [show, setShow] = useState<(typeof SHOW)[number]['id']>('all')
  const sailings: readonly Sailing[] = [
    { id: 'early', time: '17:30', to: 'Saltmarsh', status: <Tag>sailed</Tag>, hasLeft: true },
    { id: 'sailed', time: '18:40', to: 'North Quay', status: <Tag>sailed</Tag>, hasLeft: true },
    { id: 'lighthouse', time: '19:15', to: <Reacts />, status: boarding.isClosed ? <Tag tone="success">closed</Tag> : <Tag tone="info">boarding</Tag> },
    { id: 'saltmarsh', time: '19:50', to: 'Saltmarsh', status: <Tag tone="warning">late</Tag> },
    { id: 'quay', time: '20:30', to: 'North Quay', status: <Tag>on time</Tag> },
    { id: 'island', time: '21:10', to: 'Lighthouse Island', status: <Tag>on time</Tag> },
    { id: 'last', time: '22:00', to: 'North Quay', status: <Tag tone="special">last boat</Tag> },
  ]
  return (
    <div className={styles.screen}>
      <div className={styles.aboard}>
        <Card title="On board the 19:15" headingLevel={3} status={<Tag>example</Tag>} testId="ferry.aboard">
          <div className={styles.meters}>
            <Meter label="Car deck" value={41} maxValue={48} valueText="41 of 48" testId="ferry.cars" />
            <Meter label="Passengers" value={212} maxValue={350} valueText="212 of 350" testId="ferry.passengers" />
            <Meter label="Bikes" value={6} maxValue={20} valueText="6 of 20" testId="ferry.bikes" />
          </div>
        </Card>
      </div>
      <Card title="Tonight's sailings" headingLevel={3} padding="none" status={<Tag>example</Tag>} testId="ferry.tonight">
        <div className={styles.show}>
          <ToggleGroup label="Show" items={SHOW} value={show} onChange={setShow} testId="ferry.show" />
        </div>
        <div className={styles.sailings}>
          <Table
            caption="Tonight's sailings"
            captionVisibility="hidden"
            rows={sailings.filter((s) => show === 'all' || !s.hasLeft)}
            rowKey={(s) => s.id}
            columns={[
              { key: 'time', header: 'Leaves', cell: (s) => s.time },
              { key: 'to', header: 'To', isRowHeader: true, cell: (s) => s.to },
              { key: 'status', header: 'Status', cell: (s) => s.status },
            ]}
            testId="ferry.sailings"
          />
        </div>
      </Card>
    </div>
  )
}

/** The step that is left. It has no progress until it runs, so at rest it is a Meter at nothing, then a Progress. Its value
    names the state the large word shows. */
function Ramp({ boarding }: { readonly boarding: Boarding }) {
  if (boarding.isClosed) return <Progress label="Ramp" value={100} status="done" valueText="success" testId="ferry.ramp" />
  if (boarding.isClosing) return <Progress label="Ramp" valueText="pending: going up" testId="ferry.ramp" />
  return <Meter label="Ramp" value={0} valueText="idle: not started" testId="ferry.ramp" />
}

/** The card the word belongs to: white in both schemes, as the word is, with one solid button (the dark scheme's on white). */
function SailingCard({ boarding, state }: { readonly boarding: Boarding; readonly state: string }) {
  return (
    <Theme colorScheme="light" surface={false}>
      <div className={styles.sailing}>
        <Card title="19:15 to Lighthouse Island" headingLevel={3} status={<Tag>example</Tag>} testId="ferry.sailing">
          <div className={styles.step}>
            <div className={styles.ramp}>
              <Ramp boarding={boarding} />
            </div>
            <div className={styles.say} data-longest={PRESS.idle}>
              <p data-testid="ferry.press">{at(PRESS, state)}</p>
            </div>
            <Theme colorScheme="dark" surface={false}>
              <div className={styles.solid}>
                <Button fullWidth isPending={boarding.isClosing} onPress={boarding.press} testId="ferry.close">
                  {boarding.isClosing ? 'Closing…' : boarding.isClosed ? 'Open boarding' : 'Close boarding'}
                </Button>
              </div>
            </Theme>
          </div>
        </Card>
      </div>
    </Theme>
  )
}

export function FirstView({ boarding, state }: { readonly boarding: Boarding; readonly state: string }) {
  const { look } = usePrefs()
  return (
    // The dark scheme, because that is where the theme's strong success colour is; the screen keeps the page's own.
    <Theme colorScheme="dark" surface={false}>
      <div className={styles.field} data-shows={state} data-testid="site.field">
        <Container width="page">
          <div className={styles.layout}>
            <div className={styles.words}>
              <PageHeader size="display" title="Accessible React components that tell your tests their state" testId="site.header" />
              <p className={styles.text} data-testid="site.lede">
                {facts.components} components for React 19, built to {'WCAG\u00a02.2\u00a0AAA'}. Components put their state in an HTML attribute, so a test can wait for "success".
              </p>
              <div className={styles.actions}>
                <Button href="/start/" variant="primary" iconEnd={<Icon name="arrow-right" size="sm" />} testId="site.start">
                  Install Brickyard
                </Button>
                <div className={styles.all}>
                  <Button href="/components/" variant="quiet" testId="site.all">
                    See all {facts.components} components
                  </Button>
                </div>
              </div>
              <section className={styles.demo} aria-labelledby="site-demo" data-testid="site.example">
                <h2 id="site-demo" className="by-visually-hidden">
                  Try it: close boarding
                </h2>
                <p className={styles.label}>State of the ramp</p>
                <div className={styles.state} data-testid="site.state">
                  <p className={styles.word} data-testid="site.state.word">
                    {state}
                  </p>
                </div>
                <div className={styles.strip}>
                  <SailingCard boarding={boarding} state={state} />
                  <div className={styles.check} data-testid="site.check">
                    <div className={styles.say} data-longest={SAY.idle}>
                      <p role="status" data-testid="site.state.say">
                        {at(SAY, state)}
                      </p>
                    </div>
                    <pre className={styles.code} dir="ltr" data-testid="site.test">
                      <code>
                        {BEFORE}
                        <span className={styles.awaited}>{AWAITED}</span>
                        {AFTER}
                      </code>
                    </pre>
                  </div>
                </div>
              </section>
            </div>
            <Theme colorScheme={look.scheme} surface={false}>
              <Screen boarding={boarding} />
            </Theme>
          </div>
        </Container>
      </div>
    </Theme>
  )
}
