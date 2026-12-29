#!/usr/bin/env node
// accessibility.mjs: what the site's accessibility page (/accessibility/) shows, from real runs and nothing else.
//
//   node scripts/accessibility.mjs record --commit <sha> [--vitest <report.json>] [--playwright <report.json> ...]
//     Writes the results of one run of each report to docs/accessibility/results.json, with the commit they ran on. Each
//     part (the component tests, and each engine's shard) replaces the same part recorded before; the others stay, each
//     with its own commit.
//   node scripts/accessibility.mjs check
//     Reads the manual results and the recorded ones, and fails naming what is wrong. The site's build does the same.
//
// The manual results (docs/accessibility/manual-results.csv) are written by people only. Nothing here writes that file.
//
// A run is of this version only while the source it ran on is the source now: each part keeps a fingerprint of src/ and
// themes/ at its commit, and a part whose fingerprint differs is marked as older. A manual result names a version; a
// component the changelog changed after that version is "changed since", and its result is not shown as a pass.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { changelogReleases, changesFor } from './changelog.mjs'
import { isMain } from './is-main.mjs'

const DIR = 'docs/accessibility'
export const SCRIPT_FILE = `${DIR}/manual-test-script.md`
export const MANUAL_FILE = `${DIR}/manual-results.csv`
export const RESULTS_FILE = `${DIR}/results.json`
export const GAPS_FILE = `${DIR}/known-gaps.json`

export const COLUMNS = ['Version', 'Date', 'Tester', 'Component', 'Set', 'Screen reader', 'Browser', 'System', 'Step', 'Result', 'Words heard']
export const RESULTS = ['Pass', 'Fail', 'Could not do', 'Not tested']

/** What a run tests: the source the package is built from, its READMEs aside. */
const TESTED = ['src', 'themes']
const isTested = (file) => !file.endsWith('.md')

const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8')

// ---- The manual test script -----------------------------------------------------------------------------------------

/** The cells of a markdown table's row, or null for any other line. */
const cells = (line) => (/^\|.*\|\s*$/.test(line) ? line.trim().slice(1, -1).split('|').map((c) => c.trim()) : null)

/**
 * The manual test script's sets and steps. A step belongs to every component (G1) or to the ones its section's heading
 * names. One that opens with [keys] needs a keyboard, so the phone sets leave it out; one for D and E is theirs alone.
 */
export function readScript(text, components) {
  const sets = []
  const steps = []
  let section = null
  for (const line of text.split('\n')) {
    if (line.startsWith('#')) {
      const names = /^### \d+\. (.+)$/.exec(line)?.[1]
      section = line === '## Every component' ? 'every' : names ? names.split(/, then |, /) : null
      for (const name of names ? section : []) if (!components.includes(name)) throw new Error(`${SCRIPT_FILE}: "${line}" names ${name}, which is no component`)
      continue
    }
    const row = cells(line)
    if (row === null) continue
    if (/^[A-Z]$/.test(row[0])) sets.push({ id: row[0], reader: row[1], browser: row[2], phone: /iOS|Android/.test(row[1]) })
    else if (section !== null && /^(?:G\d+|\d+\.\d+)$/.test(row[0])) steps.push({ id: row[0], components: section === 'every' ? null : section, on: row[1].startsWith('**[keys]**') ? 'keyboard' : row[1].startsWith('On D and E:') ? 'phone' : 'all' })
  }
  if (sets.length === 0 || steps.length === 0) throw new Error(`${SCRIPT_FILE} has no sets or no steps`)
  return { sets, steps }
}

/** The ids of the steps a component has in a set. */
export const stepsFor = (script, component, set) =>
  script.steps.filter((s) => (s.components === null || s.components.includes(component)) && s.on !== (set.phone ? 'keyboard' : 'phone')).map((s) => s.id)

// ---- The manual results ---------------------------------------------------------------------------------------------

