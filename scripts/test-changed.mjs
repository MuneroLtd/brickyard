// test-changed.mjs [--list] [since]: runs the tests of what changed since a commit: the one named, else TEST_SINCE, else the
// last published release before HEAD. TEST_FILES (separated by spaces) names test files to run beside them. --list starts nothing.
// ./ctl.sh test:unit runs it (npm run test:changed), for a pull request and for a release.
//
// `vitest --changed` is not used: the tests read many files as text (READMEs, meta.json, stylesheets), so
// vitest.config.ts has to answer a change to one of those with the whole suite, and every release changes some.
//
// The last published release, not the last tag: a tag whose release failed was never published, and what failed there or
// never ran has to stay in the selection. npm's list of versions says which were published; no answer stops the run.
// With no published tag before HEAD, the history's first commit is the base: this history begins at a published release.
//
// What runs:
//   - a changed test file, and every test beside a changed file: in src/<Name>/ or src/eslint/, or named after it
//   - for a changed file that components share (src/internal, src/testing...), the tests of the components importing it
//   - for the changelog, index.json or package.json, the tests that read them
//   - the short tests that hold the whole repository's text to its rules (ALWAYS)
// More than half of all test files is refused, and said: that is the whole suite under another name.
// src/index.test.tsx is left out: npm run index:check runs it on its own.
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { isMain } from './is-main.mjs'

export const ALWAYS = [
  'scripts/changelog.test.mjs',
  'scripts/component-css.test.mjs',
  'scripts/index-schema.test.mjs',
  'scripts/index-words.test.mjs',
  'scripts/package-contents.test.mjs',
  'scripts/package-json.test.mjs',
  'src/eslint/noInternalClass.test.ts',
  'apps/site/src/docs/build.test.ts',
]
/** What the site builds its release line, labels, recent changes, release summaries and accessibility page from. */
export const CHANGELOG_INPUTS = ['CHANGELOG.md', 'index.json', 'scripts/changelog.mjs', 'apps/site/changelog-modules.ts']
/**
 * Whether a test reads those files: by name, through a module the site's build makes from them, or by rendering
 * /changelog/ or every route. No import leads from the files to most of these tests, so the text says it.
 */
export const readsChangelog = (text) => /CHANGELOG\.md'|'\/changelog\/'|\bprerender\(|virtual:brickyard\/(?:accessibility|component-changes|latest-release|recent-labels|release-summaries)'/.test(text)
/** Whether a test reads index.json itself, as the package's users import it or from the repository's root. */
export const readsIndex = (text) => /'@munero\/brickyard\/index\.json'|'(?:\.\.\/)*index\.json'/.test(text)
/**
 * The tests that hold something else to a field of package.json: the version and the results on the accessibility page,
 * the peers that Get started names, the scripts run side by side, the image's Node version, the development-only
 * packages. What is generated from it (llms.txt, agent-docs/, the lint plugin's version) has a check of its own.
 */
export const PACKAGE_READERS = [
  'apps/site/src/pages/Accessibility.test.tsx',
  'apps/site/src/pages/Start.test.tsx',
  'scripts/accessibility.test.mjs',
  'scripts/side-by-side.test.mjs',
  'scripts/staging-image.test.mjs',
  'src/formSchema/no-validator.test.ts',
]
/** The largest share of the test files one change may run. */
const MOST = 0.5
const INDEX = 'src/index.test.tsx'
const isTest = (file) => /\.test\.(?:tsx?|mjs)$/.test(file)
const stem = (file) => path.posix.basename(file).replace(/(?:\.module)?\.[^.]+$/, '')

/**
 * The test files to run. `files` is every tracked file, `changed` the changed ones, `read(file)` a file's text, `also` test files to add.
 */
