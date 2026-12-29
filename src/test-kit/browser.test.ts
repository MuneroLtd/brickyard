// @vitest-environment node
// The test kit loads where Node's built-ins do not exist, as in Vitest's browser mode, where Vite serves a test's modules
// to a browser and replaces each node: module with an empty stub that throws when used (vite.dev/guide/troubleshooting,
// "Module externalized for browser compatibility"). There it cannot read package.json files, so it checks the API it
// relies on instead: user-event's setup() and the named userEvent export 14.5.0 added (read from the 14.4.3 and 14.5.0
// tarballs' dist/esm/index.js), and, when each test begins, the test's signal Vitest 3.2.0 added. It throws only when
// one of those is missing.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { repoRoot } from '../test/peers'

const BUILTINS = ['node:fs', 'node:path', 'node:url', 'node:module', 'node:process']

/** Node's built-ins as Vite's browser build serves them: every use throws, and process.getBuiltinModule is gone. */
function withoutNodeBuiltins(): void {
  vi.resetModules()
  for (const id of BUILTINS) {
    vi.doMock(id, () => {
      const stub = new Proxy({}, {
        get: (_target, key) => {
          throw new Error('Module "' + id + '" has been externalized for browser compatibility. Cannot access "' + id + '.' + String(key) + '" in client code.')
        },
      })
      return { default: stub }
    })
  }
  vi.spyOn(process, 'getBuiltinModule').mockReturnValue(undefined as never)
}

afterEach(() => {
  for (const id of [...BUILTINS, '@testing-library/user-event']) vi.doUnmock(id)
  vi.restoreAllMocks()
  vi.resetModules()
})

/** The relative modules a source file imports statically, as absolute paths. */
function relativeImports(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  return [...text.matchAll(/^import\s(?!type\b)[^'"]*['"](\.{1,2}\/[^'"]+)['"]/gm)].map((m) => {
    const base = path.resolve(path.dirname(file), m[1] ?? '')
    return [base + '.ts', base + '.tsx', path.join(base, 'index.ts')].find((candidate) => {
      try {
        readFileSync(candidate)
        return true
      } catch {
        return false
      }
    }) ?? base
  })
}

describe('the test kit without Node built-ins (Vitest browser mode)', () => {
  it('imports no node: module statically anywhere in its own module graph', () => {
    const seen = new Set<string>()
    const queue = [path.join(repoRoot, 'src/test-kit/index.ts')]
    const offenders: string[] = []
    while (queue.length > 0) {
      const file = queue.pop() as string
      if (seen.has(file)) continue
      seen.add(file)
      if (/^import\s(?!type\b)[^'"]*['"]node:/m.test(readFileSync(file, 'utf8'))) offenders.push(path.relative(repoRoot, file))
      queue.push(...relativeImports(file))
    }
    expect(seen.size).toBeGreaterThan(1)
    expect(offenders).toEqual([])
  })

  it('loads, checking user-event by its API', async () => {
    withoutNodeBuiltins()
    expect(typeof (await import('./index')).setupUser).toBe('function')
  })

  it('refuses a user-event without the named userEvent export 14.5.0 added, naming the floor', async () => {
    withoutNodeBuiltins()
    vi.doMock('@testing-library/user-event', () => ({ default: { setup: () => ({}) }, PointerEventsCheckLevel: {} }))
    await expect(import('./index')).rejects.toThrow(
      '@munero/brickyard/test-kit needs @testing-library/user-event ^14.5.0 (found one without the named userEvent export, which 14.5.0 added). Install it as a devDependency of your app: npm install --save-dev "@testing-library/user-event@^14.5.0"',
    )
  })

  it('refuses a user-event whose default export has no setup()', async () => {
    withoutNodeBuiltins()
    vi.doMock('@testing-library/user-event', () => ({ default: {}, userEvent: {} }))
    await expect(import('./index')).rejects.toThrow('@testing-library/user-event ^14.5.0 (found one whose default export has no setup())')
  })
})

describe('a test that begins with no signal in its context', () => {
  it('is refused, naming Vitest 3.2.0, the first to give a test its signal', async () => {
    const { beginTest } = await import('./index')
    expect(() => beginTest(undefined as unknown as AbortSignal)).toThrow(
      '@munero/brickyard/test-kit needs vitest >=3.2.0 (found one whose test context has no signal, which 3.2.0 added). Install it as a devDependency of your app: npm install --save-dev "vitest@>=3.2.0"',
    )
  })
})
