// The release script (scripts/release.mjs), on a stubbed git, npm and Forgejo. It has two modes and refuses every other
// word as an unknown command. publish-tag refuses an unsafe tag before anything is packed,
// publishes a pushed annotated tag once under the dist-tag distTagFor gives and prints only the record on stdout, and
// answers already-published from the registry; forgejo-release builds the Release from the record file or the registry,
// never the tag message, and takes a 409 as done; forgejoOf authorises with RELEASE_API_TOKEN or the git credential.
import { describe, expect, it } from 'vitest'
import { runRelease, distTagFor, forgejoOf, usernameOf } from './release.mjs'

const CHANGELOG = '# Changelog\n\nIntro.\n\n## 0.7.0 (2026-12-01)\n\nNew things.\n\n### Added\n\n- A prop.\n\n## 0.6.1 (2026-11-30)\n\nOld fix.\n'
const PACK = [{ filename: 'munero-brickyard-0.7.0.tgz', shasum: 'aaaa1111', integrity: 'sha512-xyz', entryCount: 812 }]

const REGISTRY = 'https://registry.example.test/npm/'
const TAGGED = { type: 'tag', object: 'tagobj1', remoteObject: 'tagobj1', commit: 'headsha', tagger: 'Pat Tagger <pat@example.test>' }
const VIEW = { name: '@munero/brickyard', version: '0.7.0', dist: { shasum: 'aaaa1111', integrity: 'sha512-xyz', fileCount: 812 }, 'dist-tags': { latest: '0.7.0' }, _npmUser: 'pat <pat@example.test>' }
const E404 = { status: 1, stdout: JSON.stringify({ error: { code: 'E404', summary: 'No match found for version 0.7.0' } }) }

/**
 * A world: git answers from a table keyed by its argument list; npm and Forgejo record what they were asked. `tag`
 * describes vX.Y.Z here and on origin (type 'tag' annotated, 'commit' lightweight, null absent); `view` and `distTags`
 * are the registry's answers to npm view (an object is found, a { status, stdout } is a raw answer such as E404).
 */
function world({ status = '', onMain = true, changelog = CHANGELOG, version = '0.7.0', tag = null, view = E404, distTags = { latest: '0.6.1' }, remotePack = PACK, files = {}, releaseStatus = 201 } = {}) {
  const calls = []
  const envs = []
  const tagName = 'refs/tags/v' + version
  const git = (args) => {
    calls.push(['git', ...args])
    const key = args.join(' ')
    if (key === 'status --porcelain --untracked-files=normal') return { status: 0, stdout: status }
    if (key === 'fetch --quiet origin main') return { status: 0, stdout: '' }
    if (key === 'rev-parse HEAD') return { status: 0, stdout: 'headsha\n' }
    if (key.startsWith('merge-base --is-ancestor')) return { status: onMain === 'error' ? 128 : onMain ? 0 : 1, stdout: '' }
    if (key.startsWith('ls-remote --tags origin')) {
      return { status: 0, stdout: tag?.remoteObject ? `${tag.remoteObject}\t${tagName}\n` : '' }
    }
    if (key === `cat-file -t ${tagName}`) return tag?.type ? { status: 0, stdout: tag.type + '\n' } : { status: 128, stdout: '', stderr: 'fatal: Not a valid object name' }
    if (key === `rev-parse --verify ${tagName}^{commit}`) return { status: 0, stdout: (tag?.commit ?? 'headsha') + '\n' }
    if (key === `rev-parse --verify ${tagName}`) return tag?.type ? { status: 0, stdout: tag.object + '\n' } : { status: 128, stdout: '' }
    if (key === `for-each-ref ${tagName} --format=%(taggername) %(taggeremail)`) return { status: 0, stdout: (tag?.tagger ?? '') + '\n' }
    throw new Error('unexpected git ' + key)
  }
  const answer = (value) => (value && 'status' in value ? value : { status: 0, stdout: JSON.stringify(value) })
  const npm = (args, env = {}) => {
    calls.push(['npm', ...args])
    envs.push([args[0], env.token])
    const key = args.join(' ')
    if (key === 'pack --json --pack-destination /scratch/pack') return { status: 0, stdout: JSON.stringify(PACK) }
    if (key === `pack @munero/brickyard@${version} --json --pack-destination /scratch/pack --registry ${REGISTRY}`) return { status: 0, stdout: JSON.stringify(remotePack) }
    if (key === `view @munero/brickyard@${version} --json --registry ${REGISTRY}`) return answer(view)
    if (key === `view @munero/brickyard dist-tags --json --registry ${REGISTRY}`) return answer(distTags)
    if (args[0] === 'publish') return { status: 0, stdout: '' }
    throw new Error('unexpected npm ' + key)
  }
  const releases = []
  const deps = {
    pkg: { name: '@munero/brickyard', version },
    registry: REGISTRY,
    git,
    npm,
    readChangelog: () => changelog,
    readFile: (file) => {
      if (file in files) return files[file]
      if (file.endsWith('.md')) return 'notes from ' + file
      throw new Error(`ENOENT: no such file ${file}`)
    },
    token: () => 'TOKEN',
    hostname: () => 'buildhost',
    username: () => 'builder',
    setPackModes: () => calls.push(['modes']),
    packDir: () => '/scratch/pack',
    forgejo: {
      repo: 'Owner/brickyard',
      createRelease: async (release) => {
        calls.push(['forgejo', release.tag_name])
        releases.push(release)
        return releaseStatus
      },
    },
    err: [],
    out: [],
  }
  deps.log = (line) => deps.out.push(line)
  deps.error = (line) => deps.err.push(line)
  return { deps, calls, releases, envs }
}

