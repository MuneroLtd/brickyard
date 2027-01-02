// @vitest-environment node
// Which tests a change runs (scripts/test-changed.mjs): the ones of what changed, never the whole suite by accident.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALWAYS, CHANGELOG_INPUTS, PACKAGE_READERS, lastPublished, leftOut, readsChangelog, readsIndex, select } from './test-changed.mjs'

/** A test that reads the changelog, by each way one does. */
const CHANGELOG_TESTS = {
  'apps/site/src/changelog.test.ts': "fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8')",
  'apps/site/src/pages/Accessibility.test.tsx': "import built from 'virtual:brickyard/accessibility'",
  'apps/site/src/pages/DocPage.test.tsx': "['/changelog/', 'Changelog']",
  'apps/site/src/routes.test.tsx': 'files = await prerender(TEMPLATE)',
}
/** A test that reads index.json and not the changelog, by each way one does. */
const INDEX_TESTS = {
  'apps/site/src/absent.test.ts': "import index from '@munero/brickyard/index.json'",
  'scripts/gen-llms-txt.test.mjs': "fs.readFileSync(path.join(root, 'index.json'), 'utf8')",
}
const FILES = {
  'src/Button/Button.tsx': "import { tid } from '../internal/testid'",
  'src/Button/Button.test.tsx': '',
  'src/Card/Card.tsx': "import { x } from './parts'",
  'src/Card/Card.test.tsx': '',
  'src/Card/parts.test.tsx': '',
  'src/internal/testid.ts': '',
  'src/internal/testid.test.ts': '',
  'src/index.test.tsx': '',
  'apps/site/src/usage.test.tsx': '',
  'scripts/ctl.test.mjs': '',
  'scripts/npmjs.mjs': '',
  'scripts/npmjs.test.mjs': '',
  'scripts/release.test.mjs': '',
  'scripts/test-changed.test.mjs': '',
  ...Object.fromEntries([...ALWAYS, ...PACKAGE_READERS].map((file) => [file, ''])),
  ...CHANGELOG_TESTS,
  ...INDEX_TESTS,
}
const chosen = (...changed) => select({ files: Object.keys(FILES), changed, read: (file) => FILES[file] }).filter((t) => !ALWAYS.includes(t))