/** The rows of a CSV file (RFC 4180: a quoted field may hold commas, quotes written twice and line breaks), each with its line. */
export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  let line = 1
  let start = 1
  const endRow = () => {
    row.push(field)
    if (row.some((f) => f.trim() !== '')) rows.push({ line: start, fields: row })
    row = []
    field = ''
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '\n') line++
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i + 1] === '"') field += text[++i]
      else quoted = false
    } else if (c === '"' && field === '') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      endRow()
      start = line
    } else if (c !== '\r') field += c
  }
  if (quoted) throw new Error(`${MANUAL_FILE}:${start}: a quote is opened and not closed`)
  endRow()
  return rows
}

const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text) && new Date(`${text}T00:00:00Z`).toISOString().startsWith(text)

/** The manual results, checked: throws with a line for every row that cannot stand as evidence. */
export function readManual(text, { script, components, versions }) {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''))
  if (JSON.stringify(header?.fields.map((f) => f.trim())) !== JSON.stringify(COLUMNS)) throw new Error(`${MANUAL_FILE}: the first line is not "${COLUMNS.join(',')}"`)
  const problems = []
  const seen = new Map()
  const results = rows.map(({ line, fields }) => {
    const say = (what) => problems.push(`${MANUAL_FILE}:${line}: ${what}`)
    if (fields.length !== COLUMNS.length) say(`has ${fields.length} columns, not ${COLUMNS.length}`)
    const [version, date, tester, component, set, reader, browser, system, step, result, words] = COLUMNS.map((_, i) => (fields[i] ?? '').trim())
    if (version === '') say('has no version')
    else if (!versions.includes(version)) say(`version ${version} is not a release in CHANGELOG.md, nor this one`)
    if (date === '') say('has no date')
    else if (!isDate(date)) say(`date ${date} is not a day written as 2027-01-31`)
    if (tester === '') say('has no tester')
    const known = script.sets.find((s) => s.id === set)
    if (!known) say(set === '' ? 'has no set' : `set ${set} is not in the script`)
    if (!components.includes(component)) say(component === '' ? 'has no component' : `${component} is not a component`)
    else if (step === '') say('has no step')
    else if (!script.steps.some((s) => s.id === step && (s.components === null || s.components.includes(component)))) say(`step ${step} is not a step for ${component} in the script`)
    if (!RESULTS.includes(result)) say(result === '' ? 'has no result' : `result ${result} is not one of ${RESULTS.join(', ')}`)
    if (result === 'Fail' && words === '') say('is a fail with no words heard')
    const key = [version, date, component, set, step].join('|')
    if (seen.has(key)) say(`is the same step, set, version and day as line ${seen.get(key)}`)
    else seen.set(key, line)
    return { version, date, component, set, reader, browser, system, step, result }
  })
  if (problems.length) throw new Error(problems.join('\n'))
  return results
}

/**
 * Each component's manual results in each set it was tested in: from the newest version tested there, the latest result
 * of each step, counted against the steps the set has. `changedIn` is the releases that changed the component after that
 * version: its counts are left out, so an old pass is never shown for changed code.
 */
export function manualRecord(results, { script, releases, versions }) {
  const age = (version) => versions.indexOf(version)
  const record = {}
  for (const component of new Set(results.map((r) => r.component))) {
    const sets = []
    for (const set of script.sets) {
      const rows = results.filter((r) => r.component === component && r.set === set.id && r.result !== 'Not tested')
      if (rows.length === 0) continue
      const version = rows.map((r) => r.version).sort((a, b) => age(a) - age(b))[0]
      const latest = new Map()
      for (const r of rows.filter((r) => r.version === version).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) latest.set(r.step, r)
      const date = [...latest.values()].map((r) => r.date).sort().at(-1)
      const changedIn = changesFor(releases, component)
        .map((r) => r.version)
        .filter((v) => v === 'Unreleased' || (age(v) !== -1 && age(v) < age(version)))
      const count = (result) => [...latest.values()].filter((r) => r.result === result).length
      sets.push({
        set: set.id,
        version,
        date,
        ...(changedIn.length ? { changedIn } : { steps: new Set([...stepsFor(script, component, set), ...latest.keys()]).size, passed: count('Pass'), failed: count('Fail'), couldNot: count('Could not do') }),
      })
    }
    if (sets.length) record[component] = sets
  }
  return record
}

