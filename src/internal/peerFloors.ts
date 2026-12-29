/// <reference types="node" />
// The floors of the packages Brickyard's Node-side subpaths run inside (the lint plugin, the test kit, the component
// index), checked when the subpath loads. They are not peer dependencies of the package: npm follows an optional peer
// out of a non-dev package when it marks a lockfile entry "dev", so an app that installs Brickyard as a dependency had
// its ESLint, Vitest and the rest counted as production (docs.npmjs.com, package-lock.json -> dev, optional,
// devOptional; arborist calc-dep-flags.js). A subpath states its floors here instead, and refuses to load below one.
//
// It imports no Node module: it takes node:fs, node:path and node:url from process.getBuiltinModule (Node 20.16 and
// 22.3, inside Brickyard's engines; nodejs.org/api/process.html, process.getBuiltinModule), so a subpath that also
// loads in a browser (the test kit, in Vitest's browser mode, where Vite replaces each node: import with a stub that
// throws when used) still loads there. Without them it cannot read package.json files, and a floor with a `detect`
// checks the package's API instead.
import type * as NodeFs from 'node:fs'
import type * as NodePath from 'node:path'
import type * as NodeUrl from 'node:url'

/** A package a subpath runs inside, and the versions it works with: `>=x.y.z`, or `^x.y.z` with x above 0. */
export interface PeerFloor {
  readonly name: string
  readonly range: string
  /**
   * Checks the package's API where its version cannot be read (no file system): what was found that is below the
   * floor ("found one without ..."), or null when the API is the one the subpath relies on.
   */
  readonly detect?: () => string | null
  /**
   * Read the app's copy (from process.cwd()) before the one beside Brickyard: for a tool that runs Brickyard rather than
   * being imported by it (ESLint loads the lint plugin), the app's copy is the one running.
   */
  readonly appFirst?: boolean
}

/** A floor a subpath is below, and what it found instead. */
export interface PeerFloorMismatch {
  readonly floor: PeerFloor
  readonly seen: string
}

/** What a subpath found of one package: its version and folder, or the folder the lookup started from. */
type Found = { readonly version: string; readonly dir: string } | { readonly version: null; readonly from: string }

interface NodeBuiltins {
  readonly fs: typeof NodeFs
  readonly path: typeof NodePath
  readonly url: typeof NodeUrl
  /** The app's folder: process.cwd(), where its package manager installed its own packages. */
  readonly cwd: () => string
}

/** node:fs, node:path and node:url from process.getBuiltinModule, or null where there is no such function (a browser). */
function nodeBuiltins(): NodeBuiltins | null {
  const proc = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }).process
  if (typeof proc?.getBuiltinModule !== 'function') return null
  const [fs, path, url] = ['node:fs', 'node:path', 'node:url'].map((id) => proc.getBuiltinModule?.(id))
  if (fs === undefined || path === undefined || url === undefined) return null
  return { fs, path, url, cwd: () => (proc as { cwd: () => string }).cwd() } as NodeBuiltins
}

/**
 * The installed version of `name` that Node loads for a bare import from the module at `fromUrl`: the package.json of
 * `node_modules/<name>` in the module's folder or the nearest folder above it (nodejs.org/api/modules.html, loading
 * from node_modules folders; the same folders an ES import searches). Read from the file, as a package's `exports`
 * need not offer its package.json. Node only: it throws where there are no Node built-ins.
 */
export function findPackage(name: string, fromUrl: string): Found {
  const node = nodeBuiltins()
  if (node === null) throw new Error('findPackage reads package.json files, which needs Node')
  return findFrom(node, name, node.path.dirname(node.url.fileURLToPath(fromUrl)))
}

/** findPackage from a folder. */
function findFrom({ fs, path }: NodeBuiltins, name: string, from: string): Found {
  for (let at = from; ; at = path.dirname(at)) {
    const dir = path.join(at, 'node_modules', name)
    try {
      const { version } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) as { version?: unknown }
      return { version: typeof version === 'string' ? version : '(no version)', dir }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'ENOENT' && code !== 'ENOTDIR') throw error
    }
    if (path.dirname(at) === at) return { version: null, from }
  }
}

const VERSION = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/