describe('release: the modes', () => {
  // Only publish-tag and forgejo-release exist: the publish-then-tag route, its preflight and the tag backfill are gone,
  // so each of those words, and no word at all, is an unknown command that touches nothing.
  for (const argv of [[], ['tag', '0.7.0', 'headsha', '--publisher', 'pat'], ['preflight'], ['--dry-run']]) {
    it(`refuses ${argv.length ? argv.join(' ') : 'no command'} as an unknown command, touching nothing`, async () => {
      const { deps, calls } = world({ tag: TAGGED })
      expect(await runRelease(argv, deps)).toBe(1)
      expect(deps.err.join('\n')).toMatch(/^release: (no command|unknown command "[^"]+"): usage: release\.mjs publish-tag <X\.Y\.Z> \[--dry-run\] \| forgejo-release <X\.Y\.Z> \[--record-file f\]$/)
      expect(calls).toEqual([])
      expect(deps.out).toEqual([])
    })
  }
})

const touchedNpm = (calls, sub) => calls.some(([tool, s]) => tool === 'npm' && s === sub)
const touchedTagOrPush = (calls) => calls.some(([tool, sub]) => tool === 'git' && (sub === 'tag' || sub === 'push'))
const RECORD = [
  'package: @munero/brickyard@0.7.0',
  `registry: ${REGISTRY}`,
  'commit: headsha',
  'shasum: aaaa1111',
  'integrity: sha512-xyz',
  'files: 812',
]

describe('release publish-tag: the refusals, before anything is packed or published', () => {
  const refusals = [
    ['a pre-release version', { tag: TAGGED }, ['publish-tag', '0.7.0-rc.1'], /^release: usage: release\.mjs publish-tag <X\.Y\.Z>/],
    ['a malformed version', { tag: TAGGED }, ['publish-tag', 'v0.7.0'], /^release: usage: release\.mjs publish-tag <X\.Y\.Z>/],
    ['a dirty tree', { tag: TAGGED, status: '?? notes.txt\n' }, null, /^release: the working tree is not clean/],
    ['a tag absent here', { tag: { ...TAGGED, type: null } }, null, /^release: v0\.7\.0 is not a tag here/],
    ['a tag absent on origin', { tag: { ...TAGGED, remoteObject: null } }, null, /^release: v0\.7\.0 is not on origin/],
    ['a lightweight tag', { tag: { ...TAGGED, type: 'commit' } }, null, /^release: v0\.7\.0 is a lightweight tag/],
    ['a local tag object unlike origin\'s', { tag: { ...TAGGED, remoteObject: 'tagobj2' } }, null, /^release: v0\.7\.0 here \(tagobj1\) is not origin's \(tagobj2\)/],
    ['a tag commit that is not HEAD', { tag: { ...TAGGED, commit: 'othersha' } }, null, /^release: v0\.7\.0 names othersha, not HEAD headsha/],
    ['a commit off origin/main', { tag: TAGGED, onMain: false }, null, /^release: v0\.7\.0's commit headsha is not on origin\/main/],
    ['a merge-base error', { tag: TAGGED, onMain: 'error' }, null, /^release: could not compare v0\.7\.0's commit headsha with origin\/main \(git merge-base exited 128\)/],
    ['no CHANGELOG section', { tag: TAGGED, changelog: '# Changelog\n\n## 0.6.1\n\nOld.\n' }, null, /^release: CHANGELOG\.md has no "## 0\.7\.0" section/],
    ['a registry answer other than E404', { tag: TAGGED, view: { status: 1, stdout: JSON.stringify({ error: { code: 'E401', summary: 'Unauthorized' } }) } }, null, /^release: the registry did not answer for @munero\/brickyard@0\.7\.0 \(npm view exited 1, E401\)/],
    ['an empty registry answer', { tag: TAGGED, view: { status: 0, stdout: '' } }, null, /^release: the registry did not answer for @munero\/brickyard@0\.7\.0 \(npm view exited 0, no JSON\)/],
  ]

  for (const [name, options, argv, message] of refusals) {
    it(`refuses ${name}`, async () => {
      const { deps, calls } = world(options)
      expect(await runRelease(argv ?? ['publish-tag', '0.7.0'], deps)).toBe(1)
      expect(deps.err.join('\n')).toMatch(message)
      expect(deps.out).toEqual([])
      expect(touchedNpm(calls, 'pack')).toBe(false)
      expect(touchedNpm(calls, 'publish')).toBe(false)
      expect(touchedTagOrPush(calls)).toBe(false)
    })
  }

  it('refuses a package.json that is not the tag\'s version', async () => {
    const { deps, calls } = world({ tag: TAGGED })
    deps.pkg.version = '0.6.9'
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(1)
    expect(deps.err.join('\n')).toMatch(/^release: package\.json is 0\.6\.9, not 0\.7\.0/)
    expect(touchedNpm(calls, 'pack')).toBe(false)
    expect(touchedNpm(calls, 'publish')).toBe(false)
  })

  it('refuses a package.json with a publishConfig: the shipped manifest names no registry, scripts/registry.mjs does', async () => {
    const { deps, calls } = world({ tag: TAGGED })
    deps.pkg.publishConfig = { registry: REGISTRY }
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(1)
    expect(deps.err.join('\n')).toMatch(/^release: package\.json has a publishConfig/)
    expect(touchedNpm(calls, 'pack')).toBe(false)
    expect(touchedNpm(calls, 'publish')).toBe(false)
  })

  it('asks the registry only after every git and file guard has passed', async () => {
    const { deps, calls } = world({ tag: { ...TAGGED, type: 'commit' } })
    await runRelease(['publish-tag', '0.7.0'], deps)
    expect(calls.some(([tool]) => tool === 'npm')).toBe(false)
  })
})

describe('release publish-tag: publishing a pushed tag once', () => {
  it('a first publish packs once, publishes that tarball under its dist-tag, and prints only the record on stdout', async () => {
    const { deps, calls, envs } = world({ tag: TAGGED })
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(0)
    const npmCalls = calls.filter(([tool]) => tool === 'npm').map((c) => c.slice(1, 3).join(' '))
    expect(npmCalls).toEqual(['view @munero/brickyard@0.7.0', 'view @munero/brickyard', 'pack --json', 'publish /scratch/pack/munero-brickyard-0.7.0.tgz'])
    expect(calls.filter(([tool, sub]) => tool === 'npm' && sub === 'pack')).toHaveLength(1)
    // The files' permissions are part of the archive: set before it is packed, so both registries get one checksum.
    expect(calls[calls.findIndex(([tool, sub]) => tool === 'npm' && sub === 'pack') - 1]).toEqual(['modes'])
    expect(calls.find(([tool, sub]) => tool === 'npm' && sub === 'publish')).toEqual(['npm', 'publish', '/scratch/pack/munero-brickyard-0.7.0.tgz', '--registry', REGISTRY, '--tag', 'latest'])
    expect(envs.filter(([sub]) => sub === 'view' || sub === 'publish').every(([, token]) => token === 'TOKEN')).toBe(true)
    expect(deps.out.join('\n')).toBe(['status: published', ...RECORD, 'publisher: Pat Tagger <pat@example.test> via builder on buildhost', 'dist-tag: latest'].join('\n'))
    expect(touchedTagOrPush(calls)).toBe(false)
    expect(deps.err).toEqual([])
  })

  it('publishes an older line under release-X.Y when a higher version is latest', async () => {
    const { deps, calls } = world({ tag: TAGGED, distTags: { latest: '0.8.0' } })
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(0)
    expect(calls.find(([tool, sub]) => tool === 'npm' && sub === 'publish').slice(-2)).toEqual(['--tag', 'release-0.7'])
    expect(deps.out.join('\n')).toMatch(/\ndist-tag: release-0\.7$/)
  })

  it('publishes as latest when the package has never been published (dist-tags E404)', async () => {
    const { deps, calls } = world({ tag: TAGGED, distTags: E404 })
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(0)
    expect(calls.find(([tool, sub]) => tool === 'npm' && sub === 'publish').slice(-2)).toEqual(['--tag', 'latest'])
  })

  it('a version already in the registry prints status: already-published and the registry\'s record, and never publishes', async () => {
    const { deps, calls } = world({ tag: TAGGED, view: VIEW })
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(0)
    expect(deps.out.join('\n')).toBe(['status: already-published', ...RECORD, 'publisher: pat <pat@example.test>', 'dist-tag: latest'].join('\n'))
    expect(touchedNpm(calls, 'publish')).toBe(false)
    expect(touchedNpm(calls, 'pack')).toBe(false)
    expect(touchedTagOrPush(calls)).toBe(false)
  })

  it('counts the files in the downloaded tarball when the registry gives no dist.fileCount', async () => {
    const view = { ...VIEW, dist: { shasum: 'aaaa1111', integrity: 'sha512-xyz' }, _npmUser: undefined, 'dist-tags': { latest: '0.8.0' } }
    const { deps, calls } = world({ tag: TAGGED, view, remotePack: [{ ...PACK[0], entryCount: 799 }] })
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(0)
    expect(calls).toContainEqual(['npm', 'pack', '@munero/brickyard@0.7.0', '--json', '--pack-destination', '/scratch/pack', '--registry', REGISTRY])
    const out = deps.out.join('\n')
    expect(out).toContain('\nfiles: 799\n')
    expect(out).toContain('\npublisher: not recorded by the registry\n')
    expect(out).toMatch(/\ndist-tag: none$/)
    expect(touchedNpm(calls, 'publish')).toBe(false)
  })

  it('refuses to count files in a downloaded tarball whose shasum is not the registry\'s', async () => {
    const view = { ...VIEW, dist: { shasum: 'aaaa1111', integrity: 'sha512-xyz' } }
    const { deps, calls } = world({ tag: TAGGED, view, remotePack: [{ ...PACK[0], shasum: 'bbbb2222' }] })
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(1)
    expect(deps.err.join('\n')).toMatch(/downloaded tarball's shasum bbbb2222 is not the registry's aaaa1111/)
    expect(deps.out).toEqual([])
    expect(touchedNpm(calls, 'publish')).toBe(false)
  })

  it('a dry run runs npm publish --dry-run without the token and prints status: dry-run', async () => {
    const { deps, calls, envs } = world({ tag: TAGGED })
    expect(await runRelease(['publish-tag', '0.7.0', '--dry-run'], deps)).toBe(0)
    expect(calls.find(([tool, sub]) => tool === 'npm' && sub === 'publish')).toEqual(['npm', 'publish', '/scratch/pack/munero-brickyard-0.7.0.tgz', '--registry', REGISTRY, '--tag', 'latest', '--dry-run'])
    expect(envs.find(([sub]) => sub === 'publish')[1]).toBeUndefined()
    expect(deps.out.join('\n')).toMatch(/^status: dry-run\npackage: @munero\/brickyard@0\.7\.0\n/)
  })

  it('a failed npm publish exits 1 and prints no record', async () => {
    const { deps } = world({ tag: TAGGED })
    const npm = deps.npm
    deps.npm = (args, env) => (args[0] === 'publish' ? { status: 1, stdout: '' } : npm(args, env))
    expect(await runRelease(['publish-tag', '0.7.0'], deps)).toBe(1)
    expect(deps.err.join('\n')).toMatch(/^release: npm publish failed \(exit 1\)/)
    expect(deps.out).toEqual([])
  })
})

describe('distTagFor: latest only above the current latest', () => {
  it('gives latest above the current latest or with none, else release-X.Y', () => {
    expect(distTagFor('0.11.0', '0.10.1')).toBe('latest')
    expect(distTagFor('0.10.10', '0.10.9')).toBe('latest')
    expect(distTagFor('1.0.0', '0.99.99')).toBe('latest')
    expect(distTagFor('0.5.0', undefined)).toBe('latest')
    expect(distTagFor('0.10.2', '0.11.0')).toBe('release-0.10')
    expect(distTagFor('0.11.0', '0.11.0')).toBe('release-0.11')
    expect(distTagFor('0.11.0', '0.11.0-rc.1')).toBe('latest')
  })
})

describe('release forgejo-release: the Release from the publish record', () => {
  const recordFile = ['status: published', ...RECORD, 'publisher: Pat Tagger <pat@example.test> via builder on buildhost', 'dist-tag: latest', ''].join('\n')
  const onOrigin = { tag: TAGGED }
  const readsTagMessage = (calls) => calls.some(([tool, sub, ...rest]) => tool === 'git' && (sub === 'for-each-ref' || sub === 'cat-file' && rest[0] === '-p' || sub === 'show' && !rest[0]?.endsWith(':package.json')))

  it('with --record-file, posts the CHANGELOG section, --- and the file\'s record, and never reads the tag message or the registry', async () => {
    const { deps, calls, releases } = world({ ...onOrigin, files: { '.publish-record': recordFile } })
    expect(await runRelease(['forgejo-release', '0.7.0', '--record-file', '.publish-record'], deps)).toBe(0)
    expect(releases).toHaveLength(1)
    expect(releases[0]).toMatchObject({ tag_name: 'v0.7.0', name: 'Brickyard 0.7.0', draft: false, prerelease: false })
    expect(releases[0].body).toBe(`New things.\n\n### Added\n\n- A prop.\n\n---\n\n${[...RECORD, 'publisher: Pat Tagger <pat@example.test> via builder on buildhost', 'dist-tag: latest'].join('\n')}\n`)
    expect(calls.some(([tool]) => tool === 'npm')).toBe(false)
    expect(readsTagMessage(calls)).toBe(false)
  })

  it('refuses a record file for another version, a dry-run record, and a missing file', async () => {
    const other = world({ ...onOrigin, files: { r: recordFile.replace('@0.7.0', '@0.6.1') } })
    expect(await runRelease(['forgejo-release', '0.7.0', '--record-file', 'r'], other.deps)).toBe(1)
    expect(other.deps.err.join('\n')).toMatch(/r does not record @munero\/brickyard@0\.7\.0/)
    const dry = world({ ...onOrigin, files: { r: recordFile.replace('status: published', 'status: dry-run') } })
    expect(await runRelease(['forgejo-release', '0.7.0', '--record-file', 'r'], dry.deps)).toBe(1)
    expect(dry.deps.err.join('\n')).toMatch(/r is not a publish record \(status: dry-run\)/)
    const missing = world(onOrigin)
    expect(await runRelease(['forgejo-release', '0.7.0', '--record-file', 'gone'], missing.deps)).toBe(1)
    expect(missing.deps.err.join('\n')).toMatch(/could not read the record file gone/)
    for (const w of [other, dry, missing]) expect(w.releases).toHaveLength(0)
  })

  it('without --record-file, reads the record from the registry, counting the tarball\'s files when dist.fileCount is absent', async () => {
    const view = { ...VIEW, dist: { shasum: 'aaaa1111', integrity: 'sha512-xyz' } }
    const { deps, calls, releases } = world({ ...onOrigin, view })
    expect(await runRelease(['forgejo-release', '0.7.0'], deps)).toBe(0)
    expect(calls).toContainEqual(['npm', 'pack', '@munero/brickyard@0.7.0', '--json', '--pack-destination', '/scratch/pack', '--registry', REGISTRY])
    expect(releases[0].body).toBe(`New things.\n\n### Added\n\n- A prop.\n\n---\n\n${[...RECORD, 'publisher: pat <pat@example.test>', 'dist-tag: latest'].join('\n')}\n`)
    expect(readsTagMessage(calls)).toBe(false)
  })

  it('without --record-file, refuses a version the registry does not hold', async () => {
    const { deps, releases } = world(onOrigin)
    expect(await runRelease(['forgejo-release', '0.7.0'], deps)).toBe(1)
    expect(deps.err.join('\n')).toMatch(/@munero\/brickyard@0\.7\.0 is not in the registry/)
    expect(releases).toHaveLength(0)
  })

  it('takes an existing Release (HTTP 409) as already done, exit 0', async () => {
    const { deps } = world({ ...onOrigin, files: { r: recordFile }, releaseStatus: 409 })
    expect(await runRelease(['forgejo-release', '0.7.0', '--record-file', 'r'], deps)).toBe(0)
    expect(deps.out.join('\n')).toMatch(/v0\.7\.0 already has a Forgejo Release/)
  })

  it('refuses a tag that is not on origin, a version with no CHANGELOG section, and a pre-release version', async () => {
    const absent = world({ tag: { ...TAGGED, remoteObject: null }, files: { r: recordFile } })
    expect(await runRelease(['forgejo-release', '0.7.0', '--record-file', 'r'], absent.deps)).toBe(1)
    expect(absent.deps.err.join('\n')).toMatch(/v0\.7\.0 is not on origin/)
    const noNotes = world({ ...onOrigin, files: { r: recordFile }, changelog: '# Changelog\n' })
    expect(await runRelease(['forgejo-release', '0.7.0', '--record-file', 'r'], noNotes.deps)).toBe(1)
    expect(noNotes.deps.err.join('\n')).toMatch(/CHANGELOG\.md has no "## 0\.7\.0" section/)
    const pre = world(onOrigin)
    expect(await runRelease(['forgejo-release', '0.7.0-rc.1'], pre.deps)).toBe(1)
    expect(pre.deps.err.join('\n')).toMatch(/usage: release\.mjs forgejo-release <X\.Y\.Z>/)
    for (const w of [absent, noNotes, pre]) expect(w.releases).toHaveLength(0)
  })
})

describe('forgejoOf: the Forgejo client CI and the recovery use', () => {
  const ORIGIN = 'https://git.example.test/Owner/brickyard.git'
  const fakeFetch = (status) => {
    const seen = []
    const fetch = async (url, init) => {
      seen.push({ url, init })
      return { status, text: async () => 'body' }
    }
    return { fetch, seen }
  }

  it('authorises with RELEASE_API_TOKEN, never FORGEJO_TOKEN, and returns 201 or 409', async () => {
    const created = fakeFetch(201)
    const client = forgejoOf(ORIGIN, { env: { RELEASE_API_TOKEN: ' rel-token ', FORGEJO_TOKEN: 'forgejo-token' }, fetch: created.fetch, credential: () => 'cred' })
    expect(client.repo).toBe('Owner/brickyard')
    expect(await client.createRelease({ tag_name: 'v0.7.0' })).toBe(201)
    expect(created.seen[0].url).toBe('https://git.example.test/api/v1/repos/Owner/brickyard/releases')
    expect(created.seen[0].init.headers.Authorization).toBe('token rel-token')
    const existing = fakeFetch(409)
    expect(await forgejoOf(ORIGIN, { env: { RELEASE_API_TOKEN: 't' }, fetch: existing.fetch, credential: () => null }).createRelease({})).toBe(409)
  })

  it('falls back to the git credential for origin\'s host, and ignores FORGEJO_TOKEN', async () => {
    const created = fakeFetch(201)
    const hosts = []
    const client = forgejoOf(ORIGIN, { env: { FORGEJO_TOKEN: 'forgejo-token' }, fetch: created.fetch, credential: (host) => (hosts.push(host), 'cred-pass') })
    await client.createRelease({})
    expect(hosts).toEqual(['git.example.test'])
    expect(created.seen[0].init.headers.Authorization).toBe('token cred-pass')
  })

  it('throws on any other status and when there is no token, without printing one', async () => {
    const failed = fakeFetch(500)
    await expect(forgejoOf(ORIGIN, { env: { RELEASE_API_TOKEN: 'sekrit' }, fetch: failed.fetch, credential: () => null }).createRelease({})).rejects.toThrow(/^HTTP 500 from git\.example\.test: body$/)
    await expect(forgejoOf(ORIGIN, { env: {}, fetch: failed.fetch, credential: () => null }).createRelease({})).rejects.toThrow(/no Forgejo token: set RELEASE_API_TOKEN or store a git credential for git\.example\.test/)
  })
})

describe('usernameOf: the "via <user>" in the publisher line, which never throws', () => {
  const throws = () => {
    throw new Error('ENOENT: no such file or directory, uv_os_get_passwd')
  }

  it('takes USER first', () => {
    expect(usernameOf({ env: { USER: 'brickyard-publish' }, userInfo: () => ({ username: 'other' }) })).toBe('brickyard-publish')
  })

  it('takes USER when userInfo throws (a container uid with no passwd entry)', () => {
    expect(usernameOf({ env: { USER: 'brickyard-publish' }, userInfo: throws })).toBe('brickyard-publish')
  })

  it('falls back to userInfo when USER is unset or blank', () => {
    expect(usernameOf({ env: {}, userInfo: () => ({ username: 'deploy' }) })).toBe('deploy')
    expect(usernameOf({ env: { USER: '  ' }, userInfo: () => ({ username: 'deploy' }) })).toBe('deploy')
  })

  it('gives "unknown user" when USER is unset and userInfo throws', () => {
    expect(usernameOf({ env: {}, userInfo: throws })).toBe('unknown user')
    expect(usernameOf({ env: {}, userInfo: () => ({ username: '' }) })).toBe('unknown user')
  })
})
