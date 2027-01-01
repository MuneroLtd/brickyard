// @vitest-environment node
// Which tests a change runs (scripts/test-changed.mjs): the ones of what changed, never the whole suite by accident.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALWAYS, CHANGELOG_READERS, lastPublished, leftOut, select } from './test-changed.mjs'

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
  ...Object.fromEntries([...ALWAYS, ...CHANGELOG_READERS].map((file) => [file, ''])),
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
    expect(chosen('.forgejo/workflows/ci.yml')).toEqual(['scripts/ctl.test.mjs'])
  })

  it('a release\'s own files (version, changelog, index) add only the tests of what the site reads from the changelog, and the index test is never run twice', () => {
    expect(chosen('package.json', 'CHANGELOG.md', 'index.json', 'llms.txt', 'src/index.test.tsx')).toEqual(CHANGELOG_READERS)
    for (const file of ['CHANGELOG.md', 'index.json', 'scripts/changelog.mjs', 'apps/site/changelog-modules.ts']) expect(chosen(file), file).toEqual(CHANGELOG_READERS)
    expect(chosen('package.json', 'llms.txt')).toEqual([])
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

  it('the tests that always run exist', () => {
    for (const file of [...ALWAYS, ...CHANGELOG_READERS]) expect(fs.existsSync(path.resolve(import.meta.dirname, '..', file)), file).toBe(true)
  })
})
