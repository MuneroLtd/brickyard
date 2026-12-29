// Accessibility (/accessibility/): what was tested, on which commit and with what result, from virtual:brickyard/accessibility.
// It shows a result only where there is one. A run on other source than this build's says so, and a component with no
// manual result is "Not tested".
import type { ReactNode } from 'react'
import { Link } from '@munero/brickyard/Link'
import { PageHeader } from '@munero/brickyard/PageHeader'
import { Prose } from '@munero/brickyard/Prose'
import { Stack } from '@munero/brickyard/Stack'
import { Table } from '@munero/brickyard/Table'
import type { AccessibilityPageData, LowestPair, ThemeContrastRow } from '../../accessibility-module'
import type { BrowserRun, Counts, ManualResult, Run } from '../../../../scripts/accessibility.mjs'
import { COMPONENTS } from '../components'
import { slug } from '../routes'
import { OnThisPage } from '../OnThisPage'
import { DocLayout } from './DocLayout'
import { DOCS_BACK, DocsSide } from './DocsSide'

const SECTIONS = [
  { id: 'automated-tests', label: 'Automated tests' },
  { id: 'component-tests', label: 'Component tests' },
  { id: 'browser-tests', label: 'Browser tests' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'screen-readers', label: 'Screen readers' },
  { id: 'each-component', label: 'Each component' },
  { id: 'known-gaps', label: 'Known gaps' },
] as const

const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
/** "munero" as "Munero". */
const themeName = (id: string) => id.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
const BROWSERS: Readonly<Record<string, string>> = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit' }

/** "24 passed, 1 failed": only the results there are. */
function counted({ passed, failed, skipped }: Counts): string {
  const parts = [`${passed} passed`, ...(failed ? [`${failed} failed`] : []), ...(skipped ? [`${skipped} skipped`] : [])]
  return parts.join(', ')
}

const sum = (all: readonly Counts[]): Counts =>
  all.reduce<Counts>((t, c) => ({ passed: t.passed + c.passed, failed: t.failed + c.failed, skipped: t.skipped + c.skipped }), { passed: 0, failed: 0, skipped: 0 })

/** Which source a run was on, and whether that is this version's. */
function RanOn({ run }: { readonly run: Run }) {
  return (
    <>
      {run.version}, commit <code>{run.commit.slice(0, 7)}</code>, {day(run.date)}
      {run.isCurrent ? null : <>. <strong>The components have changed since</strong></>}
    </>
  )
}

/** A heading, its words and its table. Not a landmark: the table's own region is named by the same heading. */
function Section({ id, label, words, children }: { readonly id: string; readonly label: string; readonly words: ReactNode; readonly children?: ReactNode }) {
  return (
    <div>
      <Stack gap="4">
        <Prose size="lg">
          <h2 id={id}>{label}</h2>
          {words}
        </Prose>
        {children}
      </Stack>
    </div>
  )
}

/** The parts of the browser suite with no recorded run, for each browser that has some. */
function missingParts(runs: readonly BrowserRun[]): readonly string[] {
  return [...new Set(runs.map((r) => r.engine))].flatMap((engine) => {
    const own = runs.filter((r) => r.engine === engine).map((r) => r.shard.split('/').map(Number))
    const of = own[0]?.[1] ?? 1
    const missing = Array.from({ length: of }, (_, i) => i + 1).filter((n) => !own.some(([part]) => part === n))
    return missing.length ? [`${BROWSERS[engine] ?? engine} has no result for part ${missing.join(', ')} of ${of}.`] : []
  })
}

function browserName(run: BrowserRun): string {
  const name = BROWSERS[run.engine] ?? run.engine
  const [part, of] = run.shard.split('/')
  if (of !== '1') return `${name}, part ${part} of ${of}`
  return run.files < run.specs ? `${name}, ${run.files} of ${run.specs} test files` : name
}

const pair = (p: LowestPair) => `${p.ratio}:1, ${p.fg} on ${p.bg}`

function manualWords(result: ManualResult): string {
  if (result.changedIn) return `tested in ${result.version}, changed since`
  const { steps, passed, failed, couldNot } = result
  const rest = steps - passed - failed - couldNot
  const parts = [`${passed} of ${steps} steps passed`, ...(failed ? [`${failed} failed`] : []), ...(couldNot ? [`${couldNot} could not be done`] : []), ...(rest ? [`${rest} not tested`] : [])]
  return `${parts.join(', ')} (${result.version}, ${day(result.date)})`
}

