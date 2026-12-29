// The npmjs.com publish (scripts/npmjs.mjs), on a stubbed git and npm. At the tag on the GitHub mirror it refuses a
// version or checkout that disagrees before anything runs, answers a version npmjs.com already holds as a green no-op,
// gates itself with npm run check and npm run consumer:check, and publishes the packed tarball with --access public under
// trusted publishing: no npm token anywhere, and every token variable stripped from npm's environment.
import { describe, expect, it } from 'vitest'
import { NPMJS, atLeast, npmEnv, runNpmjs } from './npmjs.mjs'

const COMMIT = 'a'.repeat(40)
const PKG = { name: '@munero/brickyard', version: '0.12.0' }
const E404 = { status: 1, stdout: JSON.stringify({ error: { code: 'E404', summary: 'Not Found' } }) }
const PACK = { filename: 'munero-brickyard-0.12.0.tgz', name: '@munero/brickyard', version: '0.12.0', shasum: 'c'.repeat(40), integrity: 'sha512-zz', entryCount: 1041 }

/**
 * A world: git answers from a few facts (HEAD, the tag's commit, whether it is on main, the tree's status); npm answers
 * view from `view` and `distTags` (an object is found, { status, stdout } a raw answer such as E404), `run <script>` from
 * `fail` (the script that exits 1), and records every call.
 */
function world({ head = COMMIT, tagged = COMMIT, onMain = 0, dirty = '', npmVersion = '11.19.1', nodeVersion = '24.22.2', view = E404, distTags = { latest: '0.11.1' }, pack = PACK, fail = null, pkg = PKG } = {}) {
  const calls = []
  const answer = (v) => (v && 'status' in v ? v : { status: 0, stdout: JSON.stringify(v) })
  const deps = {
    pkg,
    nodeVersion,
    git: (args) => {
      calls.push(['git', ...args])
      const key = args.join(' ')
      if (key === 'rev-parse HEAD') return { status: 0, stdout: `${head}\n` }
      if (key.startsWith('rev-parse --verify refs/tags/')) return tagged ? { status: 0, stdout: `${tagged}\n` } : { status: 128, stdout: '' }
      if (key.startsWith('merge-base --is-ancestor')) return { status: onMain, stdout: '' }
      if (key === 'status --porcelain --untracked-files=normal') return { status: 0, stdout: dirty }
      throw new Error(`unexpected git ${key}`)
    },
    npm: (args) => {
      calls.push(['npm', ...args])
      const failed = { status: fail === args.join(' ') ? 1 : 0, stdout: '' }
      if (args[0] === '--version') return { status: 0, stdout: `${npmVersion}\n` }
      if (args[0] === 'view') return answer(args[2] === 'dist-tags' ? distTags : view)
      if (args[0] === 'run') return failed
      if (args[0] === 'pack') return { status: 0, stdout: `> prepack noise\n${JSON.stringify([pack])}` }
      if (args[0] === 'publish') return { status: fail === 'publish' ? 1 : 0, stdout: '' }
      throw new Error(`unexpected npm ${args.join(' ')}`)
    },
    setPackModes: () => calls.push(['modes']),
    packDir: () => '/tmp/pack',
    out: [],
    err: [],
  }
  deps.log = (l) => deps.out.push(l)
  deps.error = (l) => deps.err.push(l)
  return { deps, calls, run: (argv) => runNpmjs(argv, deps) }
}
const npmCalls = (calls) => calls.filter(([w]) => w === 'npm').map(([, ...a]) => a.join(' '))

