// @vitest-environment node
// is-main.mjs: whether a module is the script node was started with. Each CLI in scripts/ runs its command only then, so
// a guard that misreads it makes the command exit 0 having done nothing: from a checkout whose path has a space (which
// import.meta.url percent-encodes) or one reached through a symlink (which Node resolves for import.meta.url but not
// for argv[1]).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const temps = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})
const tempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-is-main-'))
  temps.push(dir)
  return dir
}
const node = (file) => spawnSync(process.execPath, [file], { encoding: 'utf8' })

/** dir/rel holding is-main.mjs, probe.mjs (prints isMain for itself) and importer.mjs (imports probe.mjs). */
function probeAt(dir, rel) {
  const at = path.join(dir, rel)
  fs.mkdirSync(at, { recursive: true })
  fs.copyFileSync(path.join(import.meta.dirname, 'is-main.mjs'), path.join(at, 'is-main.mjs'))
  fs.writeFileSync(path.join(at, 'probe.mjs'), "import { isMain } from './is-main.mjs'\nconsole.log('main=' + isMain(import.meta.url))\n")
  fs.writeFileSync(path.join(at, 'importer.mjs'), "import './probe.mjs'\n")
  return at
}

describe('isMain', () => {
  it('is true for the started script from a plain path, a path with a space, a symlinked folder and a symlinked file', () => {
    const dir = tempDir()
    const plain = probeAt(dir, 'plain')
    const spaced = probeAt(dir, 'a checkout with spaces')
    fs.symlinkSync(plain, path.join(dir, 'linked'), 'dir')
    fs.symlinkSync(path.join(plain, 'probe.mjs'), path.join(dir, 'probe-link.mjs'))
    for (const file of [path.join(plain, 'probe.mjs'), path.join(spaced, 'probe.mjs'), path.join(dir, 'linked', 'probe.mjs'), path.join(dir, 'probe-link.mjs')]) {
      const r = node(file)
      expect(r.status, r.stderr).toBe(0)
      expect(r.stdout.trim(), file).toBe('main=true')
    }
  })

  it('is false for a module imported by the started script', () => {
    const at = probeAt(tempDir(), 'a checkout with spaces')
    const r = node(path.join(at, 'importer.mjs'))
    expect(r.status, r.stderr).toBe(0)
    expect(r.stdout.trim()).toBe('main=false')
  })

  it('is the only entry-point check in scripts/: no CLI compares import.meta.url itself', () => {
    const modules = fs.readdirSync(import.meta.dirname).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs') && f !== 'is-main.mjs')
    const source = (f) => fs.readFileSync(path.join(import.meta.dirname, f), 'utf8')
    const ownGuard = modules.filter((f) => /import\.meta\.url\s*===|===\s*import\.meta\.url/.test(source(f)))
    expect(ownGuard).toEqual([])
    // The CLIs that gate on being started directly; found by the call, so a walk that finds none fails here.
    const guarded = modules.filter((f) => /\bisMain\(import\.meta\.url\)/.test(source(f)))
    expect(guarded).toEqual(expect.arrayContaining(['check-consumer-lock.mjs', 'check-eslint-plugin.mjs', 'check-copy.mjs', 'check-visual-audit.mjs', 'gen-llms-txt.mjs', 'release.mjs']))
  })
})
