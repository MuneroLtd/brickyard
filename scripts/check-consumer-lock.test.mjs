// The consumer-lock check's judgement (scripts/check-consumer-lock.mjs), on lockfiles written here: it refuses a dev tool
// that lacks "dev": true (as 0.6.0's optional peers left it, "devOptional"), one missing from the lock, and any package
// the app's dependencies do not reach that is still counted as production; and it passes a lock where they are dev.
import { describe, expect, it } from 'vitest'
import { consumerLockProblems, LOCK_NPM, lockNpmCommand, runtimeClosure } from './check-consumer-lock.mjs'

/** An app lock: brickyard -> react-aria-components at runtime; eslint -> espree and vitest -> vite -> lightningcss as dev. */
function lock(overrides = {}) {
  const dev = { dev: true }
  return {
    lockfileVersion: 3,
    packages: {
      '': { dependencies: { '@munero/brickyard': 'file:b.tgz', react: '^19' }, devDependencies: { eslint: '^10', vitest: '^4' } },
      'node_modules/@munero/brickyard': { dependencies: { 'react-aria-components': '1.22.1' }, peerDependencies: { react: '^19', eslint: '>=9.10.0' }, peerDependenciesMeta: { eslint: { optional: true } } },
      'node_modules/react-aria-components': { dependencies: { '@swc/helpers': '^0.5' } },
      'node_modules/react-aria-components/node_modules/@swc/helpers': {},
      'node_modules/react': {},
      'node_modules/eslint': { ...dev, dependencies: { espree: '^10' } },
      'node_modules/espree': dev,
      'node_modules/vitest': { ...dev, dependencies: { vite: '^8' } },
      'node_modules/vite': { ...dev, dependencies: { lightningcss: '^1' } },
      'node_modules/lightningcss': dev,
      ...overrides,
    },
  }
}
const NAMES = ['eslint', 'vitest', 'lightningcss']

describe('the consumer lock check', () => {
  it('passes a lock whose dev tools are all dev', () => {
    expect(consumerLockProblems(lock(), NAMES)).toEqual([])
  })

  it('refuses a dev tool marked devOptional, as an optional peer of a runtime package leaves it', () => {
    const problems = consumerLockProblems(lock({ 'node_modules/eslint': { devOptional: true, dependencies: { espree: '^10' } }, 'node_modules/espree': { devOptional: true } }), NAMES)
    expect(problems).toEqual([
      'eslint lacks "dev": true ({"devOptional":true})',
      '2 packages the app\'s dependencies do not reach lack "dev": true: eslint, espree',
    ])
  })

  it('refuses a named package that is not in the lock at all, rather than passing it unread', () => {
    const { 'node_modules/lightningcss': _gone, ...rest } = lock().packages
    expect(consumerLockProblems({ packages: rest }, NAMES)).toEqual(['lightningcss is not in the lockfile, so its flag cannot be read'])
  })

  it('refuses any production package outside what the dependencies reach, named or not', () => {
    expect(consumerLockProblems(lock({ 'node_modules/vite': { dependencies: { lightningcss: '^1' } } }), NAMES)).toEqual([
      '1 packages the app\'s dependencies do not reach lack "dev": true: vite',
    ])
  })

  it('reaches nested and required-peer packages, and not optional peers or devDependencies', () => {
    expect([...runtimeClosure(lock())].sort()).toEqual([
      'node_modules/@munero/brickyard',
      'node_modules/react',
      'node_modules/react-aria-components',
      'node_modules/react-aria-components/node_modules/@swc/helpers',
    ])
  })

  it('refuses a lock with no root entry', () => {
    expect(consumerLockProblems({ packages: {} }, NAMES)).toEqual(['the lockfile has no packages map with a root entry'])
  })
})

// npm below 11.6.0 (arborist below 9.1.4, every npm 10) crashes building this scratch app's tree ("Cannot read
// properties of null (reading 'edgesOut')", npm/cli #9787, fixed by #8448 and #9770 on the 11 line only), and the
// release runs under npm 10, so the install must not take the calling npm.
describe('the npm the scratch install runs', () => {
  const semver = (v) => v.split('.').map(Number)
  const atLeast = (v, min) => { const [a, b] = [semver(v), semver(min)]; return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] }

  it('is one exact npm at or above 11.6.0, the first with the peer-set guard', () => {
    expect(LOCK_NPM).toMatch(/^\d+\.\d+\.\d+$/)
    expect(atLeast(LOCK_NPM, '11.6.0')).toBeGreaterThanOrEqual(0)
  })

  it('runs as that npm whatever npm runs the check, through the calling npm', () => {
    expect(lockNpmCommand(['install', '--package-lock-only'], { npm_execpath: '/npm10/bin/npm-cli.js' }, '/usr/bin/node')).toEqual([
      '/usr/bin/node',
      ['/npm10/bin/npm-cli.js', 'exec', '--yes', '--package=npm@' + LOCK_NPM, '--', 'npm', 'install', '--package-lock-only'],
    ])
  })

  it('falls back to npm on PATH to fetch it when no npm runs the check', () => {
    expect(lockNpmCommand(['--version'], {}, '/usr/bin/node')).toEqual(['npm', ['exec', '--yes', '--package=npm@' + LOCK_NPM, '--', 'npm', '--version']])
  })
})
