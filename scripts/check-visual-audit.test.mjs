// check-visual-audit.mjs: the published audit must run from each function's own source, as page.evaluate sends it.
// Watched failing here on the failures it exists for: a module-level constant one function leans on, and a missing export.
// The checks run in this process (checkVisualAudit), so jsdom loads once for the file rather than once per spawned run;
// one spawned run proves the command's exit code and message, on the case that fails before jsdom loads. The command's
// passing run is npm run build's own step against dist/visual-audit/audit.js.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { afterAll, describe, expect, it } from 'vitest'
import { checkVisualAudit } from './check-visual-audit.mjs'

const root = path.resolve(import.meta.dirname, '..')
const checker = path.join(import.meta.dirname, 'check-visual-audit.mjs')
const source = fs.readFileSync(path.join(root, 'tests/visual/audit.ts'), 'utf8')
// Inside the project: Vitest loads a module from outside it only through its own resolver, which refuses a temp path.
// Under node_modules it is imported as Node imports it, so each function's toString() is the compiled text unchanged.
const cache = path.join(root, 'node_modules/.cache')
const dirs = []
afterAll(() => {
  for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true })
})

/** The audit compiled as tsconfig.audit.json does (ES2022, ES modules), after edit(), into a fresh folder. */
function build(edit = (s) => s) {
  const out = ts.transpileModule(edit(source), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  fs.mkdirSync(cache, { recursive: true })
  const dir = fs.mkdtempSync(path.join(cache, 'by-visual-audit-'))
  dirs.push(dir)
  const file = path.join(dir, 'audit.js')
  fs.writeFileSync(file, out)
  return file
}

describe('check-visual-audit', () => {
  it('passes the audit as it is', async () => {
    expect(await checkVisualAudit(build())).toEqual([])
  })

  it('fails when a function reads a module-level constant (page.evaluate would throw a ReferenceError)', async () => {
    const failures = await checkVisualAudit(build((s) => s.replace('export function pageOverflow', 'const SLACK = 1\nexport function pageOverflow').replace('if (d.scrollWidth <= vw + 1) return null', 'if (d.scrollWidth <= vw + SLACK) return null')))
    expect(failures).toHaveLength(1)
    expect(failures[0]).toMatch(/pageOverflow does not run from its own source in a page: .*SLACK/)
  })

  it('fails when an export is missing', async () => {
    expect(await checkVisualAudit(build((s) => s.replace('export function proseTwins', 'function proseTwins')))).toEqual([expect.stringMatching(/does not export proseTwins$/)])
  })

  it('the command exits 1 and prints each failure on stderr', () => {
    const r = spawnSync(process.execPath, [checker, build((s) => s.replace('export function proseTwins', 'function proseTwins'))], { encoding: 'utf8', cwd: root })
    expect(r.status).toBe(1)
    expect(r.stderr).toMatch(/^visual audit: .*audit\.js does not export proseTwins\n$/)
    expect(r.stdout).toBe('')
  })
})
