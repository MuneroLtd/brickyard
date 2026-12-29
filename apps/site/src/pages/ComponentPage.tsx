// One component's page (/components/<slug>/), generated from its index.json entry and its own <Name>.catalogue.tsx: the
// live example with its controls and what a test finds on it (ComponentExample.tsx), the usage, when to use it, the props,
// every catalogue state, the parts with their test IDs and the Playwright steps, the keyboard table, WAI-ARIA pattern and
// accessibility notes, and the recent changes from the CHANGELOG.
//
// From 840 px one column beside the page holds its contents and then every component; below that the contents are folded
// under the example, and a back link leads to Components. On a phone the long parts are folded too (PhoneFold.tsx).
// Research: react-aria.adobe.com/Button and primer.style (the live example first, with its controls), radix-ui.com and
// ark-ui.com (Key | Description, data attributes per part), design-system.service.gov.uk/components/button/ (recent
// changes).
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import type { CatalogueEntry, CatalogueState } from '@munero/brickyard/component-index'
import { Button } from '@munero/brickyard/Button'
import { Cluster } from '@munero/brickyard/Cluster'
import { Code } from '@munero/brickyard/Code'
import { Container } from '@munero/brickyard/Container'
import { Disclosure, DisclosureGroup } from '@munero/brickyard/Disclosure'
import { Kbd } from '@munero/brickyard/Kbd'
import { Link } from '@munero/brickyard/Link'
import { Notice } from '@munero/brickyard/Notice'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { Stack } from '@munero/brickyard/Stack'
import { Table } from '@munero/brickyard/Table'
import { Tag } from '@munero/brickyard/Tag'
import { Md } from '../../../copy'
import { stateFrameSrc } from '../../../catalog/src/stateFrame'
import type { ReleaseChanges } from 'virtual:brickyard/component-changes'
import { ComponentSideList } from '../ComponentSideList'
import { COMPONENTS } from '../components'
import { CopyCode } from '../CopyCode'
import { CopyPage } from '../CopyPage'
import type { Entry, Part, Prop } from '../entries'
import { OnThisPage, type PageSection } from '../OnThisPage'
import { PhoneFold } from '../PhoneFold'
import { revealFocused } from '../reveal'
import { slug } from '../routes'
import { ComponentExample, EXAMPLE_LINKS } from './ComponentExample'
import styles from './ComponentPage.module.css'
import { showing } from './showing'

const NAMES = new Set(COMPONENTS.map((c) => c.name))

const TEST_ID = '$' + '{testId}'
/** The states a phone shows before the rest are folded. */
const FIRST_STATES = 3
/** A longer name than this leaves a phone no room for Copy page beside it. */
const LONG_NAME = 10