/**
 * Whether `version` is in `range` (`>=x.y.z` or `^x.y.z`, x above 0), by semver precedence (semver.org, 11): a
 * pre-release sorts below its release, so 9.10.0-rc.1 is below a 9.10.0 floor. An unreadable version is never in range.
 */
export function inRange(version: string, range: string): boolean {
  const floor = /^(>=|\^)(.+)$/.exec(range)
  const have = VERSION.exec(version)
  const need = floor?.[2] === undefined ? null : VERSION.exec(floor[2])
  if (floor === null || have === null || need === null) return false
  const [a, b] = [have, need].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])])
  if (a === undefined || b === undefined) return false
  if (floor[1] === '^' && a[0] !== b[0]) return false
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return (a[i] ?? 0) > (b[i] ?? 0)
  return have[4] === undefined || need[4] !== undefined
}

/** The error a subpath throws for the floors it is below: each with what it found, and the command that fixes them. */
export function peerFloorError(entry: string, wrong: readonly PeerFloorMismatch[]): Error {
  const needs = wrong.map(({ floor, seen }) => floor.name + ' ' + floor.range + ' (' + seen + ')').join(' and ')
  const install = wrong.map(({ floor }) => '"' + floor.name + '@' + floor.range + '"').join(' ')
  const asWhat = wrong.length === 1 ? 'it as a devDependency' : 'them as devDependencies'
  return new Error(entry + ' needs ' + needs + '. Install ' + asWhat + ' of your app: npm install --save-dev ' + install)
}

/** The floors each subpath has warned it could not check, once per process (a test file reloads a subpath's module). */
const WARNED = Symbol.for('@munero/brickyard.peerFloorWarnings')

function warnOnce(entry: string, message: string): void {
  const registry = globalThis as { [WARNED]?: Set<string> }
  const warned = (registry[WARNED] ??= new Set())
  if (warned.has(entry)) return
  warned.add(entry)
  console.warn(message)
}

/**
 * Checks the packages a subpath (`entry`, as an app imports it) runs inside against their floors, when it loads. Each
 * is looked for beside Brickyard (from `fromUrl`, the subpath's import.meta.url, the folders Node searches for its
 * imports) and in the app (from process.cwd(), which an isolated layout such as pnpm's may need), in the floor's order.
 * A version found below its floor throws, naming each floor, what was found and where, and the command that fixes
 * them. A package found in neither is checked by its API where the floor has a `detect`, and otherwise warned about,
 * once per process, and the subpath runs: a setup that works is never blocked for want of a package.json to read.
 * Where Node's built-ins are missing (a browser), a floor with a `detect` checks the API, and one without is left to
 * the subpath.
 */
export function checkPeerFloors(entry: string, floors: readonly PeerFloor[], fromUrl: string): void {
  const node = fromUrl.startsWith('file:') ? nodeBuiltins() : null
  const wrong: PeerFloorMismatch[] = []
  const unchecked: PeerFloor[] = []
  let searched: string[] = []
  for (const floor of floors) {
    if (node !== null) {
      const beside = node.path.dirname(node.url.fileURLToPath(fromUrl))
      const app = node.cwd()
      const bases = [...new Set(floor.appFirst === true ? [app, beside] : [beside, app])]
      const found = bases.map((base) => findFrom(node, floor.name, base)).find((f) => f.version !== null)
      if (found !== undefined && found.version !== null) {
        if (!inRange(found.version, floor.range)) wrong.push({ floor, seen: 'found ' + found.version + ' in ' + found.dir })
        continue
      }
      searched = [...new Set([...searched, ...bases])]
    }
    const seen = floor.detect?.() ?? null
    if (seen !== null) wrong.push({ floor, seen })
    else if (floor.detect === undefined && node !== null) unchecked.push(floor)
  }
  if (wrong.length > 0) throw peerFloorError(entry, wrong)
  if (unchecked.length === 0) return
  const one = unchecked.length === 1
  warnOnce(
    entry,
    entry + ' cannot check ' + unchecked.map((f) => f.name + ' ' + f.range).join(' and ') + ': ' + (one ? 'it is' : 'they are') +
      ' in no node_modules folder above ' + searched.join(' or ') + '. It runs on; if ' + (one ? 'it is' : 'one is') +
      ' older, install a newer one as a devDependency of your app: npm install --save-dev ' +
      unchecked.map((f) => '"' + f.name + '@' + f.range + '"').join(' '),
  )
}
