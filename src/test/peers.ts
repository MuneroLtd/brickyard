// Fakes the version of an installed package for a test of a subpath's load-time peer check (the lint plugin, the test
// kit, the component index): the read of <repo>/node_modules/<name>/package.json, where Node finds the package from
// Brickyard's source, returns that version, or fails as a missing file for null. The check takes node:fs from
// process.getBuiltinModule (src/internal/peerFloors.ts), so that is where the fake goes; every other read goes to the
// real file system. A test can give the app (process.cwd()) packages of its own too. Call it, then import the subpath fresh (await import('./index')): it resets the module registry.
import type * as NodeFs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { vi, type MockInstance } from 'vitest'

/** The repository's root, whose node_modules holds the packages Brickyard's source resolves. */
export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** Where a fake package sits: the folder whose package.json the check reads. */
export function installedAt(name: string): string {
  return path.join(repoRoot, 'node_modules', name)
}

/** The app a test runs the check from (process.cwd()), when it gives the app its own packages: no such folder exists. */
export const appRoot = path.join(path.parse(repoRoot).root, 'brickyard-consumer-app')

/** Where an app's fake package sits. */
export function appInstalledAt(name: string): string {
  return path.join(appRoot, 'node_modules', name)
}

/** The registry of floors a subpath has already warned it could not check (once per process), cleared between tests. */
const WARNED = Symbol.for('@munero/brickyard.peerFloorWarnings')

let spies: { restore(): void }[] = []

/**
 * Fakes the packages beside Brickyard (`versions`, at <repo>/node_modules) and, when `app` is given, the app's own (at
 * appRoot/node_modules, with process.cwd() at appRoot). null is a package that is not there.
 */
export function installPeers(versions: Readonly<Record<string, string | null>>, app?: Readonly<Record<string, string | null>>): void {
  restorePeers()
  const fakes = [
    ...Object.entries(versions).map(([name, version]) => [path.join(installedAt(name), 'package.json'), name, version] as const),
    ...Object.entries(app ?? {}).map(([name, version]) => [path.join(appInstalledAt(name), 'package.json'), name, version] as const),
  ]
  const realGet = process.getBuiltinModule.bind(process)
  const realFs = realGet('node:fs') as typeof NodeFs
  const readFileSync = ((file: NodeFs.PathOrFileDescriptor, ...rest: unknown[]) => {
    for (const [where, name, version] of fakes) {
      if (file !== where) continue
      if (version === null) throw Object.assign(new Error("ENOENT: no such file or directory, open '" + file + "'"), { code: 'ENOENT' })
      return JSON.stringify({ name, version })
    }
    // Only the fakes exist: in a worktree inside the clone, Node also looks in the clone's own node_modules.
    for (const [, name] of fakes) {
      if (String(file).endsWith(path.join('node_modules', name, 'package.json'))) throw Object.assign(new Error("ENOENT: no such file or directory, open '" + String(file) + "'"), { code: 'ENOENT' })
    }
    return (realFs.readFileSync as (...args: unknown[]) => unknown)(file, ...rest)
  }) as typeof realFs.readFileSync
  const fakeFs = { ...realFs, readFileSync }
  const get: MockInstance<typeof process.getBuiltinModule> = vi.spyOn(process, 'getBuiltinModule')
  get.mockImplementation(((id: string) => (id === 'node:fs' || id === 'fs' ? fakeFs : realGet(id))) as typeof process.getBuiltinModule)
  spies = [{ restore: () => get.mockRestore() }]
  if (app !== undefined) {
    const cwd: MockInstance<typeof process.cwd> = vi.spyOn(process, 'cwd')
    cwd.mockReturnValue(appRoot)
    spies.push({ restore: () => cwd.mockRestore() })
  }
}

/** Undoes installPeers, so the next import reads the real packages. */
export function restorePeers(): void {
  for (const spy of spies) spy.restore()
  spies = []
  delete (globalThis as Record<symbol, unknown>)[WARNED]
  vi.resetModules()
}
