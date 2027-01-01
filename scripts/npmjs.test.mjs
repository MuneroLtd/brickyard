// The npmjs.com publish (scripts/npmjs.mjs), on a stubbed git and npm. At the tag on the GitHub mirror it refuses a
// version or checkout that disagrees before anything runs, answers a version npmjs.com already holds as a green no-op,
// gates itself with npm run check:release and npm run consumer:check when it packs, and publishes only the tarball that
// was packed, with --access public under trusted publishing: no npm token anywhere, and every token variable stripped from
// npm's environment.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { NPMJS, atLeast, npmEnv, readTarball, runNpmjs } from './npmjs.mjs'

const COMMIT = 'a'.repeat(40)
const PKG = { name: '@munero/brickyard', version: '0.12.0' }
const E404 = { status: 1, stdout: JSON.stringify({ error: { code: 'E404', summary: 'Not Found' } }) }
const MANIFEST = `${JSON.stringify(PKG)}\n`
const INTEGRITY = `sha512-${'z'.repeat(86)}==`
const PACK = { filename: 'munero-brickyard-0.12.0.tgz', name: '@munero/brickyard', version: '0.12.0', shasum: 'c'.repeat(40), integrity: INTEGRITY, entryCount: 1041 }

/**
 * A world: git answers from a few facts (HEAD, the tag's commit, whether it is on main, the tree's status); npm answers
 * view from `view` and `distTags` (an object is found, { status, stdout } a raw answer such as E404), `run <script>` from
 * `fail` (the script that exits 1), and records every call.
 */
function world({ head = COMMIT, tagged = COMMIT, onMain = 0, dirty = '', npmVersion = '11.19.1', nodeVersion = '24.22.2', view = E404, distTags = { latest: '0.11.1' }, pack = PACK, fail = null, pkg = PKG, tarball = {} } = {}) {
  const calls = []
  const answer = (v) => (v && 'status' in v ? v : { status: 0, stdout: JSON.stringify(v) })
  const deps = {
    pkg,
    manifest: MANIFEST,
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
    emptyFolder: (folder) => folder,
    tarball: (folder) => {
      const t = { names: [PACK.filename], integrity: INTEGRITY, manifest: MANIFEST, ...tarball }
      return { names: t.names, integrity: () => t.integrity, unpack: () => ({ folder: `${folder}-unpacked/package`, manifest: t.manifest }) }
    },
    outputs: {},
    output: (name, value) => (deps.outputs[name] = value),
    out: [],
    err: [],
  }
  deps.log = (l) => deps.out.push(l)
  deps.error = (l) => deps.err.push(l)
  return { deps, calls, run: (argv) => runNpmjs(argv, deps) }
}
const npmCalls = (calls) => calls.filter(([w]) => w === 'npm').map(([, ...a]) => a.join(' '))

const PACKING = ['pack', '0.12.0', '/tmp/pack']
const PUBLISHING = ['publish', '0.12.0', '/tmp/pack', INTEGRITY]
const held = { name: PKG.name, version: '0.12.0', dist: { shasum: 'd'.repeat(40), fileCount: 1041 } }

describe('npmjs.mjs pack (the job that runs the dependencies)', () => {
  it('runs check:release and consumer:check, packs once and hands on the integrity, and publishes nothing', async () => {
    const w = world()
    expect(await w.run(PACKING)).toBe(0)
    expect(npmCalls(w.calls)).toEqual([
      `view @munero/brickyard@0.12.0 --json --registry ${NPMJS}`,
      'run check:release',
      'run consumer:check',
      'pack --json --pack-destination /tmp/pack',
    ])
    expect(w.deps.outputs).toEqual({ packed: 'yes', integrity: INTEGRITY })
    expect(w.deps.out.join('\n')).toMatch(/^status: packed$/m)
    expect(w.deps.out.join('\n')).toMatch(/^files: 1041$/m)
  })

  it('a version npmjs.com already holds is a green no-op: no check and no pack', async () => {
    const w = world({ view: held })
    expect(await w.run(PACKING)).toBe(0)
    expect(npmCalls(w.calls)).toEqual([`view @munero/brickyard@0.12.0 --json --registry ${NPMJS}`])
    expect(w.deps.outputs).toEqual({ packed: 'no' })
    expect(w.deps.out.join('\n')).toMatch(/^status: already-published$/m)
  })

  it('a red check or consumer:check stops the run before anything is packed', async () => {
    for (const script of ['run check:release', 'run consumer:check']) {
      const w = world({ fail: script })
      expect(await w.run(PACKING)).toBe(1)
      expect(w.deps.err.join('\n')).toContain(`npm ${script} failed`)
      expect(npmCalls(w.calls).some((c) => c.startsWith('pack'))).toBe(false)
      expect(w.deps.outputs).toEqual({})
    }
  })

  it('refuses a tarball that is not this package at X.Y.Z, and hands nothing on', async () => {
    const w = world({ pack: { ...PACK, version: '0.12.1' } })
    expect(await w.run(PACKING)).toBe(1)
    expect(w.deps.err.join('\n')).toMatch(/not @munero\/brickyard@0\.12\.0/)
    expect(w.deps.outputs).toEqual({})
  })
})