/** "https://www.w3.org/WAI/ARIA/apg/patterns/radio-group/" → "Radio group pattern" (as the generated READMEs name it). */
const apgTitle = (url: string) => {
  const name = url.split('/').filter(Boolean).pop() ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1).replace(/-/g, ' ')} pattern`
}

function StateFrame({ title, name, src, onPress }: { readonly title: string; readonly name: string; readonly src: string; readonly onPress: boolean }) {
  const [shown, setShown] = useState(!onPress)
  if (!shown) {
    return (
      <Button onPress={() => setShown(true)} testId="component.state-frame.show">
        {`Show “${name}” (it takes focus)`}
      </Button>
    )
  }
  return <iframe className={styles.frameView} title={title} src={src} loading="lazy" />
}

/** A part's data-state values: a declared part with <placeholders> gathers the values of every measured part it names. */
function partStates(entry: Entry, part: string | null): readonly string[] {
  if (part === null) return entry.measured.dataStates
  const pattern = new RegExp(`^${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/<[^>]+>/g, '[^.]+')}$`)
  const values = Object.entries(entry.measured.partDataStates).flatMap(([p, v]) => (pattern.test(p) ? v : []))
  return [...new Set(values)].sort()
}

/** A type or a default, coloured as code. */
const defaultOf = (p: Prop): ReactNode => (p.default ? <Code>{p.default}</Code> : p.required ? 'required' : 'none')

function StateTile({ entry, state, i }: { readonly entry: Entry; readonly state: CatalogueState; readonly i: number }) {
  const element = state.render({})
  const how = showing(entry, entry.measured.states[i], state)
  return (
    <li className={styles.tile} data-catalogue-state={state.name} {...EXAMPLE_LINKS}>
      <span className={styles.tileName}>{state.name}</span>
      {how === 'inline' ? (
        <div className={styles.tileBody}>{element}</div>
      ) : (
        <StateFrame name={state.name} title={`${entry.name}, ${state.name}`} src={stateFrameSrc(slug(entry.name), i)} onPress={how === 'frame-on-press'} />
      )}
    </li>
  )
}

/** Every catalogue state. A phone shows the first three; the rest are the same list, folded. */
function States({ entry, states }: { readonly entry: Entry; readonly states: readonly CatalogueState[] }) {
  const tile = (s: CatalogueState, i: number) => <StateTile key={s.name} entry={entry} state={s} i={i} />
  const rest = states.slice(FIRST_STATES)
  return (
    <section aria-labelledby="states">
      <Stack gap="3">
        <Prose>
          <h2 id="states">States</h2>
        </Prose>
        <div className={styles.states}>
          <ul aria-label={`${entry.name} states`} data-testid="component.states">
            {states.slice(0, FIRST_STATES).map(tile)}
          </ul>
          {rest.length ? (
            <PhoneFold title={`Show all ${states.length} states`} className={styles.moreStates} testId="component.states.more">
              <ul aria-label={`More ${entry.name} states`}>{rest.map((s, i) => tile(s, i + FIRST_STATES))}</ul>
            </PhoneFold>
          ) : null}
        </div>
      </Stack>
    </section>
  )
}

/** The props: a table where there is room for one, else a row each (name, type, default) that opens on its description. */
function Props({ entry }: { readonly entry: Entry }) {
  const groups = Object.entries(entry.props)
  const several = groups.length > 1
  return (
    <section aria-labelledby="props" className={styles.props}>
      <Stack gap="3">
        <Prose>
          <h2 id="props">Props</h2>
        </Prose>
        {groups.map(([name, group]) => {
          const headingId = several ? `props-${name.toLowerCase()}` : 'props'
          return (
            <Stack key={name} gap="3">
              {several ? (
                <Prose>
                  <h3 id={headingId}>{name}</h3>
                </Prose>
              ) : null}
              <div className={styles.propsTable}>
                <Table<Prop>
                  labelledBy={headingId}
                  columns={[
                    { key: 'name', header: 'Prop', isRowHeader: true, cell: (p) => <code>{p.name}</code> },
                    { key: 'type', header: 'Type', cell: (p) => <code>{p.type}</code> },
                    { key: 'default', header: 'Default', cell: defaultOf },
                    { key: 'description', header: 'What it does', cell: (p) => <Md text={p.description} /> },
                  ]}
                  rows={group.props}
                  rowKey={(p) => p.name}
                  testId="component.props"
                />
              </div>
              <div className={styles.propsList}>
                <DisclosureGroup testId="component.props-list">
                  {group.props.map((p) => (
                    <Disclosure
                      key={p.name}
                      id={p.name}
                      variant="row"
                      headingLevel={several ? 4 : 3}
                      title={
                        <>
                          <code>{p.name}</code>{' '}
                          <span className={styles.propType}>
                            {p.type}
                            {p.default ? `, ${p.default}` : p.required ? ', required' : ''}
                          </span>
                        </>
                      }
                    >
                      <p>
                        <Md text={p.description} />
                      </p>
                    </Disclosure>
                  ))}
                </DisclosureGroup>
              </div>
            </Stack>
          )
        })}
      </Stack>
    </section>
  )
}

function KeyName({ text }: { readonly text: string }) {
  if (text.includes(' + ')) return <Kbd keys={text.split(' + ')} />
  // A description of keys ("Printable characters") rather than a key's name is plain text.
  if (text.includes(' ')) return <>{text}</>
  return <Kbd keys={text} />
}

/** The column beside the page: its contents, then every component in a box of whole rows that opens at this one. */
function Side({ name, sections }: { readonly name: string; readonly sections: readonly PageSection[] }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = box.current?.querySelector<HTMLElement>('[aria-current]')?.closest('li')
    if (!box.current || !row) return
    // Two rows above this one, so its neighbours are in sight; the box snaps to a whole row.
    box.current.scrollTop = row.offsetTop - 2 * row.offsetHeight
  }, [])
  return (
    <div className={styles.side}>
      <OnThisPage items={sections} isQuiet testId="component.toc" />
      <ComponentSideList current={name} boxRef={box} boxClassName={styles.listBox} roomClassName={styles.listRoom} onBoxFocus={revealFocused} className={styles.all} />
    </div>
  )
}

function Changes({ entry: e, changes }: { readonly entry: Entry; readonly changes: readonly ReleaseChanges[] }) {
  const [latest, ...earlier] = changes
  const release = (r: ReleaseChanges) => (
    <Prose key={r.id} size="lg">
      <h3>
        <Link variant="standalone" href={`/changelog/#${r.id}`}>
          {r.version}
        </Link>
      </h3>
      <ul>
        {r.leads.map((l) => (
          <li key={l}>
            <Md text={l} />
          </li>
        ))}
      </ul>
    </Prose>
  )
  return (
    <section aria-labelledby="recent-changes">
      <Stack gap="4">
        <Prose size="lg">
          <h2 id="recent-changes">Recent changes</h2>
          <p>
            Added in {e.addedIn}.{latest ? null : ` No changes recorded since ${e.addedIn}.`} <a href="/changelog/">The changelog</a> has every release.
          </p>
        </Prose>
        {latest ? release(latest) : null}
        {earlier.length ? (
          <PhoneFold title={earlier.length === 1 ? 'One earlier release' : `${earlier.length} earlier releases`} testId="component.changes.earlier">
            <Stack gap="4">{earlier.map(release)}</Stack>
          </PhoneFold>
        ) : null}
      </Stack>
    </section>
  )
}