// ---- The recorded runs ----------------------------------------------------------------------------------------------

const fingerprint = (files) =>
  createHash('sha256')
    .update(
      files
        .filter(([file]) => isTested(file))
        .map(([file, blob]) => `${file} ${blob}\n`)
        .sort()
        .join(''),
    )
    .digest('hex')
    .slice(0, 16)

/** The fingerprint of the source at a commit, from git's own ids of the files. */
export function sourceAt(root, commit) {
  const out = execFileSync('git', ['-C', root, 'ls-tree', '-r', '-z', commit, '--', ...TESTED], { encoding: 'utf8', maxBuffer: 1 << 26 })
  return fingerprint(
    out
      .split('\0')
      .filter(Boolean)
      .map((l) => /^\d+ blob ([0-9a-f]+)\t([\s\S]+)$/.exec(l))
      .map((m) => [m[2], m[1]]),
  )
}

/** The same fingerprint from the files on disk: the site is built where there is no git. */
export function sourceNow(root) {
  const files = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const file = `${dir}/${e.name}`
      if (e.isDirectory()) walk(file)
      else {
        const body = fs.readFileSync(path.join(root, file))
        files.push([file, createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')])
      }
    }
  }
  for (const dir of TESTED) walk(dir)
  return fingerprint(files)
}

/** Vitest's JSON report as the component tests' part: each component's tests by result, from src/<Name>/. */
export function componentRuns(report, components) {
  const tests = {}
  for (const file of report.testResults) {
    const name = /(?:^|\/)src\/([A-Za-z0-9]+)\/[^/]+\.test\.tsx?$/.exec(file.name)?.[1]
    if (name === undefined || !components.includes(name)) continue
    const own = (tests[name] ??= { passed: 0, failed: 0, skipped: 0 })
    if (file.status === 'failed' && file.assertionResults.length === 0) own.failed++ // the file itself did not run
    for (const { status } of file.assertionResults) own[status === 'passed' ? 'passed' : status === 'failed' ? 'failed' : 'skipped']++
  }
  if (Object.keys(tests).length === 0) throw new Error("the Vitest report has no component's tests (src/<Name>/<Name>.test.tsx)")
  return { date: new Date(report.startTime).toISOString().slice(0, 10), tests }
}

const add = (counts, status) => {
  counts[status === 'expected' ? 'passed' : status === 'skipped' ? 'skipped' : 'failed']++
}

/**
 * Playwright's JSON report as one part for each engine: every browser test by result, and the axe checks among them (a
 * title that says "axe finds"), with the schemes and widths their titles name. A flaky test, which passed only when it
 * was run again, counts as failed.
 */
export function browserRuns(report) {
  const parts = {}
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        const part = (parts[test.projectName] ??= { files: [], all: { passed: 0, failed: 0, skipped: 0 }, axeChecks: { passed: 0, failed: 0, skipped: 0, schemes: [], widths: [] } })
        if (!part.files.includes(spec.file)) part.files.push(spec.file)
        add(part.all, test.status)
        if (!/\baxe finds\b/.test(spec.title)) continue
        add(part.axeChecks, test.status)
        const words = spec.title.split(' · ')
        part.axeChecks.schemes = [...new Set([...part.axeChecks.schemes, ...words.filter((w) => w === 'light' || w === 'dark')])].sort().reverse()
        part.axeChecks.widths = [...new Set([...part.axeChecks.widths, ...words.flatMap((w) => (/^\d+(?=px$)/.exec(w) ?? []).map(Number))])].sort((a, b) => a - b)
      }
    }
    for (const inner of suite.suites ?? []) walk(inner)
  }
  for (const suite of report.suites) walk(suite)
  const shard = report.config.shard ? `${report.config.shard.current}/${report.config.shard.total}` : '1/1'
  const date = new Date(report.stats.startTime).toISOString().slice(0, 10)
  if (Object.keys(parts).length === 0) throw new Error('the Playwright report has no test')
  return Object.entries(parts).map(([engine, counts]) => ({ engine, shard, date, ...counts }))
}

