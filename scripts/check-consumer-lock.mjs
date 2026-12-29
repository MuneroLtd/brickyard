// check-consumer-lock.mjs [module]: proves an app that installs Brickyard keeps its own dev tools dev-only. It packs
// Brickyard (npm pack, as published), installs the tarball into a scratch app that has react and react-dom as
// dependencies and ESLint, Vitest, user-event, Testing Library and TypeScript as devDependencies, and reads the app's
// package-lock.json: each of those, and lightningcss (reached through Vitest's Vite, MPL-2.0), must be there with
// "dev": true, and no package outside what the app's dependencies reach may lose it.
//
// Why: npm marks a package "dev" only when nothing but devDependencies reaches it; one that is also an optional
// dependency of a non-dev package gets "devOptional" instead (docs.npmjs.com, package-lock.json -> packages -> dev,
// optional, devOptional). npm counts an optional peer as such an edge: arborist's calc-dep-flags.js unsets "dev" on
// the target of every edge out of a non-dev package, peerOptional edges included (npm 10.9.11, read 2026-11-30). So
// in 0.6.0, whose runtime package named eslint, vitest and @testing-library/user-event as optional peers, an app's
// whole lint and test toolchain counted as production, and a licence gate that allows dev-only licences failed on it.
//
// The install is --package-lock-only: the flags are computed when npm builds the ideal tree (build-ideal-tree.js calls
// calcDepFlags), which that runs in full; only the download and unpack are skipped. The scratch app reads public
// packages from npm's registry with an empty npmrc, and the child npm gets none of this process's npm_config_* or
// npm_package_* variables, so no registry credential reaches it. It needs the network, so the apps publish receiver runs
// it for every release tag (npm run consumer:check, after npm run check and before release.mjs publish-tag), not npm run
// check; scripts/package-json.test.mjs holds the peers offline in npm run check.
//
// The scratch install runs as one pinned npm (LOCK_NPM), fetched through the npm that runs this script with npm exec,
// not as that npm itself. Every npm below 11.6.0 (arborist below 9.1.4: all of npm 10 and 9) crashes building this
// app's ideal tree with "Cannot read properties of null (reading 'edgesOut')": #loadPeerSet replaces a node while it
// walks that node's peer edges, then reads the detached node's parent. vitest 4.1.x's optional-peer sets trigger it,
// in a bare app with vitest as its only devDependency too (npm/cli #9787; fixed on the 11 line by #8448, shipped in
// 11.6.0, and its follow-up #9770; npm 10 takes security fixes only, so the backport #10400 is unmerged; read
// 2026-12-17). The release runs under npm 10, so the calling npm cannot build the lock at all. The pin keeps the check's
// verdict: 11.21.3 rewrote calc-dep-flags.js, but a packed library that names a dev tool as an optional peer still
// leaves it devOptional there as under npm 10, and a clean one leaves every dev tool "dev": true (only the count of
// other non-dev packages in a failing lock can differ); and an app on npm 10 cannot install this toolchain today.
// 11.21.3 is the newest npm 11 and still runs on Node 20.17 (npm 12 needs Node 22.22). The pack stays on the calling
// npm, the npm that packs the release.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { isMain } from './is-main.mjs'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const REGISTRY = 'https://registry.npmjs.org/'

/** The packages an app holds as dev tools that Brickyard's subpaths work with, and the licence that bit (lightningcss). */
export const DEV_TOOLS = ['eslint', 'vitest', '@testing-library/user-event', '@testing-library/react', 'typescript']
export const MUST_BE_DEV = [...DEV_TOOLS, 'lightningcss']

/** The lock key Node would load `name` from when `from` (a lock key, '' for the app) requires it. */
function resolveKey(packages, from, name) {
  for (let base = from; ; ) {
    const key = (base ? base + '/' : '') + 'node_modules/' + name
    if (key in packages) return key
    if (!base) return null
    base = base.replace(/\/?node_modules\/(@[^/]+\/)?[^/]+$/, '')
  }
}

/** Every lock key the app's dependencies reach: dependencies, optional dependencies and required peers, not dev. */
export function runtimeClosure(lock) {
  const packages = lock.packages
  const seen = new Set()
  const queue = [['', { ...packages[''].dependencies, ...packages[''].optionalDependencies }]]
  while (queue.length > 0) {
    const [from, wants] = queue.pop()
    for (const name of Object.keys(wants ?? {})) {
      const key = resolveKey(packages, from, name)
      if (key === null || seen.has(key)) continue
      seen.add(key)
      const entry = packages[key]
      const optionalPeers = entry.peerDependenciesMeta ?? {}
      const peers = Object.fromEntries(Object.entries(entry.peerDependencies ?? {}).filter(([peer]) => optionalPeers[peer]?.optional !== true))
      queue.push([key, { ...entry.dependencies, ...entry.optionalDependencies, ...peers }])
    }
  }
  return seen
}

