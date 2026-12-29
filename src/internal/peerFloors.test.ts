// @vitest-environment node
// The floor check the Node-side subpaths run when they load (peerFloors.ts): semver precedence for `>=` and `^`
// floors, and the lookup of an installed package from a module's folder upwards, as Node finds it.
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { findPackage, inRange } from './peerFloors'
import { repoRoot } from '../test/peers'

describe('inRange', () => {
  it('takes a >= floor by precedence: major, then minor, then patch', () => {
    expect(inRange('9.10.0', '>=9.10.0')).toBe(true)
    expect(inRange('9.10.1', '>=9.10.0')).toBe(true)
    expect(inRange('9.11.0', '>=9.10.0')).toBe(true)
    expect(inRange('10.0.0', '>=9.10.0')).toBe(true)
    expect(inRange('9.9.9', '>=9.10.0')).toBe(false)
    expect(inRange('8.57.0', '>=9.10.0')).toBe(false)
    expect(inRange('3.1.4', '>=3.2.0')).toBe(false)
  })

  it('holds a ^ floor to its major', () => {
    expect(inRange('14.5.0', '^14.5.0')).toBe(true)
    expect(inRange('14.6.13', '^14.5.0')).toBe(true)
    expect(inRange('14.4.3', '^14.5.0')).toBe(false)
    expect(inRange('15.0.0', '^14.5.0')).toBe(false)
    expect(inRange('13.9.0', '^14.5.0')).toBe(false)
  })

  it('sorts a pre-release below its release, and ignores build metadata', () => {
    expect(inRange('9.10.0-rc.1', '>=9.10.0')).toBe(false)
    expect(inRange('10.0.0-alpha.1', '>=9.10.0')).toBe(true)
    expect(inRange('9.10.0+build.5', '>=9.10.0')).toBe(true)
  })

  it('never passes a version or a range it cannot read', () => {
    expect(inRange('(no version)', '>=9.10.0')).toBe(false)
    expect(inRange('9.10', '>=9.10.0')).toBe(false)
    expect(inRange('9.10.0', '~9.10.0')).toBe(false)
  })
})

describe('findPackage', () => {
  it("finds an installed package in the nearest node_modules above the module, with its package.json's version", () => {
    const found = findPackage('eslint', import.meta.url)
    expect(found).toEqual({ version: expect.stringMatching(/^\d+\.\d+\.\d+/), dir: path.join(repoRoot, 'node_modules', 'eslint') })
  })

  it('finds a scoped package', () => {
    expect(findPackage('@testing-library/user-event', import.meta.url)).toMatchObject({ dir: path.join(repoRoot, 'node_modules', '@testing-library', 'user-event') })
  })

  it('reports a package installed nowhere above the module, with the folder it started from', () => {
    expect(findPackage('no-such-package-anywhere', import.meta.url)).toEqual({ version: null, from: path.join(repoRoot, 'src', 'internal') })
  })
})
