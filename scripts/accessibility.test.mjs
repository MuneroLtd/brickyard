// @vitest-environment node
// scripts/accessibility.mjs: a manual result with no tester, date, version or known step stops the build, one for a
// component changed since is never counted as a pass, and a run on other source is never marked as this version's. Every
// result here is made up for the test.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { accessibilityData, browserRuns, COLUMNS, componentRuns, manualRecord, parseCsv, readManual, readScript, recordRuns, SCRIPT_FILE, sourceAt, sourceNow, stepsFor } from './accessibility.mjs'

const root = path.resolve(import.meta.dirname, '..')
const components = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8')).components.map((c) => c.name)
const script = readScript(fs.readFileSync(path.join(root, SCRIPT_FILE), 'utf8'), components)
const versions = ['2.1.0', '2.0.0', '1.0.0']

const GOOD = { Version: '2.0.0', Date: '2027-01-31', Tester: 'A person', Component: 'Combobox', Set: 'A', 'Screen reader': 'NVDA 1', Browser: 'Firefox 1', System: 'Windows 1', Step: '2.1', Result: 'Pass', 'Words heard': '' }
const csv = (...rows) => [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => ({ ...GOOD, ...r })[c]).join(','))].join('\n')
const manual = (...rows) => readManual(csv(...rows), { script, components, versions })

describe('the manual test script', () => {
  it('has five sets, and steps for every component and for the ones its headings name', () => {
    expect(script.sets.map((s) => `${s.id} ${s.reader} ${s.browser}`)).toEqual(['A NVDA Firefox', 'B NVDA Chrome', 'C VoiceOver, macOS Safari', 'D VoiceOver, iOS Safari', 'E TalkBack, Android Chrome'])
    const [desk, , , phone] = script.sets
    expect(stepsFor(script, 'Button', desk)).toEqual(['G1', 'G2', 'G3', 'G4'])
    expect(stepsFor(script, 'Button', phone)).toEqual(['G1', 'G2', 'G4'])
    expect(stepsFor(script, 'Combobox', phone)).toEqual(['G1', 'G2', 'G4', '2.1', '2.2', '2.3', '2.4', '2.5', '2.6'])
  })

  it('fails on a heading that names no component', () => {
    expect(() => readScript('### 1. Nothing\n', components)).toThrow(/names Nothing, which is no component/)
  })
})

describe('the manual results', () => {
  it('take a full row', () => {
    expect(manual({})).toEqual([expect.objectContaining({ version: '2.0.0', component: 'Combobox', step: '2.1', result: 'Pass' })])
  })

  it.each([
    ['no tester', { Tester: '' }, 'has no tester'],
    ['no date', { Date: '' }, 'has no date'],
    ['a day that is none', { Date: '2027-02-31' }, 'date 2027-02-31 is not a day'],
    ['no version', { Version: '' }, 'has no version'],
    ['a version never released', { Version: '9.9.9' }, 'version 9.9.9 is not a release'],
    ['no step', { Step: '' }, 'has no step'],
    ['a step the script has not', { Step: '99.1' }, 'step 99.1 is not a step for Combobox'],
    ["another component's step", { Step: '4.1' }, 'step 4.1 is not a step for Combobox'],
    ['an unknown component', { Component: 'Combo' }, 'Combo is not a component'],
    ['an unknown set', { Set: 'J' }, 'set J is not in the script'],
    ['another word for the result', { Result: 'OK' }, 'result OK is not one of'],
    ['a fail with no words', { Result: 'Fail' }, 'is a fail with no words heard'],
  ])('stop on %s, naming the line', (_, row, message) => {
    expect(() => manual({}, row)).toThrow(`docs/accessibility/manual-results.csv:3: ${message}`)
  })

  it('stop on the same step twice in a day, and on another header', () => {
    expect(() => manual({}, {})).toThrow('is the same step, set, version and day as line 2')
    expect(() => readManual('Version,Date\n', { script, components, versions })).toThrow('the first line is not')
  })

  it('read quoted fields: commas, quotes and line breaks, with the right line after them', () => {
    expect(parseCsv('a,"b, ""c""\nd"\ne,f\n')).toEqual([
      { line: 1, fields: ['a', 'b, "c"\nd'] },
      { line: 3, fields: ['e', 'f'] },
    ])
    expect(() => parseCsv('a,"b')).toThrow(/a quote is opened and not closed/)
  })
})