export function Accessibility({ data }: { readonly data: AccessibilityPageData }) {
  const { version, components: unit, browsers, manual, sets, contrast, gaps } = data
  const none = <p data-testid="accessibility.none">There is no result for {version}.</p>
  const setName = (id: string) => {
    const set = sets.find((s) => s.id === id)
    return set ? `${set.reader}, ${set.browser}` : id
  }
  // With no result at all, a row for each component would say "No result" and nothing else.
  const hasResults = unit != null || Object.keys(manual).length > 0
  const hasRuns = unit != null || browsers.length > 0
  const left = new Set<string>([...(hasResults ? [] : ['each-component']), ...(hasRuns ? ['automated-tests'] : ['component-tests', 'browser-tests'])])
  const sections = SECTIONS.filter((section) => !left.has(section.id))
  const testedIn = (set: string) => COMPONENTS.filter((c) => manual[c.name]?.some((r) => r.set === set)).length
  return (
    <DocLayout area="accessibility" side={<DocsSide current="accessibility"><OnThisPage items={sections} isQuiet testId="accessibility.side" /></DocsSide>}>
      <Stack gap="section">
        <Stack gap="4">
          <PageHeader title="Accessibility" back={DOCS_BACK} testId="accessibility.header" />
          <Prose size="lg">
            <p>Brickyard is built to WCAG 2.2 AAA. This page shows what was tested in {version}, and what was not.</p>
            <p>
              Automatic checks find some faults. <a href="https://www.w3.org/WAI/test-evaluate/">No tool alone can decide</a> whether a page meets the standard, so a person has to test your app too.
            </p>
          </Prose>
        </Stack>

        {hasRuns ? null : (
          <Section
            id="automated-tests"
            label="Automated tests"
            words={
              <p data-testid="accessibility.none">
                Each component's own tests check it with axe-core. Other tests check components and whole pages in Chromium, Firefox and WebKit. No results are published for {version}.
              </p>
            }
          />
        )}
        {hasRuns ? (
          <>
            <Section
              id="component-tests"
              label="Component tests"
              words={
                <>
                  {unit ? (
                    <p data-testid="accessibility.components">
                      {counted(sum(Object.values(unit.tests)))}. Ran on <RanOn run={unit} />.
                    </p>
                  ) : (
                    none
                  )}
                  {unit ? (
                    <>
                      <p>
                        A test that runs axe-core draws the component alone and uses axe-core {unit.axe} with the rules tagged {unit.tags.join(', ')}. These rules are off:
                      </p>
                      <ul>
                        {unit.off.map((o) => (
                          <li key={o.rule}>
                            <code>{o.rule}</code>: {o.reason}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </>
              }
            />

            <Section
              id="browser-tests"
              label="Browser tests"
              words={
                browsers.length === 0 ? (
                  none
                ) : (
                  <>
                    <p>These run the components in a browser. Some of them are axe-core checks of a whole page.</p>
                    {missingParts(browsers).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </>
                )
              }
            >
              {browsers.length ? (
                <Table<BrowserRun>
                  labelledBy="browser-tests"
                  columns={[
                    { key: 'browser', header: 'Browser', isRowHeader: true, cell: browserName },
                    { key: 'all', header: 'All tests', cell: (r) => counted(r.all) },
                    {
                      key: 'axe',
                      header: 'axe-core checks',
                      cell: (r) => (r.axeChecks.passed + r.axeChecks.failed + r.axeChecks.skipped === 0 ? 'None in this part' : `${counted(r.axeChecks)}; ${r.axeChecks.schemes.join(' and ')}, ${r.axeChecks.widths.join(', ')} px wide; axe-core ${r.axe}`),
                    },
                    { key: 'ran', header: 'Ran on', cell: (r) => <RanOn run={r} /> },
                  ]}
                  rows={browsers}
                  rowKey={(r) => `${r.engine} ${r.shard}`}
                  narrowLayout="stack"
                  stackBelow="expanded"
                  testId="accessibility.browsers"
                />
              ) : null}
            </Section>
          </>
        ) : null}

        <Section id="contrast" label="Contrast" words={<p>The lowest contrast in each theme of {version}, measured when this page was built. Text needs 7:1. Edges, marks and focus rings need 3:1.</p>}>
          <Table<ThemeContrastRow>
            labelledBy="contrast"
            columns={[
              { key: 'theme', header: 'Theme', isRowHeader: true, cell: (r) => `${themeName(r.theme)}, ${r.scheme}` },
              { key: 'text', header: 'Text', cell: (r) => pair(r.text) },
              { key: 'marks', header: 'Edges, marks and focus', cell: (r) => pair(r.marks) },
            ]}
            rows={contrast}
            rowKey={(r) => `${r.theme} ${r.scheme}`}
            narrowLayout="stack"
            testId="accessibility.contrast"
          />
        </Section>

        <Section
          id="screen-readers"
          label="Screen readers"
          words={
            <>
              <p>A person does these tests, step by step.</p>
              <ul data-testid="accessibility.readers">
                {sets.map((s) => (
                  <li key={s.id}>
                    {s.reader}, with {s.browser}: {testedIn(s.id) === 0 ? 'not done yet' : `${testedIn(s.id)} of ${COMPONENTS.length} components tested`}
                  </li>
                ))}
              </ul>
            </>
          }
        />

        {hasResults ? (
          <Section id="each-component" label="Each component" words={null}>
            <Table<(typeof COMPONENTS)[number]>
              labelledBy="each-component"
              columns={[
                {
                  key: 'component',
                  header: 'Component',
                  isRowHeader: true,
                  cell: (c) => (
                    <Link href={`/components/${slug(c.name)}/`} variant="standalone">
                      {c.name}
                    </Link>
                  ),
                },
                {
                  key: 'tests',
                  header: 'Component tests',
                  cell: (c) => {
                    const own = unit?.tests[c.name]
                    if (!own) return 'No result'
                    return unit.isCurrent ? counted(own) : `${counted(own)}, on ${unit.version} before later changes`
                  },
                },
                {
                  key: 'manual',
                  header: 'Screen readers',
                  cell: (c) => {
                    const own = manual[c.name]
                    if (!own) return 'Not tested'
                    return (
                      <Stack as="ul" gap="1">
                        {own.map((r) => (
                          <li key={r.set}>
                            {setName(r.set)}: {manualWords(r)}
                          </li>
                        ))}
                      </Stack>
                    )
                  },
                },
              ]}
              rows={COMPONENTS}
              rowKey={(c) => c.name}
              narrowLayout="stack"
              testId="accessibility.each"
            />
          </Section>
        ) : null}

        <Section
          id="known-gaps"
          label="Known gaps"
          words={
            <ul data-testid="accessibility.gaps">
              {gaps.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          }
        />
      </Stack>
    </DocLayout>
  )
}