describe('test-changed', () => {
  it('compares with the last release that was published, past a tag whose release failed', () => {
    expect(lastPublished(['v0.14.0', 'v0.13.0', 'v0.12.1'], ['0.12.1', '0.13.0'])).toBe('v0.13.0')
    expect(lastPublished(['v0.14.0'], ['0.13.0'])).toBeUndefined()
  })

  it("a component's file, its README and its CSS run that component's tests alone", () => {
    for (const file of ['Card.tsx', 'README.md', 'Card.module.css']) expect(chosen(`src/Card/${file}`)).toEqual(['src/Card/Card.test.tsx', 'src/Card/parts.test.tsx'])
  })

  it('its usage code or its example runs the test that compares the two as well', () => {
    expect(chosen('src/Button/meta.json')).toEqual(['apps/site/src/usage.test.tsx', 'src/Button/Button.test.tsx'])
  })

  it('a shared file runs its own test and the tests of the components that import it', () => {
    expect(chosen('src/internal/testid.ts')).toEqual(['src/Button/Button.test.tsx', 'src/internal/testid.test.ts'])
  })

  it('a script, the front door and a workflow run the tests named after them', () => {
    expect(chosen('scripts/npmjs.mjs')).toEqual(['scripts/npmjs.test.mjs'])
    expect(chosen('ctl.sh')).toEqual(['scripts/ctl.test.mjs'])
    for (const file of ['.forgejo/workflows/ci.yml', '.github/workflows/pull-request.yml']) expect(chosen(file), file).toEqual(['scripts/ctl.test.mjs'])
  })

  it('the changelog and the index run every test that reads them, and the reader the release notes test too', () => {
    const more = { 'index.json': Object.keys(INDEX_TESTS), 'scripts/changelog.mjs': ['scripts/release.test.mjs'] }
    for (const file of CHANGELOG_INPUTS) expect(chosen(file), file).toEqual([...Object.keys(CHANGELOG_TESTS), ...(more[file] ?? [])].sort())
  })

  it('reads each test once when the changelog and the index change together', () => {
    const seen = []
    select({ files: Object.keys(FILES), changed: CHANGELOG_INPUTS, read: (file) => (seen.push(file), FILES[file]) })
    expect(seen).toEqual([...new Set(seen)])
    expect(seen).toContain('apps/site/src/changelog.test.ts')
  })

  it('package.json runs the tests that hold something to its fields, and llms.txt none', () => {
    expect(chosen('package.json')).toEqual(PACKAGE_READERS)
    expect(chosen('llms.txt')).toEqual([])
  })

  it("a release's own files (version, changelog, index) run those tests alone, and the index test is never run twice", () => {
    expect(chosen('package.json', 'CHANGELOG.md', 'index.json', 'llms.txt', 'src/index.test.tsx')).toEqual([...new Set([...Object.keys(CHANGELOG_TESTS), ...Object.keys(INDEX_TESTS), ...PACKAGE_READERS])].sort())
  })

  it('tells the tests of this repository that read the changelog from the ones that do not', () => {
    const reads = (file) => readsChangelog(fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8'))
    const pages = ['Accessibility', 'Changelog', 'ComponentIndex', 'ComponentPage', 'DocPage', 'Landing'].map((name) => `apps/site/src/pages/${name}.test.tsx`)
    for (const file of [...pages, 'apps/site/src/changelog.test.ts', 'apps/site/src/routes.test.tsx', 'scripts/accessibility.test.mjs', 'scripts/check-copy.test.mjs']) expect(reads(file), file).toBe(true)
    for (const file of ['apps/site/src/pages/Start.test.tsx', 'apps/site/src/search/search.test.ts', 'scripts/release.test.mjs']) expect(reads(file), file).toBe(false)
  })

  it('knows every module the site makes from the changelog', () => {
    const made = fs.readFileSync(path.resolve(import.meta.dirname, '../apps/site/changelog-modules.ts'), 'utf8').match(/'virtual:brickyard\/[a-z-]+'/g)
    expect(made).toHaveLength(4)
    for (const name of made) expect(readsChangelog(`import x from ${name}`), name).toBe(true)
  })

  it('tells the tests of this repository that read index.json from the ones that do not', () => {
    const reads = (file) => readsIndex(fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8'))
    const site = ['absent', 'components', 'find', 'redirect', 'search/search'].map((name) => `apps/site/src/${name}.test.ts`)
    for (const file of [...site, 'scripts/gen-agent-docs.test.mjs', 'scripts/gen-llms-txt.test.mjs']) expect(reads(file), file).toBe(true)
    for (const file of ['apps/site/src/pages/Start.test.tsx', 'scripts/release.test.mjs']) expect(reads(file), file).toBe(false)
  })

  it("the scope's settings run this test, which holds their short list to the one here", () => {
    expect(chosen('ci/test-scope.conf')).toEqual(['scripts/test-changed.test.mjs'])
  })

  it('runs the test files it is handed beside its own, and leaves out a name that is no test here', () => {
    const got = select({ files: Object.keys(FILES), changed: [], read: () => '', also: ['src/Card/Card.test.tsx', 'src/index.test.tsx', 'tests/visual/site.spec.ts'] })
    expect(got.filter((t) => !ALWAYS.includes(t))).toEqual(['src/Card/Card.test.tsx'])
  })

  it('tells a browser test it leaves out from a name that is no test here', () => {
    const also = ['src/Card/Card.test.tsx', 'src/index.test.tsx', 'tests/visual/site.spec.ts', 'docs/gone.test.js']
    expect(leftOut(also, ['src/Card/Card.test.tsx'])).toEqual({ browser: ['tests/visual/site.spec.ts'], unknown: ['docs/gone.test.js'] })
  })

  it('ci/test-scope.conf names the same tests in its short list', () => {
    const conf = fs.readFileSync(path.resolve(import.meta.dirname, '../ci/test-scope.conf'), 'utf8')
    const section = conf.split('[short-list]\n')[1].split(/^\[/m)[0]
    expect([...section.matchAll(/^test: (.+)$/gm)].map((m) => m[1])).toEqual(ALWAYS)
  })

  it('the tests named here exist', () => {
    for (const file of [...ALWAYS, ...PACKAGE_READERS]) expect(fs.existsSync(path.resolve(import.meta.dirname, '..', file)), file).toBe(true)
  })
})