describe("a component's manual record", () => {
  const release = (version, ...leads) => ({ heading: `${version} (2027-01-01)`, version, bullets: leads.map((lead) => ({ lead })) })
  const record = (releases, ...rows) => manualRecord(manual(...rows), { script, releases, versions })

  it('counts the latest result of each step against the steps the set has', () => {
    const rows = [{}, { Date: '2027-02-01', Result: 'Fail', 'Words heard': 'nothing' }, { Step: '2.2' }, { Step: '2.3', Result: 'Could not do' }, { Step: '2.4', Result: 'Not tested' }]
    expect(record([release('2.0.0', 'Combobox')], ...rows)).toEqual({
      Combobox: [{ set: 'A', version: '2.0.0', date: '2027-02-01', steps: 9, passed: 1, failed: 1, couldNot: 1 }],
    })
  })

  it('has no counts once a later release changed the component', () => {
    expect(record([release('2.1.0', 'Combobox: a fix'), release('2.0.0')], {})).toEqual({ Combobox: [{ set: 'A', version: '2.0.0', date: '2027-01-31', changedIn: ['2.1.0'] }] })
    expect(record([release('Unreleased', 'Combobox')], {}).Combobox[0].changedIn).toEqual(['Unreleased'])
  })

  it('takes the newest version tested, and never adds an older one to it', () => {
    expect(record([], { Version: '1.0.0', Step: '2.2' }, {}).Combobox).toEqual([expect.objectContaining({ version: '2.0.0', passed: 1 })])
  })

  it('leaves out a component whose only rows say Not tested', () => {
    expect(record([], { Result: 'Not tested' })).toEqual({})
  })
})