/** What is wrong with an app's package-lock.json (lockfileVersion 2 or 3), as a list; empty when it is right. */
export function consumerLockProblems(lock, mustBeDev = MUST_BE_DEV) {
  const packages = lock?.packages
  if (packages === undefined || !('' in packages)) return ['the lockfile has no packages map with a root entry']
  const problems = []
  for (const name of mustBeDev) {
    const entry = packages['node_modules/' + name]
    if (entry === undefined) problems.push(name + ' is not in the lockfile, so its flag cannot be read')
    else if (entry.dev !== true) problems.push(name + ' lacks "dev": true (' + JSON.stringify(flags(entry)) + ')')
  }
  const closure = runtimeClosure(lock)
  if (closure.size === 0) problems.push("the app's dependencies reach no package, so the production set cannot be judged")
  const outside = Object.keys(packages).filter((key) => key !== '' && packages[key].dev !== true && !packages[key].link && !closure.has(key))
  if (outside.length > 0) problems.push(outside.length + " packages the app's dependencies do not reach lack \"dev\": true: " + outside.map((k) => k.replace(/^.*node_modules\//, '')).join(', '))
  return problems
}

function flags(entry) {
  return { dev: entry.dev, optional: entry.optional, devOptional: entry.devOptional }
}

/** The environment the child npm gets: this one without npm's own variables, with empty npmrc files of its own. */
function childEnv(dir) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^npm_(config|package|lifecycle)_/i.test(k)))
  for (const which of ['user', 'global']) {
    const rc = path.join(dir, which + '.npmrc')
    fs.writeFileSync(rc, '')
    env['npm_config_' + which + 'config'] = rc
  }
  return env
}

/** The npm the scratch install runs, exactly; the header says why it is not the calling npm. */
export const LOCK_NPM = '11.21.3'

/** `npm <args>` as the npm that runs this script (npm run sets npm_execpath to its CLI), else npm on PATH: [cmd, argv]. */
function callingNpm(args, { npm_execpath: execpath } = process.env, node = process.execPath) {
  return execpath && execpath.endsWith('.js') ? [node, [execpath, ...args]] : ['npm', args]
}

/** `npm <args>` as npm LOCK_NPM, which the calling npm fetches and runs with npm exec: [cmd, argv]. */
export function lockNpmCommand(args, env = process.env, node = process.execPath) {
  return callingNpm(['exec', '--yes', '--package=npm@' + LOCK_NPM, '--', 'npm', ...args], env, node)
}

function run([cmd, argv], cwd, env) {
  const result = spawnSync(cmd, argv, { cwd, env, encoding: 'utf8', timeout: 600_000 })
  if (result.status !== 0) throw new Error(cmd + ' ' + argv.join(' ') + ' exited ' + (result.status ?? result.signal) + ':\n' + result.stdout + result.stderr)
  return result.stdout
}

/** Packs Brickyard, installs the tarball into a scratch app, and returns that app's lockfile and the version of the npm that wrote it. */
export function consumerLock(packageDir = root) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brickyard-consumer-'))
  try {
    const env = childEnv(dir)
    const packed = JSON.parse(run(callingNpm(['pack', '--json', '--ignore-scripts', '--pack-destination', dir, packageDir]), dir, env))
    const pkg = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8'))
    const app = path.join(dir, 'app')
    fs.mkdirSync(app)
    const pick = (from, names) => Object.fromEntries(names.map((n) => [n, from[n]]))
    fs.writeFileSync(
      path.join(app, 'package.json'),
      JSON.stringify({
        name: 'scratch-app',
        private: true,
        version: '0.0.0',
        dependencies: { [pkg.name]: 'file:' + path.join(dir, packed[0].filename), ...pick(pkg.peerDependencies, ['react', 'react-dom']) },
        // The versions Brickyard itself is built and tested with.
        devDependencies: pick(pkg.devDependencies, DEV_TOOLS),
      }, null, 2),
    )
    run(lockNpmCommand(['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline', '--loglevel=error', '--registry=' + REGISTRY]), app, env)
    return { lock: JSON.parse(fs.readFileSync(path.join(app, 'package-lock.json'), 'utf8')), npmVersion: run(lockNpmCommand(['--version']), app, env).trim() }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

if (isMain(import.meta.url)) {
  const started = Date.now()
  const { lock, npmVersion } = consumerLock()
  const problems = consumerLockProblems(lock)
  const production = Object.keys(lock.packages).filter((k) => k !== '' && lock.packages[k].dev !== true && !lock.packages[k].link).length
  const where = 'a scratch app installing the packed Brickyard (npm ' + npmVersion + ', ' + ((Date.now() - started) / 1000).toFixed(1) + ' s): '
  if (problems.length > 0) {
    console.error('consumer lock: ' + where + problems.length + ' problem(s), ' + production + ' production packages\n  ' + problems.join('\n  '))
    process.exit(1)
  }
  console.log('consumer lock: ' + where + MUST_BE_DEV.join(', ') + ' stay "dev": true; ' + production + " production packages, all reached by the app's dependencies")
}