describe('npmjs.mjs publish (the mirror publishes the tag to npmjs.com)', () => {
  it('runs check and consumer:check, then publishes the packed tarball to npmjs.com with --access public, with no token', async () => {
    const w = world()
    expect(await w.run(['publish', '0.12.0'])).toBe(0)
    expect(npmCalls(w.calls)).toEqual([
      '--version',
      `view @munero/brickyard@0.12.0 --json --registry ${NPMJS}`,
      `view @munero/brickyard dist-tags --json --registry ${NPMJS}`,
      'run check:release',
      'run consumer:check',
      'pack --json --pack-destination /tmp/pack',
      `publish /tmp/pack/munero-brickyard-0.12.0.tgz --registry ${NPMJS} --access public --tag latest`,
    ])
    expect(w.deps.out.join('\n')).toMatch(/^status: published$/m)
    expect(w.deps.out.join('\n')).toMatch(/^files: 1041$/m)
    // Trusted publishing: no --provenance (npm attests on its own where the repository allows it) and no token flag.
    expect(npmCalls(w.calls).join('\n')).not.toMatch(/provenance|_authToken|--otp/)
  })

  it('publishes a patch to an older line under release-X.Y, never moving latest', async () => {
    const w = world({ distTags: { latest: '0.13.0' } })
    expect(await w.run(['publish', '0.12.0'])).toBe(0)
    expect(npmCalls(w.calls).at(-1)).toMatch(/--tag release-0\.12$/)
  })

  it('a version npmjs.com already holds is a green no-op: no check, no pack, no publish', async () => {
    const w = world({ view: { name: PKG.name, version: '0.12.0', dist: { shasum: 'd'.repeat(40), fileCount: 1041 } } })
    expect(await w.run(['publish', '0.12.0'])).toBe(0)
    expect(npmCalls(w.calls)).toEqual(['--version', `view @munero/brickyard@0.12.0 --json --registry ${NPMJS}`])
    expect(w.deps.out.join('\n')).toMatch(/^status: already-published$/m)
  })

  it('an npmjs.com answer that is neither found nor E404 refuses (never read as absent)', async () => {
    const w = world({ view: { status: 1, stdout: JSON.stringify({ error: { code: 'E500' } }) } })
    expect(await w.run(['publish', '0.12.0'])).toBe(1)
    expect(w.deps.err.join('\n')).toMatch(/npmjs\.com did not answer .*E500/)
    expect(npmCalls(w.calls)).not.toContain('run check:release')
  })

  it('a red check or consumer:check stops the run before anything is packed or published', async () => {
    for (const script of ['run check:release', 'run consumer:check']) {
      const w = world({ fail: script })
      expect(await w.run(['publish', '0.12.0'])).toBe(1)
      expect(w.deps.err.join('\n')).toContain(`npm ${script} failed`)
      expect(npmCalls(w.calls).some((c) => c.startsWith('pack') || c.startsWith('publish'))).toBe(false)
    }
  })

  it('refuses a tarball that is not this package at X.Y.Z, before publishing, and a failed publish fails the run', async () => {
    const w = world({ pack: { ...PACK, version: '0.12.1' } })
    expect(await w.run(['publish', '0.12.0'])).toBe(1)
    expect(w.deps.err.join('\n')).toMatch(/not @munero\/brickyard@0\.12\.0/)
    expect(npmCalls(w.calls).some((c) => c.startsWith('publish'))).toBe(false)
    const p = world({ fail: 'publish' })
    expect(await p.run(['publish', '0.12.0'])).toBe(1)
    expect(p.deps.err.join('\n')).toMatch(/npm publish .* failed/)
  })

  it('refuses before anything runs: a bad version, old npm or Node, a checkout that is not the tag on main', async () => {
    for (const [opts, argv, msg] of [
      [{}, ['publish', '0.12.0-rc.1'], /usage/],
      [{}, ['publish'], /usage/],
      [{}, ['publish', '0.12.0', 'extra'], /usage/],
      [{ npmVersion: '10.9.2' }, ['publish', '0.12.0'], /npm 10\.9\.2 is older than 11\.5\.1/],
      [{ nodeVersion: '20.19.2' }, ['publish', '0.12.0'], /Node 20\.19\.2 is older than 22\.14\.0/],
      [{ tagged: 'f'.repeat(40) }, ['publish', '0.12.0'], /v0\.12\.0 names f+, not HEAD/],
      [{ tagged: null }, ['publish', '0.12.0'], /reading v0\.12\.0 failed/],
      [{ onMain: 1 }, ['publish', '0.12.0'], /is not on origin\/main/],
      [{ onMain: 128 }, ['publish', '0.12.0'], /could not tell whether/],
      [{ dirty: ' M index.json\n' }, ['publish', '0.12.0'], /not clean/],
      [{ pkg: { ...PKG, version: '0.11.9' } }, ['publish', '0.12.0'], /package\.json is 0\.11\.9, not 0\.12\.0/],
    ]) {
      const w = world(opts)
      expect(await w.run(argv), `${msg}`).toBe(1)
      expect(w.deps.err.join('\n')).toMatch(msg)
      expect(npmCalls(w.calls).filter((c) => !c.startsWith('--version'))).toEqual([])
    }
  })

  it('refuses an unknown command', async () => {
    expect(await world().run(['frobnicate', '0.12.0'])).toBe(1)
  })
})

describe('npmEnv', () => {
  it('strips every npm token variable and keeps the OIDC request variables npm exchanges', () => {
    const env = npmEnv({
      PATH: '/bin',
      NODE_AUTH_TOKEN: 'x',
      NPM_TOKEN: 'x',
      'npm_config_//registry.npmjs.org/:_authToken': 'x',
      NPM_CONFIG__AUTHTOKEN: 'x',
      ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example.test',
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'oidc',
    })
    expect(env).toEqual({ PATH: '/bin', ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example.test', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'oidc' })
  })
})

describe('atLeast', () => {
  it('compares x.y.z numerically', () => {
    expect(atLeast('11.5.1', '11.5.1')).toBe(true)
    expect(atLeast('11.10.0', '11.5.1')).toBe(true)
    expect(atLeast('11.5.0', '11.5.1')).toBe(false)
    expect(atLeast('v24.22.2', '22.14.0')).toBe(true)
    expect(atLeast('22.13.9', '22.14.0')).toBe(false)
  })
})