describe('the recorded runs', () => {
  const vitest = {
    startTime: Date.UTC(2027, 0, 2),
    testResults: [
      { name: '/x/src/Button/Button.test.tsx', status: 'failed', assertionResults: [{ status: 'passed' }, { status: 'failed' }, { status: 'pending' }] },
      { name: '/x/src/Tag/Tag.test.tsx', status: 'failed', assertionResults: [] },
      { name: '/x/src/eslint/ast.test.ts', status: 'passed', assertionResults: [{ status: 'passed' }] },
    ],
  }
  const spec = (title, file, status, projectName = 'chromium') => ({ title, file, tests: [{ projectName, status }] })
  const playwright = (current, total, specs) => ({ config: { shard: total === 1 ? null : { current, total } }, stats: { startTime: '2027-01-03T10:00:00.000Z' }, suites: [{ specs: [], suites: [{ specs }] }] })

  it('count each component’s own tests; a file that did not run is a failure', () => {
    expect(componentRuns(vitest, components)).toEqual({ date: '2027-01-02', tests: { Button: { passed: 1, failed: 1, skipped: 1 }, Tag: { passed: 0, failed: 1, skipped: 0 } } })
    expect(() => componentRuns({ ...vitest, testResults: [] }, components)).toThrow(/no component's tests/)
  })

  it('count the browser tests, and the axe checks with their schemes and widths; a flaky test is a failure', () => {
    const report = playwright(1, 4, [spec('page: axe finds nothing · light · 390px', 'a.spec.ts', 'expected'), spec('page: axe finds nothing · dark · 1440px', 'a.spec.ts', 'flaky'), spec('a press', 'b.spec.ts', 'skipped')])
    expect(browserRuns(report)).toEqual([
      { engine: 'chromium', shard: '1/4', date: '2027-01-03', files: ['a.spec.ts', 'b.spec.ts'], all: { passed: 1, failed: 1, skipped: 1 }, axeChecks: { passed: 1, failed: 1, skipped: 0, schemes: ['light', 'dark'], widths: [390, 1440] } },
    ])
  })

  it('replace the same part, keep the others with their own commit, and drop parts cut another way', () => {
    const run = (commit, ...parts) => ({ commit, version: '2.0.0', source: commit, axe: '4', rules: { tags: [], off: [] }, components: null, specs: 2, browsers: parts.map(([engine, shard]) => ({ engine, shard })) })
    const parts = (r) => r.browsers.map((b) => `${b.engine} ${b.shard} ${b.commit}`)
    const first = recordRuns(null, run('a', ['chromium', '1/2'], ['chromium', '2/2'], ['firefox', '1/1']))
    const second = recordRuns(first, run('b', ['chromium', '2/2']))
    expect(parts(second)).toEqual(['chromium 1/2 a', 'chromium 2/2 b', 'firefox 1/1 a'])
    expect(parts(recordRuns(second, run('c', ['chromium', '1/1'])))).toEqual(['chromium 1/1 c', 'firefox 1/1 a'])
    expect(second.components).toBeNull()
  })
})

/** A repository of its own, small, with what the page is built from. */
function repository() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-accessibility-'))
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
    fs.writeFileSync(path.join(dir, file), text)
  }
  write('package.json', '{"version":"2.0.0"}')
  write('CHANGELOG.md', '## 2.0.0 (2027-01-01)\n\n- **Combobox** is new.\n')
  for (const file of ['index.json', SCRIPT_FILE, 'docs/accessibility/known-gaps.json']) write(file, fs.readFileSync(path.join(root, file), 'utf8'))
  write('docs/accessibility/manual-results.csv', `${COLUMNS.join(',')}\n`)
  write('src/Button/Button.tsx', 'export const a = 1\n')
  write('src/Button/README.md', 'Button\n')
  write('themes/one.json', '{}\n')
  const git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8' }).trim()
  git('init', '-q')
  git('add', '-A')
  git('commit', '-q', '-m', 'one')
  return { dir, write, commit: git('rev-parse', 'HEAD') }
}

describe('what the page is given', () => {
  it('has no result where none is recorded', () => {
    const { dir } = repository()
    expect(accessibilityData(dir)).toMatchObject({ version: '2.0.0', components: null, browsers: [], manual: {} })
  })

  it("marks a run as this version's only while the source is the one it ran on", () => {
    const { dir, write, commit } = repository()
    const source = sourceAt(dir, commit)
    expect(sourceNow(dir)).toBe(source)
    const recorded = recordRuns(null, { commit, version: '2.0.0', source, axe: '4', rules: { tags: [], off: [] }, components: { date: '2027-01-02', tests: {} }, browsers: [{ engine: 'chromium', shard: '1/1', files: ['a'] }], specs: 1 })
    write('docs/accessibility/results.json', JSON.stringify(recorded))
    write('src/Button/README.md', 'Button, in other words\n')
    expect(accessibilityData(dir)).toMatchObject({ components: { commit, isCurrent: true }, browsers: [{ isCurrent: true, files: 1 }] })
    write('src/Button/Button.tsx', 'export const a = 2\n')
    expect(accessibilityData(dir)).toMatchObject({ components: { commit, isCurrent: false }, browsers: [{ isCurrent: false }] })
  })

  it('stops on a manual row with no tester', () => {
    const { dir, write } = repository()
    write('docs/accessibility/manual-results.csv', csv({ Tester: '' }))
    expect(() => accessibilityData(dir)).toThrow('manual-results.csv:2: has no tester')
  })

  it('reads this checkout: its own manual results stand', () => {
    expect(accessibilityData(root).gaps.length).toBeGreaterThan(0)
  })
})