/** Puts one run's reports into the results recorded so far. */
export function recordRuns(before, { commit, version, source, axe, rules, components, browsers, specs }) {
  const from = { commit, version, source, axe }
  const kept = (before?.browsers ?? []).filter((b) => !browsers.some((n) => n.engine === b.engine && (n.shard === b.shard || n.shard.split('/')[1] !== b.shard.split('/')[1])))
  return {
    components: components ? { ...from, ...rules, ...components } : (before?.components ?? null),
    browsers: [...kept, ...browsers.map((b) => ({ ...from, specs, ...b }))].sort((a, b) => (`${a.engine} ${a.shard}` < `${b.engine} ${b.shard}` ? -1 : 1)),
  }
}

// ---- What the page shows --------------------------------------------------------------------------------------------

/** Everything the accessibility page shows, checked. Throws on a manual row that cannot stand as evidence. */
export function accessibilityData(root) {
  const { version } = JSON.parse(read(root, 'package.json'))
  const components = JSON.parse(read(root, 'index.json')).components.map((c) => c.name)
  const releases = changelogReleases(read(root, 'CHANGELOG.md'))
  const script = readScript(read(root, SCRIPT_FILE), components)
  // Newest first; the version being built may not be in the changelog yet.
  const versions = [...new Set([version, ...releases.map((r) => r.version).filter((v) => /^\d/.test(v))])]
  const manual = readManual(read(root, MANUAL_FILE), { script, components, versions })
  const file = path.join(root, RESULTS_FILE)
  const results = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
  const source = sourceNow(root)
  const part = (p) => {
    const { source: ranOn, files, ...shown } = p
    return { ...shown, ...(files ? { files: files.length } : {}), isCurrent: ranOn === source }
  }
  return {
    version,
    sets: script.sets.map(({ id, reader, browser }) => ({ id, reader, browser })),
    components: results?.components ? part(results.components) : null,
    browsers: (results?.browsers ?? []).map(part),
    manual: manualRecord(manual, { script, releases, versions }),
    gaps: JSON.parse(read(root, GAPS_FILE)),
  }
}

function main(args) {
  const root = path.resolve(import.meta.dirname, '..')
  const [command, ...rest] = args
  if (command === 'check' && rest.length === 0) {
    const data = accessibilityData(root)
    console.log(`accessibility: ${Object.keys(data.manual).length} components with a manual result, ${data.components ? 'component tests recorded' : 'no component tests recorded'}, ${data.browsers.length} browser runs recorded`)
    return
  }
  const given = { commit: [], vitest: [], playwright: [] }
  for (let i = 0; i < rest.length; i += 2) {
    const list = given[rest[i].replace(/^--/, '')]
    if (!list || rest[i + 1] === undefined) throw new Error(`unknown argument ${rest[i]}`)
    list.push(rest[i + 1])
  }
  if (command !== 'record' || given.commit.length !== 1 || given.vitest.length > 1 || given.vitest.length + given.playwright.length === 0) {
    throw new Error('usage: accessibility.mjs check | record --commit <sha> [--vitest <report.json>] [--playwright <report.json> ...]')
  }
  const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim()
  const commit = git('rev-parse', '--verify', `${given.commit[0]}^{commit}`)
  const at = (file) => JSON.parse(git('show', `${commit}:${file}`))
  const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
  const names = at('index.json').components.map((c) => c.name)
  const file = path.join(root, RESULTS_FILE)
  const next = recordRuns(fs.existsSync(file) ? json(file) : null, {
    commit,
    version: at('package.json').version,
    source: sourceAt(root, commit),
    axe: at('package-lock.json').packages['node_modules/axe-core'].version,
    rules: at('src/test/axe-rules.json'),
    components: given.vitest[0] ? componentRuns(json(given.vitest[0]), names) : null,
    browsers: given.playwright.flatMap((f) => browserRuns(json(f))),
    specs: git('ls-tree', '--name-only', commit, 'tests/visual/').split('\n').filter((f) => f.endsWith('.spec.ts')).length,
  })
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`)
  console.log(`wrote ${RESULTS_FILE} at ${commit.slice(0, 7)}`)
}

if (isMain(import.meta.url)) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