export function select({ files, changed, read, also = [] }) {
  const tests = files.filter((file) => isTest(file) && /^(?:src|scripts|apps\/site\/src)\//.test(file))
  const chosen = new Set([...ALWAYS, ...also])
  const inFolder = (folder) => tests.filter((t) => t.startsWith(`${folder}/`)).forEach((t) => chosen.add(t))
  const component = (file) => /^src\/([A-Z][^/]*|eslint|formSchema)\//.exec(file)?.[1]
  // Each test is read once, however many of the files it may read have changed.
  if (changed.some((file) => CHANGELOG_INPUTS.includes(file))) {
    const index = changed.includes('index.json')
    for (const t of tests) {
      const text = read(t)
      if (readsChangelog(text) || (index && readsIndex(text))) chosen.add(t)
    }
  }
  for (const file of changed) {
    if (isTest(file)) chosen.add(file)
    const own = component(file)
    if (own !== undefined) {
      inFolder(`src/${own}`)
      // The usage code on the component's page is held to its example.
      if (/(?:meta\.json|\.catalogue\.tsx)$/.test(file)) chosen.add('apps/site/src/usage.test.tsx')
      continue
    }
    const dir = path.posix.dirname(file)
    for (const t of tests) if (path.posix.dirname(t) === dir && path.posix.basename(t).startsWith(`${stem(file)}.`)) chosen.add(t)
    if (/^src\/.+\.(?:tsx?|css)$/.test(file) && !isTest(file) && stem(file) !== 'index') {
      const importsIt = new RegExp(`from '\\.\\.?/(?:[^']*/)?${stem(file)}(?:\\.module\\.css)?'`)
      for (const f of files) {
        const user = component(f)
        if (user !== undefined && /\.tsx?$/.test(f) && !isTest(f) && !f.includes('.catalogue.') && importsIt.test(read(f))) inFolder(`src/${user}`)
      }
    }
    // A release's notes are taken from the changelog by the same reader.
    if (file === 'scripts/changelog.mjs') chosen.add('scripts/release.test.mjs')
    if (file === 'package.json') PACKAGE_READERS.forEach((t) => chosen.add(t))
    // Its short list is held equal to ALWAYS.
    if (file === 'ci/test-scope.conf') chosen.add('scripts/test-changed.test.mjs')
    if (/^(?:ctl\.sh$|\.forgejo\/|\.github\/workflows\/)/.test(file)) chosen.add('scripts/ctl.test.mjs')
    if (/^(?:Dockerfile|\.dockerignore|\.gitattributes|deploy\/.*)$/.test(file)) chosen.add('scripts/staging-image.test.mjs')
  }
  chosen.delete(INDEX)
  const known = new Set(tests)
  return [...chosen].filter((t) => known.has(t)).sort()
}

/** The files of `also` that `chosen` leaves out: browser tests, and names that are no test here. */
export function leftOut(also, chosen) {
  const left = also.filter((file) => !chosen.includes(file) && file !== INDEX)
  const isBrowser = (file) => /^tests\/visual\/.+\.spec\.ts$/.test(file)
  return { browser: left.filter(isBrowser), unknown: left.filter((file) => !isBrowser(file)) }
}

/** The newest tag whose version is published. `tags` is newest first. */
export const lastPublished = (tags, versions) => tags.find((tag) => versions.includes(tag.slice(1)))

const published = () => JSON.parse(execFileSync('npm', ['view', '@munero/brickyard', 'versions', '--json', '--registry', 'https://registry.npmjs.org', '--@munero:registry=https://registry.npmjs.org'], { encoding: 'utf8' }))

/** The first commit, or undefined in a shallow clone, whose oldest commit is not the first. */
const firstCommit = () => (git('rev-parse', '--is-shallow-repository') === 'true' ? undefined : git('rev-list', '--max-parents=0', 'HEAD').split('\n').at(-1))

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()

function main(args) {
  const list = args.includes('--list')
  const base = args.find((arg) => arg !== '--list') || process.env.TEST_SINCE || lastPublished(git('tag', '--list', 'v[0-9]*', '--sort=-v:refname', '--no-contains', 'HEAD').split('\n'), published()) || firstCommit()
  if (!base) {
    console.error('test-changed: no published release tag to compare with in a shallow clone. Fetch the whole history, or name a commit: node scripts/test-changed.mjs <commit>')
    return 1
  }
  const lines = (text) => text.split('\n').filter(Boolean)
  const files = lines(git('ls-files')).filter((file) => fs.existsSync(file))
  const changed = lines(git('diff', '--name-only', base, 'HEAD'))
  const also = (process.env.TEST_FILES ?? '').split(/\s+/).filter(Boolean)
  const chosen = select({ files, changed, read: (file) => fs.readFileSync(file, 'utf8'), also })
  const all = files.filter(isTest).length
  console.log(`${list ? 'test:unit: would run the tests of' : 'test-changed:'} ${changed.length} files changed since ${base}; ${chosen.length} of ${all} test files:\n  ${chosen.join('\n  ')}`)
  const { browser, unknown } = leftOut(also, chosen)
  if (browser.length > 0) console.log(`test-changed: browser tests named and not run here, they are started by hand: ${browser.join(' ')}`)
  if (unknown.length > 0) {
    console.error(`test-changed: refused: TEST_FILES names what is no test file here: ${unknown.join(' ')}`)
    return 1
  }
  if (chosen.length > all * MOST) {
    console.error('test-changed: refused: that is nearly the whole suite. Name a nearer commit: node scripts/test-changed.mjs <commit>')
    return 1
  }
  if (list) return 0
  return spawnSync('npx', ['vitest', 'run', ...chosen], { stdio: 'inherit' }).status ?? 1
}

if (isMain(import.meta.url)) process.exit(main(process.argv.slice(2)))
