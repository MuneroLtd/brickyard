// @vitest-environment node
// The built site has a page for every component in index.json and each page renders every one of that
// component's catalogue states (index.json measured.states, which npm run index:check holds to each *.catalogue.tsx);
// a state missing from a page, a state on a page that the catalogue no longer has, or a missing page fails naming it.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { checkComponentPages } from './check-component-pages.mjs'

const temps = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

const INDEX = {
  components: [
    { name: 'Tag', measured: { states: [{ name: 'chip' }, { name: 'pill & "dot"' }] } },
    { name: 'Kbd', measured: { states: [{ name: 'a key' }] } },
  ],
}

const escape = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const pageWith = (names) => `<!doctype html><main><ul>${names.map((n) => `<li data-catalogue-state="${escape(n)}">${escape(n)}</li>`).join('')}</ul></main>`

/** A built site folder: each component's page holding the given state names. */
function site(pages) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-component-pages-'))
  temps.push(dir)
  for (const [slug, names] of Object.entries(pages)) {
    fs.mkdirSync(path.join(dir, 'components', slug), { recursive: true })
    fs.writeFileSync(path.join(dir, 'components', slug, 'index.html'), pageWith(names))
  }
  return dir
}

describe('checkComponentPages', () => {
  it('passes when every component has its page and every page every state, once', () => {
    expect(checkComponentPages(site({ tag: ['chip', 'pill & "dot"'], kbd: ['a key'] }), INDEX)).toEqual([])
  })

  it('names a state the page does not render', () => {
    expect(checkComponentPages(site({ tag: ['chip'], kbd: ['a key'] }), INDEX)).toEqual(['/components/tag/: no state "pill & "dot"" (Tag.catalogue.tsx has it)'])
  })

  it('names a state the page renders that the catalogue does not have', () => {
    expect(checkComponentPages(site({ tag: ['chip', 'pill & "dot"', 'gone'], kbd: ['a key'] }), INDEX)).toEqual(['/components/tag/: state "gone" is not in Tag.catalogue.tsx'])
  })

  it('names a state rendered twice and a component with no page', () => {
    expect(checkComponentPages(site({ tag: ['chip', 'chip', 'pill & "dot"'] }), INDEX)).toEqual(['/components/tag/: state "chip" is shown 2 times', '/components/kbd/: no page (components/kbd/index.html)'])
  })

  it('exits non-zero naming each problem when run on a built site, and 0 when it is whole', () => {
    const run = (dir) => spawnSync(process.execPath, [path.join(import.meta.dirname, 'check-component-pages.mjs'), dir, '--index', path.join(dir, 'index.json')], { encoding: 'utf8' })
    const bad = site({ tag: ['chip'], kbd: ['a key'] })
    fs.writeFileSync(path.join(bad, 'index.json'), JSON.stringify(INDEX))
    const failed = run(bad)
    expect(failed.status).toBe(1)
    expect(failed.stderr).toContain('/components/tag/: no state "pill & "dot""')
    const good = site({ tag: ['chip', 'pill & "dot"'], kbd: ['a key'] })
    fs.writeFileSync(path.join(good, 'index.json'), JSON.stringify(INDEX))
    const passed = run(good)
    expect(passed.stderr).toBe('')
    expect(passed.status).toBe(0)
  })
})