describe('npmjs.mjs publish (the job that may publish)', () => {
  it('publishes the unpacked tarball to npmjs.com with --access public, running no script and no check, with no token', async () => {
    const w = world()
    expect(await w.run(PUBLISHING)).toBe(0)
    expect(npmCalls(w.calls)).toEqual([
      '--version',
      `view @munero/brickyard@0.12.0 --json --registry ${NPMJS}`,
      `view @munero/brickyard dist-tags --json --registry ${NPMJS}`,
      `publish /tmp/pack-unpacked/package --ignore-scripts --registry ${NPMJS} --access public --tag latest`,
    ])
    expect(w.deps.out.join('\n')).toMatch(/^status: published$/m)
    // Trusted publishing: no --provenance (npm attests on its own where the repository allows it) and no token flag.
    expect(npmCalls(w.calls).join('\n')).not.toMatch(/provenance|_authToken|--otp/)
  })

  it('publishes a patch to an older line under release-X.Y, never moving latest', async () => {
    const w = world({ distTags: { latest: '0.13.0' } })
    expect(await w.run(PUBLISHING)).toBe(0)
    expect(npmCalls(w.calls).at(-1)).toMatch(/--tag release-0\.12$/)
  })

  it('a version npmjs.com already holds is a green no-op', async () => {
    const w = world({ view: held })
    expect(await w.run(PUBLISHING)).toBe(0)
    expect(npmCalls(w.calls).some((c) => c.startsWith('publish'))).toBe(false)
  })

  it('refuses a folder or a tarball that is not what was packed, before it asks npmjs.com anything', async () => {
    for (const [tarball, msg] of [
      [{ names: [] }, /it holds nothing/],
      [{ names: ['a.tgz', 'b.tgz'] }, /it holds a\.tgz, b\.tgz/],
      [{ names: ['package.json'] }, /must hold one file, the tarball/],
      [{ integrity: `sha512-${'y'.repeat(86)}==` }, /is not the tarball that was packed/],
      [{ manifest: MANIFEST.replace('0.12.0', '0.12.1') }, /does not hold the package\.json of v0\.12\.0/],
    ]) {
      const w = world({ tarball })
      expect(await w.run(PUBLISHING), `${msg}`).toBe(1)
      expect(w.deps.err.join('\n')).toMatch(msg)
      expect(npmCalls(w.calls)).toEqual(['--version'])
    }
  })

  it('a failed publish fails the run', async () => {
    const w = world({ fail: 'publish' })
    expect(await w.run(PUBLISHING)).toBe(1)
    expect(w.deps.err.join('\n')).toMatch(/npm publish .* failed/)
  })

  it('refuses a bad integrity, and npm or Node too old for trusted publishing', async () => {
    for (const [opts, argv, msg] of [
      [{}, PUBLISHING.slice(0, 3), /usage/],
      [{}, [...PUBLISHING.slice(0, 3), 'sha512-zz'], /usage/],
      [{}, [...PUBLISHING, 'extra'], /usage/],
      [{ npmVersion: '10.9.2' }, PUBLISHING, /npm 10\.9\.2 is older than 11\.5\.1/],
      [{ nodeVersion: '20.19.2' }, PUBLISHING, /Node 20\.19\.2 is older than 22\.14\.0/],
    ]) {
      const w = world(opts)
      expect(await w.run(argv), `${msg}`).toBe(1)
      expect(w.deps.err.join('\n')).toMatch(msg)
      expect(npmCalls(w.calls).filter((c) => c !== '--version')).toEqual([])
    }
  })
})

