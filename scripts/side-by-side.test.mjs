// @vitest-environment node
import { describe, expect, it } from 'vitest'
import pkg from '../package.json' with { type: 'json' }
import { sideBySide } from './side-by-side.mjs'

const quiet = () => undefined

describe('side-by-side', () => {
  it('runs every script, never more than the limit at once', async () => {
    let now = 0
    let most = 0
    const ran = []
    const run = async (name) => {
      most = Math.max(most, ++now)
      await new Promise((resolve) => setTimeout(resolve, 5))
      now--
      ran.push(name)
      return { code: 0, output: '' }
    }
    expect(await sideBySide(['a', 'b', 'c', 'd', 'e'], { limit: 2, run, print: quiet })).toEqual([])
    expect(ran.sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(most).toBe(2)
  })

  it('runs the rest after a failure and names each script that failed, with its output', async () => {
    const printed = []
    const run = async (name) => ({ code: name === 'b' || name === 'c' ? 2 : 0, output: `${name} says` })
    expect(await sideBySide(['a', 'b', 'c', 'd'], { limit: 1, run, print: (text) => printed.push(text) })).toEqual(['b', 'c'])
    expect(printed).toHaveLength(4)
    expect(printed[1]).toMatch(/^b says\nside-by-side: b FAILED \(exit 2\)/)
  })

  it('is only given scripts that package.json has', () => {
    const lines = Object.values(pkg.scripts).flatMap((text) => text.split('&&')).filter((text) => text.includes('side-by-side.mjs'))
    const named = lines.flatMap((text) => text.trim().split(/\s+/).slice(2))
    expect(lines.length).toBeGreaterThan(0)
    expect(named.filter((name) => pkg.scripts[name] === undefined)).toEqual([])
  })

  it('the checks still hold every check, and the build no longer measures the index', () => {
    const all = (name) => [name, ...(pkg.scripts[name].match(/[a-z]+(?::[a-z]+)+|\blint\b|\btypecheck\b|\bbuild\b/g) ?? []).filter((n) => n !== name && pkg.scripts[n]).flatMap(all)]
    const release = all('check:release')
    for (const name of ['tokens:check', 'css:check', 'client:check', 'index:check', 'llms:check', 'copy:check', 'lint', 'typecheck:src', 'typecheck:visual', 'typecheck:types', 'typecheck:catalog', 'typecheck:site', 'test:changed', 'build', 'site:build', 'catalog:build', 'copy:check:built', 'llms:check:built', 'pages:check:built', 'package:check', 'next:check']) expect(release, name).toContain(name)
    // A release runs the tests and the rest as two commands (ctl.sh test:unit and test:checks), so the rest starts no test.
    expect(all('check:rest').filter((name) => /^test/.test(name))).toEqual([])
    expect(pkg.scripts['check:static']).toContain('contrast')
    expect(pkg.scripts.build).not.toMatch(/run index|run llms/)
  })
})