export function ComponentPage({
  entry: e,
  catalogue,
  changes,
  markdown,
}: {
  readonly entry: Entry
  readonly catalogue: CatalogueEntry
  readonly changes: readonly ReleaseChanges[]
  /** The page's markdown twin (<route>index.md), for Copy page. */
  readonly markdown: string
}) {
  const [contentsOpen, setContentsOpen] = useState(false)
  const importLine = `import { ${(e.exports ?? [e.name]).join(', ')} } from '${e.import}'`
  const usage = `${(e.exports ?? [e.name]).length === 1 ? importLine : `import {\n${(e.exports ?? [e.name]).map((n) => `  ${n},`).join('\n')}\n} from '${e.import}'`}\n\n${e.example}`
  const sections: PageSection[] = [
    { id: 'usage', label: 'Usage' },
    { id: 'use-it-for', label: 'When to use it' },
    { id: 'props', label: 'Props' },
    { id: 'states', label: 'States' },
    { id: 'parts', label: 'Testing' },
    { id: 'keyboard', label: 'Keyboard and accessibility' },
    { id: 'recent-changes', label: 'Recent changes' },
  ]
  return (
    <Container width="page">
      <div className={styles.frame}>
        <Side name={e.name} sections={sections} />
        <div className={styles.main}>
          <Stack gap="section">
            <Stack gap="2">
              <div className={styles.back}>
                <Link variant="back" href="/components/" testId="component.back">
                  Components
                </Link>
              </div>
              <div className={styles.head} data-long={e.name.length > LONG_NAME || undefined}>
                <div className={styles.name}>
                  <PageHeader title={e.name} {...(e.status === 'stable' ? {} : { sub: <Tag tone={e.status === 'deprecated' ? 'danger' : 'warning'}>{e.status}</Tag> })} testId="component.header" />
                </div>
                <div className={styles.copy}>
                  <CopyPage text={markdown} href={`/components/${slug(e.name)}/index.md`} testId="component.copy-page" />
                </div>
                <div className={styles.summary}>
                  <Prose size="lg">
                    <p>
                      <Md text={e.summary} />
                    </p>
                  </Prose>
                </div>
              </div>
              {e.deprecation ? (
                <Notice variant="box" tone="warning" title={`Deprecated: use ${e.deprecation.useInstead}`}>
                  <Md text={e.deprecation.reason} />
                </Notice>
              ) : null}
            </Stack>

            <ComponentExample entry={e} catalogue={catalogue} />

            <div className={styles.foldedContents} onClick={(event) => (event.target instanceof Element && event.target.closest('a') ? setContentsOpen(false) : undefined)}>
              <Disclosure title="On this page" headingLevel={2} isExpanded={contentsOpen} onExpandedChange={setContentsOpen} testId="component.contents">
                <OnThisPage items={sections} isQuiet hasHeading={false} testId="component.contents.list" />
              </Disclosure>
            </div>

            <CopyCode id="usage" title="Usage" text={usage} what="the usage" className={styles.usage} testId="component.usage" />

            <section aria-labelledby="use-it-for" className={styles.when}>
              <Prose size="lg">
                <h2 id="use-it-for">When to use it</h2>
                <ul>
                  {e.whenToUse.map((w) => (
                    <li key={w}>
                      <Md text={w} />
                    </li>
                  ))}
                </ul>
              </Prose>
              {e.whenNot.length ? (
                <Prose size="lg">
                  <h3 id="use-something-else">Use something else for</h3>
                  <ul>
                    {e.whenNot.map((w) => {
                      // "TypedConfirm (inside Dialog)" names its component first; "nothing" and "a page" name none.
                      const [name = '', ...how] = w.use.split(' ')
                      return (
                        <li key={w.use + w.when}>
                          <Md text={w.when} />
                          {NAMES.has(name) ? (
                            <>
                              :{' '}
                              <a href={`/components/${slug(name)}/`}>
                                {name} <span className="by-visually-hidden">component</span>
                              </a>
                              {how.length ? ` ${how.join(' ')}` : ''}
                            </>
                          ) : w.use === 'nothing' ? (
                            ''
                          ) : (
                            `: ${w.use}`
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </Prose>
              ) : null}
            </section>

            <Props entry={e} />

            <States entry={e} states={catalogue.states} />

            <section aria-labelledby="parts">
              <Stack gap="4">
                <Prose size="lg">
                  <h2 id="parts">Testing</h2>
                  <p>
                    Set <code>testId</code> on the component; each part takes its ID from it. A part that shows its state carries <code>data-state</code>.
                  </p>
                </Prose>
                <Table<Part>
                  labelledBy="parts"
                  narrowLayout="stack"
                  columns={[
                    { key: 'id', header: 'data-testid', isRowHeader: true, cell: (p) => <code>{p.part ? `${TEST_ID}.${p.part}` : 'testId'}</code> },
                    {
                      key: 'element',
                      header: 'Element',
                      cell: (p) => {
                        const values = partStates(e, p.part)
                        return (
                          <Stack gap="2">
                            <span>
                              <Md text={p.element} />
                            </span>
                            {values.length ? (
                              <Cluster gap="2" align="center">
                                <code>data-state</code>
                                {values.map((v) => (
                                  <Tag key={v}>{v}</Tag>
                                ))}
                              </Cluster>
                            ) : null}
                          </Stack>
                        )
                      },
                    },
                  ]}
                  rows={e.parts}
                  rowKey={(p) => p.part ?? 'root'}
                  testId="component.parts"
                />
                <div id="playwright" className={styles.steps}>
                  <Prose>
                    <pre role="group" tabIndex={0} aria-label="Playwright steps">
                      <code>{e.playwright.join('\n')}</code>
                    </pre>
                  </Prose>
                </div>
              </Stack>
            </section>

            <section aria-labelledby="keyboard">
              <Stack gap="4">
                <Prose size="lg">
                  <h2 id="keyboard">Keyboard and accessibility</h2>
                  {e.apgPattern ? (
                    <p>
                      Built on <a href={e.apgPattern}>WAI-ARIA Authoring Practices, {apgTitle(e.apgPattern)}</a>.
                    </p>
                  ) : null}
                  {e.keyboard.length === 0 ? <p>No keys of its own beyond Tab.</p> : null}
                </Prose>
                {e.keyboard.length ? (
                  <Table<{ readonly key: string; readonly action: string }>
                    labelledBy="keyboard"
                    columns={[
                      { key: 'key', header: 'Key', isRowHeader: true, cell: (k) => <KeyName text={k.key} /> },
                      { key: 'action', header: 'Action', cell: (k) => <Md text={k.action} /> },
                    ]}
                    rows={e.keyboard}
                    rowKey={(k) => `${k.key} ${k.action}`}
                    testId="component.keyboard"
                  />
                ) : null}
                <div id="accessibility">
                  <PhoneFold title={e.a11y.length === 1 ? 'One accessibility note' : `${e.a11y.length} accessibility notes`} testId="component.accessibility">
                    <Prose size="lg">
                      <ul>
                        {e.a11y.map((a) => (
                          <li key={a}>
                            <Md text={a} />
                          </li>
                        ))}
                      </ul>
                    </Prose>
                  </PhoneFold>
                </div>
                <div>
                  <Link href="/accessibility/" variant="standalone">
                    What was tested for accessibility
                  </Link>
                </div>
              </Stack>
            </section>

            <Changes entry={e} changes={changes} />
          </Stack>
        </div>
      </div>
    </Container>
  )
}
