// @vitest-environment node
// check-eslint-plugin.mjs: the built lint plugin must load in plain Node and report through both configs.
// Watched failing here on the failures it exists for, each a plugin module written to a fresh folder: one that throws
// on import (a module the bundle left unresolvable), one missing a rule, one with the wrong meta, and ones whose
// configs turn a rule off or give it the wrong severity; and passing a plugin that does what the real one does. The cases call
// checkEslintPlugin in this process, so ESLint and the parser load once for the file; one case runs the script as
// npm run build does, for its exit code.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkEslintPlugin } from './check-eslint-plugin.mjs'

const root = path.resolve(import.meta.dirname, '..')
const checker = path.join(import.meta.dirname, 'check-eslint-plugin.mjs')
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version

/** A plugin module with every rule, each reporting its fault in the checked file, edited by edit(). */
function plugin(edit = (s) => s) {
  const source = `
const on = (type, matches) => ({ meta: { type: 'problem', schema: [] }, create: (context) => ({ [type](node) { if (matches(node, context)) context.report({ node, message: 'fault' }) } }) })
const reason = { meta: { type: 'problem', schema: [] }, create: (context) => ({ Program() { for (const c of context.sourceCode.getAllComments()) context.report({ loc: c.loc, message: 'no reason' }) } }) }
const rules = {
  'testid-scheme': on('JSXAttribute', (n) => n.name.name === 'testId' && n.value?.value === 'Save'),
  'interactive-needs-handle': on('JSXElement', (n) => n.openingElement.name.name === 'Button' && n.children.every((c) => c.type !== 'JSXText')),
  'prefer-component': on('JSXOpeningElement', (n) => n.name.name === 'button' || n.name.name === 'table'),
  'no-hard-coded-style': on('JSXAttribute', (n) => n.name.name === 'style'),
  'no-hard-coded-class': on('JSXAttribute', (n) => n.name.name === 'className'),
  'no-internal-class': on('Literal', (n) => n.value === '.by-Button-root'),
  'exception-needs-reason': reason,
}
const plugin = { meta: { name: '@munero/brickyard/eslint', namespace: 'brickyard', version: '${version}' }, rules, configs: {} }
const all = (added) => Object.fromEntries(Object.keys(rules).map((name, i) => ['brickyard/' + name, i < 2 ? 'error' : added]))
plugin.configs.recommended = { plugins: { brickyard: plugin }, rules: { ...all('warn') } }
plugin.configs.strict = { plugins: { brickyard: plugin }, rules: { ...all('error') } }
export default plugin
`
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-eslint-plugin-'))
  const file = path.join(dir, 'eslint.js')
  fs.writeFileSync(file, edit(source))
  return file
}
const run = (file) => spawnSync(process.execPath, [checker, file], { encoding: 'utf8', cwd: root })

describe('check-eslint-plugin', () => {
  it('passes a plugin that loads, names itself and reports every fault through both configs', async () => {
    expect(await checkEslintPlugin(plugin())).toBeNull()
  })

  it('fails a module that does not load in Node', async () => {
    expect(await checkEslintPlugin(plugin((s) => "import 'node:no-such-builtin'\n" + s))).toMatch(/does not load in Node/)
  })

  it('fails a plugin missing a rule', async () => {
    expect(await checkEslintPlugin(plugin((s) => s.replace(/  'interactive-needs-handle': .*\n/, '')))).toMatch(/has rules \["exception-needs-reason","no-hard-coded-class"/)
  })

  it("fails a plugin whose meta has no version, or another one (ESLint's cache keys on it)", async () => {
    expect(await checkEslintPlugin(plugin((s) => s.replace(`version: '${version}'`, "version: '0.0.0'")))).toMatch(/meta is/)
  })

  it('fails a recommended config that leaves a rule off', async () => {
    expect(await checkEslintPlugin(plugin((s) => s.replace("...all('warn')", "...all('warn'), 'brickyard/interactive-needs-handle': 'off'")))).toMatch(/reported \["brickyard\/testid-scheme:2:2","brickyard\/prefer-component:4:1".* through configs.recommended/)
  })

  it('fails a recommended config that has an added rule as an error, and a strict one that has it as a warning', async () => {
    expect(await checkEslintPlugin(plugin((s) => s.replace("...all('warn')", "...all('error')")))).toMatch(/through configs.recommended/)
    expect(await checkEslintPlugin(plugin((s) => s.replace("...all('error')", "...all('warn')")))).toMatch(/through configs.strict/)
  })

  it('as a script (npm run build), exits 1 and names what is wrong', () => {
    const r = run(plugin((s) => s.replace(/  'interactive-needs-handle': .*\n/, '')))
    expect(r.stderr).toMatch(/eslint plugin: .* has rules \["exception-needs-reason","no-hard-coded-class"/)
    expect(r.status).toBe(1)
  })
})