describe('npmjs.mjs, both commands', () => {
  it('refuse before anything runs: a bad version, a checkout that is not the tag on main', async () => {
    for (const command of [PACKING, PUBLISHING]) {
      const at = (version) => [command[0], version, ...command.slice(2)]
      for (const [opts, argv, msg] of [
        [{}, at('0.12.0-rc.1'), /usage/],
        [{}, command.slice(0, 1), /usage/],
        [{}, command.slice(0, 2), /usage/],
        [{}, [...command, 'extra'], /usage/],
        [{ tagged: 'f'.repeat(40) }, command, /v0\.12\.0 names f+, not HEAD/],
        [{ tagged: null }, command, /reading v0\.12\.0 failed/],
        [{ onMain: 1 }, command, /is not on origin\/main/],
        [{ onMain: 128 }, command, /could not tell whether/],
        [{ dirty: ' M index.json\n' }, command, /not clean/],
        [{ pkg: { ...PKG, version: '0.11.9' } }, command, /package\.json is 0\.11\.9, not 0\.12\.0/],
      ]) {
        const w = world(opts)
        expect(await w.run(argv), `${command[0]} ${msg}`).toBe(1)
        expect(w.deps.err.join('\n')).toMatch(msg)
        expect(npmCalls(w.calls).filter((c) => c !== '--version')).toEqual([])
      }
    }
  })

  it('refuse an npmjs.com answer that is neither found nor E404 (never read as absent)', async () => {
    for (const command of [PACKING, PUBLISHING]) {
      const w = world({ view: { status: 1, stdout: JSON.stringify({ error: { code: 'E500' } }) } })
      expect(await w.run(command)).toBe(1)
      expect(w.deps.err.join('\n')).toMatch(/npmjs\.com did not answer .*E500/)
      expect(npmCalls(w.calls).filter((c) => !/^(?:--version|view )/.test(c))).toEqual([])
    }
  })

  it('refuses an unknown command', async () => {
    expect(await world().run(['frobnicate', '0.12.0'])).toBe(1)
  })
})

describe('readTarball', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'npmjs-test-'))
  const made = [dir]
  afterAll(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })))

  /** A folder with one tarball in it, made by tar from files (or links) in the order given. */
  const tarball = (name, entries) => {
    const source = path.join(dir, name)
    const out = path.join(dir, `${name}-out`)
    fs.mkdirSync(out)
    for (const [file, content] of entries) {
      fs.mkdirSync(path.dirname(path.join(source, file)), { recursive: true })
      if (typeof content === 'string') fs.writeFileSync(path.join(source, file), content)
      else fs.symlinkSync(content.link, path.join(source, file))
    }
    const r = spawnSync('tar', ['-czf', path.join(out, 'x.tgz'), '-C', source, ...entries.map(([file]) => file)], { encoding: 'utf8' })
    expect(r.status, r.stderr).toBe(0)
    return readTarball(out)
  }

  it("reads what npm packed: npm's own integrity, and a folder npm packs into the same tarball again", () => {
    const source = path.join(dir, 'source')
    const out = path.join(dir, 'out')
    fs.mkdirSync(source)
    fs.mkdirSync(out)
    fs.writeFileSync(path.join(source, 'package.json'), MANIFEST)
    fs.writeFileSync(path.join(source, 'index.js'), 'export {}\n')
    const pack = (args) => {
      const r = spawnSync('npm', ['pack', '--json', ...args], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      return JSON.parse(r.stdout)[0]
    }
    const packed = pack(['--pack-destination', out, source])
    const t = readTarball(out)
    expect(t.names).toEqual([packed.filename])
    expect(t.integrity()).toBe(packed.integrity)
    const unpacked = t.unpack()
    made.push(path.dirname(unpacked.folder))
    expect(unpacked.manifest).toBe(MANIFEST)
    expect(pack(['--dry-run', unpacked.folder]).integrity).toBe(packed.integrity)
  })

  it('refuses a second package.json under another folder, which npm would read in place of the first', () => {
    const t = tarball('second', [['package/package.json', MANIFEST], ['zz/package.json', MANIFEST.replace(PKG.name, 'another')]])
    expect(() => t.unpack()).toThrow(/must hold package\/ alone; it holds package, zz/)
  })

  it.each(['npm-shrinkwrap.json', 'binding.gyp'])('refuses %s beside the package.json', (file) => {
    const t = tarball(file, [['package/package.json', MANIFEST], [`package/${file}`, '{}']])
    expect(() => t.unpack()).toThrow(`holds ${file}, which changes what an install does`)
  })

  it('refuses a package.json that is a link or is missing', () => {
    const link = tarball('link', [['package/other.json', MANIFEST], ['package/package.json', { link: 'other.json' }]])
    const none = tarball('none', [['package/index.js', '']])
    for (const t of [link, none]) expect(() => t.unpack()).toThrow(/holds no package\/package\.json/)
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
