// ./ctl.sh, the one deploy front door, against stand-ins. For the release-tag commands (`deploy --target live --tag`,
// `publish --tag`, `release --tag`, `test`) a checkout whose origin holds annotated, lightweight, pre-release and
// off-main tags, an `ssh` that hands the one word it is sent to a stand-in for the apps forced commands, and a local
// web server serving a stand-in html/ folder for the live checks. The live site has no other form: a
// positional version is a usage error that touches nothing. For `deploy --target staging`
// a checkout with an origin/main, an `ssh` whose forced command records the archive it
// is sent and marks the commit served, and a web server that answers with the staging headers. And the
// build-and-stage helper run on its own, as the staging image's build stage runs it.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const root = path.join(import.meta.dirname, '..')
const ctl = path.join(root, 'ctl.sh')
const helper = path.join(root, 'scripts', 'site-build.sh')
const sh = (cmd, cwd) => {
  const r = spawnSync('bash', ['-c', cmd], { cwd, encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`${cmd}: ${r.stderr}`)
  return r.stdout
}
const write = (file, text, mode) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text, { mode })
}
const read = (file) => fs.readFileSync(file, 'utf8')
// Every file under dir, relative, with its contents: the whole served tree, so a stray or missing file shows.
const tree = (dir) => {
  const out = {}
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else out[path.relative(dir, p)] = read(p)
    }
  }
  walk(dir)
  return out
}

let tmp, bin, site, server, url, calls

// The stand-in npm: `ci` and `run build` only log; the two app builds write what the real ones do (the site's pages,
// assets, not-found page and its copy of index.json at components/ from the source's package.json version; the
// catalogue's page and its own copy of index.json). BUILD_DROP names a built file
// the last build step then leaves out, as a broken build would. It starts no node: a node start is a fifth of a second
// idle and over a second under a full suite's load. The source's package.json is one line of JSON.stringify output, so
// sed reads its version.
const fakeNpm = `#!/bin/bash
echo "npm $*" >> "$CALLS"
echo "$TEST_SINCE|$TEST_FILES|$FORGE_TOKEN$FORGEJO_TOKEN$GITHUB_TOKEN$TEST_DEPTH" > "$CALLS.env"
pwd > "$CALLS.pwd"
v=$(sed -n 's/.*"version":"\\([^"]*\\)".*/\\1/p' package.json)
[ "$*" != "$NPM_FAIL" ] || exit 7
case "$*" in
  "run site:build") mkdir -p apps/site/dist/assets apps/site/dist/components; echo "site $v" > apps/site/dist/index.html; echo js > apps/site/dist/assets/site.js; echo "llms $v" > apps/site/dist/llms.txt
    echo "not found $v" > apps/site/dist/404.html; echo "components $v" > apps/site/dist/components/index.html
    echo "{\\"version\\": \\"$v\\"}" > apps/site/dist/components/index.json
    touch -d @1000000000 apps/site/dist/index.html ;;
  "run catalog:build") mkdir -p apps/catalog/dist/assets; echo "catalog $v" > apps/catalog/dist/index.html
    echo "{\\"version\\": \\"$v\\"}" > apps/catalog/dist/index.json
    [ -z "$BUILD_DROP" ] || rm "$BUILD_DROP" ;;
esac
`
// The stand-in docker: log the arguments, then run the command in the mounted folder with only the environment a container
// gets: HOME, and the variables named with -e.
const fakeDocker = `#!/bin/bash
printf '%s\\n' "$*" > "$CALLS.docker"
vars=(PATH="$PATH" CALLS="$CALLS" NPM_FAIL="$NPM_FAIL")
shift
while [ $# -gt 0 ]; do case "$1" in
  -e) case "$2" in *=*) vars+=("$2") ;; *) [ -z "\${!2+x}" ] || vars+=("$2=\${!2}") ;; esac; shift 2 ;;
  -v) folder="\${2%%:*}"; shift 2 ;;
  --user | --cap-drop | --security-opt | -w) shift 2 ;;
  --*) shift ;;
  *) break ;;
esac; done
shift
cd "$folder" && exec env -i "\${vars[@]}" "$@"
`
// The stand-in ssh: log the whole argument list (the tests read the options and the key file), drop the options and
// the host, log the command, run it here with ssh's stdin. A command that is one release word (vX.Y.Z@<sha>) goes to
// the stand-in forced command instead, as sshd hands a forced command the requested one in SSH_ORIGINAL_COMMAND.
const fakeSsh = `#!/bin/bash
printf '%s\\n' "$*" >> "$CALLS.argv"
key=""
while [ $# -gt 0 ]; do case "$1" in -i) key="$2"; shift 2 ;; -o | -l | -p) shift 2 ;; -*) shift ;; *) break ;; esac; done
[ -z "$key" ] || { stat -c '%a' "$key" > "$CALLS.keymode"; cat "$key" > "$CALLS.key"; }
host="$1"; shift
echo "ssh $host $*" >> "$CALLS"
case "$*" in v[0-9]*@*) export SSH_ORIGINAL_COMMAND="$*"; exec fake-receiver "$host" ;; esac
exec bash -c "$*"
`
// The stand-in for the apps forced commands (brickyard-publish and deploy-live): logs who it ran as and the word, keeps whatever arrived on stdin (it must be nothing), prints
// RECEIVER_OUT on stdout and exits RECEIVER_EXIT (255 stands for ssh's own failure). RECEIVER_SERVE names the served
// components/index.json the deploy receiver rewrites to the word's version, as its swap to the new release would.
const fakeReceiver = `#!/bin/bash
echo "receiver $1 $SSH_ORIGINAL_COMMAND" >> "$CALLS"
cat > "$CALLS.stdin"
if [ -n "$RECEIVER_SERVE" ]; then v="\${SSH_ORIGINAL_COMMAND%@*}"; printf '{"version": "%s"}\\n' "\${v#v}" > "$RECEIVER_SERVE"; fi
[ -z "$RECEIVER_OUT" ] || printf '%s\\n' "$RECEIVER_OUT"
exit "\${RECEIVER_EXIT:-0}"
`
// The stand-in scripts/release.mjs a tag checkout carries: records its arguments, its folder and the record file it
// found there, and exits RELEASE_EXIT.
const fakeReleaseMjs = `import fs from 'node:fs'
const record = fs.existsSync('.publish-record') ? fs.readFileSync('.publish-record', 'utf8') : null
fs.writeFileSync(process.env.CALLS + '.release', JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(), record }))
process.exit(Number(process.env.RELEASE_EXIT || 0))
`
// The stand-in for the staging host's forced command `deploy-staging <app> <sha>`: keeps the archive it is sent on stdin and, unless
// STAGING_STALE is set (a host that never serves the new build), marks <sha> as the commit the staging server answers
// with.
const fakeDeployStaging = `#!/bin/bash
echo "deploy-staging $*" >> "$CALLS"
cat > "$CALLS.tar"
[ -n "$STAGING_STALE" ] || printf '%s' "$2" > "$SERVED_COMMIT"
`

beforeAll(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ctl-test-'))
  bin = path.join(tmp, 'bin')
  write(path.join(bin, 'npm'), fakeNpm, 0o755)
  write(path.join(bin, 'docker'), fakeDocker, 0o755)
  write(path.join(bin, 'ssh'), fakeSsh, 0o755)
  write(path.join(bin, 'deploy-staging'), fakeDeployStaging, 0o755)
  write(path.join(bin, 'fake-receiver'), fakeReceiver, 0o755)
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let file = path.join(site, 'html', rel)
    if (rel.endsWith('/')) file = path.join(file, 'index.html')
    if (!file.startsWith(path.join(site, 'html')) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200).end(fs.readFileSync(file))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  url = `http://127.0.0.1:${server.address().port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  fs.rmSync(tmp, { recursive: true, force: true })
})

// A served site at 1.0.0, the one the live checks read until the stand-in deploy receiver moves it.
beforeEach(() => {
  site = fs.mkdtempSync(path.join(tmp, 'srv-'))
  write(path.join(site, 'html/index.html'), 'site 1.0.0\n')
  write(path.join(site, 'html/components/index.html'), 'components 1.0.0\n')
  write(path.join(site, 'html/components/index.json'), '{"version": "1.0.0"}\n')
  write(path.join(site, 'html/catalogue/index.html'), 'catalog 1.0.0\n')
  calls = `${site}.calls.log` // beside the stand-in site folder
  write(calls, '')
})
afterEach(() => {
  fs.rmSync(site, { recursive: true, force: true })
  for (const f of ['', '.argv', '.docker', '.env', '.pwd', '.key', '.keymode', '.tar', '.stdin', '.release']) fs.rmSync(`${calls}${f}`, { force: true })
})

// An env value that is undefined is left out, so a test can run with the default the script would otherwise be
// given. input, when given, is written to the script's stdin and closed, so a command that forwards its stdin shows it.
const spawnCtl = (script, args, env, cwd, input) =>
  new Promise((resolve) => {
    // A release runs this file with its own choice of tests in the environment, which ctl.sh reads too.
    const own = Object.fromEntries(['TEST_DEPTH', 'TEST_LIST', 'TEST_SINCE', 'TEST_FILES', 'FORGE_TOKEN', 'FORGEJO_TOKEN', 'GITHUB_TOKEN'].map((k) => [k, undefined]))
    const all = { ...process.env, ...own, PATH: `${bin}:${process.env.PATH}`, CALLS: calls, ...env }
    for (const k of Object.keys(all)) if (all[k] === undefined) delete all[k]
    const p = spawn('bash', [script, ...args], { cwd, env: all })
    if (input !== undefined) p.stdin.end(input)
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (status) => resolve({ status, out }))
  })
describe('./ctl.sh help', () => {
  it('lists both deploy targets, the live one only by --tag, and refuses an unknown command or target with exit 2', async () => {
    const h = await spawnCtl(ctl, ['help'], {})
    expect(h.status, h.out).toBe(0)
    expect(h.out).not.toMatch(/deploy --target live <version>/)
    expect(h.out).toMatch(/deploy --target staging --ref <sha> \[--dry-run\]/)
    expect(h.out).toMatch(/deploy --target live --tag vX\.Y\.Z \[--dry-run\]/)
    expect(h.out).toMatch(/publish --tag vX\.Y\.Z \[--dry-run\]/)
    expect(h.out).toMatch(/release --tag vX\.Y\.Z /)
    for (const command of ['test:unit', 'test:checks']) expect(h.out).toMatch(new RegExp(`^ *\\./ctl\\.sh ${command} `, 'm'))
    expect(h.out).toMatch(/A rollback is a deploy-live-dispatch\.yml run with an earlier release's tag/)
    const cmd = await spawnCtl(ctl, ['frobnicate'], {})
    expect(cmd.status, cmd.out).toBe(2)
    const target = await spawnCtl(ctl, ['deploy', '--target', 'prod', '1.2.3'], {})
    expect(target.status, target.out).toBe(2)
    expect(target.out).toMatch(/--target live\|staging/)
    expect(read(calls)).toBe('')
  })

  it('refuses a positional live version as a usage error, with or without --dry-run, before git, npm or ssh', async () => {
    for (const args of [['1.2.3'], ['0.10.1', '--dry-run'], ['--dry-run', '1.2.3']]) {
      const r = await spawnCtl(ctl, ['deploy', '--target', 'live', ...args], {})
      expect(r.status, `${args}: ${r.out}`).toBe(1)
      expect(r.out).toMatch(/^usage: \.\/ctl\.sh deploy --target live --tag vX\.Y\.Z \[--dry-run\] \(refusing '[0-9.]+': a release is named only by --tag vX\.Y\.Z\)$/m)
    }
    expect(read(calls)).toBe('')
  })
})

// The release-tag commands, against a checkout holding this repo's ctl.sh, the script it sources and a stand-in
// release.mjs. Its origin's main has two commits: the first tagged v1.2.3 (annotated), v1.2.4 (lightweight) and
// v1.2.3-rc.1 (annotated, a pre-release). v1.2.6 is annotated on a branch off main; v1.2.8 exists only in the checkout;
// v1.2.9 is annotated on origin at a commit the checkout never fetched, so whether it is on main cannot be told. The
// live checks read the outer stand-in site, whose served version the deploy receiver moves.
describe('./ctl.sh release-tag commands (deploy --target live --tag, publish --tag, release --tag, test:unit, test:checks)', () => {
  let checkout, keyTmp, tagSha, headSha, record

  beforeAll(() => {
    const dir = fs.mkdtempSync(path.join(tmp, 'tags-'))
    const bare = path.join(dir, 'origin.git')
    sh(`git init -q --bare -b main ${bare}`)
    checkout = path.join(dir, 'checkout')
    fs.mkdirSync(checkout)
    sh('git init -q -b main && git config user.email t@example.invalid && git config user.name test', checkout)
    for (const f of ['ctl.sh', 'scripts/remote-work.sh']) {
      fs.mkdirSync(path.dirname(path.join(checkout, f)), { recursive: true })
      fs.copyFileSync(path.join(root, f), path.join(checkout, f))
    }
    write(path.join(checkout, 'scripts/release.mjs'), fakeReleaseMjs)
    write(path.join(checkout, 'package.json'), JSON.stringify({ name: 'x', version: '1.2.3' }))
    sh('git add -A && git commit -q -m one && git tag -a -m release v1.2.3 && git tag v1.2.4 && git tag -a -m rc v1.2.3-rc.1', checkout)
    tagSha = sh('git rev-parse HEAD', checkout).trim()
    sh('echo two > two.txt && git add two.txt && git commit -q -m two', checkout)
    headSha = sh('git rev-parse HEAD', checkout).trim()
    sh(`git remote add origin ${bare} && git push -q origin main v1.2.3 v1.2.4 v1.2.3-rc.1`, checkout)
    sh('git switch -q -c side && echo side > side.txt && git add side.txt && git commit -q -m side', checkout)
    sh('git tag -a -m off v1.2.6 && git push -q origin v1.2.6 && git switch -q main && git tag -a -m local v1.2.8', checkout)
    sh('git fetch -q origin', checkout)
    // Another clone pushes a commit and its tag the checkout never fetches.
    const other = path.join(dir, 'other')
    sh(`git clone -q ${bare} ${other}`)
    sh('git config user.email t@example.invalid && git config user.name test && echo x > x.txt && git add x.txt && git commit -q -m unseen', other)
    sh('git tag -a -m unseen v1.2.9 && git push -q origin HEAD:refs/heads/unseen v1.2.9', other)
    record = path.join(checkout, '.publish-record')
    // About 40 git processes: on the CI runner beside another project's job they took more than the default 15 s (29/12/26).
  }, 60_000)

  beforeEach(() => {
    keyTmp = fs.mkdtempSync(path.join(tmp, 'keys-'))
  })
  afterEach(() => {
    fs.rmSync(record, { force: true })
    fs.rmSync(keyTmp, { recursive: true, force: true })
  })

  const env = (extra) => ({
    LIVE_HOST: 'apps.test',
    LIVE_URL: url,
    LIVE_PUBLISH_SSH_KEY: 'publish-key-material',
    LIVE_DEPLOY_SSH_KEY: 'deploy-key-material',
    LIVE_KNOWN_HOSTS: 'apps.test ssh-ed25519 AAAAtest',
    LIVE_CHECK_TRIES: '1',
    GITHUB_REF: '',
    GITHUB_SHA: '',
    TMPDIR: keyTmp,
    ...extra,
  })
  // Every call sends something on stdin, so a command that forwarded it to the receiver would show it there.
  const run = (args, extra = {}) => spawnCtl(path.join(checkout, 'ctl.sh'), args, env(extra), checkout, 'stdin-must-not-reach-apps\n')
  const deployTag = (tag, more = [], extra = {}) =>
    run(['deploy', '--target', 'live', '--tag', tag, ...more], { RECEIVER_SERVE: path.join(site, 'html/components/index.json'), ...extra })
  const publishTag = (tag, more = [], extra = {}) => run(['publish', '--tag', tag, ...more], extra)
  const servedNow = () => read(path.join(site, 'html/components/index.json'))
  // Nothing reached apps: no ssh at all, no key left behind, no record written.
  const nothingSent = () => {
    expect(read(calls)).toBe('')
    expect(fs.readdirSync(keyTmp)).toEqual([])
    expect(fs.existsSync(record)).toBe(false)
  }

  describe.each([
    ['deploy --target live --tag', deployTag, 'LIVE_DEPLOY_SSH_KEY'],
    ['publish --tag', publishTag, 'LIVE_PUBLISH_SSH_KEY'],
  ])('%s refuses before any ssh', (_name, cmd, keyName) => {
    it.each([
      ['a tag with no v', '1.2.3', {}, /refusing TAG='1\.2\.3'.*vX\.Y\.Z/],
      ['a short tag', 'v1.2', {}, /refusing TAG='v1\.2'/],
      ['a pre-release tag', 'v1.2.3-rc.1', {}, /refusing TAG='v1\.2\.3-rc\.1'.*no pre-release/],
      ['a tag carrying a command', 'v1.2.3;id', {}, /refusing TAG='v1\.2\.3;id'/],
      ['a tag origin does not hold', 'v7.7.7', {}, /origin holds no tag v7\.7\.7/],
      ['a tag only the checkout holds', 'v1.2.8', {}, /origin holds no tag v1\.2\.8/],
      ['a lightweight tag', 'v1.2.4', {}, /v1\.2\.4 on origin is a lightweight tag/],
      ['a tag off main', 'v1.2.6', {}, /v1\.2\.6 \([0-9a-f]{40}\) is not on main \(origin\/main\)/],
      ['a tag whose commit cannot be placed', 'v1.2.9', {}, /could not tell whether v1\.2\.9 \([0-9a-f]{40}\) is on main/],
      ['an unsafe host', 'v1.2.3', { LIVE_HOST: 'apps;id' }, /refusing LIVE_HOST='apps;id'/],
      ['an unsafe URL', 'v1.2.3', { LIVE_URL: 'http://x/$(id)' }, /refusing LIVE_URL/],
      ['a missing key', 'v1.2.3', { [keyName]: '' }, new RegExp(`${keyName} is not set`)],
      ['a missing known_hosts line', 'v1.2.3', { LIVE_KNOWN_HOSTS: '' }, /LIVE_KNOWN_HOSTS is not set/],
    ])('%s', async (_case, tag, extra, msg) => {
      const was = servedNow()
      const r = await cmd(tag, [], extra)
      expect(r.status, r.out).toBe(1)
      expect(r.out).toMatch(msg)
      nothingSent()
      expect(servedNow()).toBe(was)
    })

    it("a tag moved during its own run (GITHUB_REF is the tag, GITHUB_SHA another commit), but not another ref's run", async () => {
      const r = await cmd('v1.2.3', [], { GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_SHA: headSha })
      expect(r.status, r.out).toBe(1)
      expect(r.out).toMatch(new RegExp(`v1\\.2\\.3 names ${tagSha}, but this run tested ${headSha}`))
      nothingSent()
      // A dispatch (the rollback) runs on main: its GITHUB_SHA is main's, and the tag is sent as origin names it.
      const d = await cmd('v1.2.3', ['--dry-run'], { GITHUB_REF: 'refs/heads/main', GITHUB_SHA: headSha })
      expect(d.status, d.out).toBe(0)
    })

    it('a missing --tag value and an unknown option', async () => {
      for (const more of [['--force'], ['--tag']]) {
        const r = await cmd('v1.2.3', more)
        expect(r.status, `${more}: ${r.out}`).toBe(1)
        expect(r.out).toMatch(/unknown option '--force'|usage: /)
        nothingSent()
      }
    })
  })

  it('deploy --target live --tag sends deploy@LIVE_HOST exactly vX.Y.Z@<sha> with empty stdin, then checks the served version', async () => {
    // In the tag's own run, with GITHUB_SHA the commit the tag names.
    const r = await deployTag('v1.2.3', [], { GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_SHA: tagSha, RECEIVER_OUT: `served v1.2.3 ${tagSha} (previous v1.0.0)` })
    expect(r.status, r.out).toBe(0)
    expect(read(calls)).toBe(`ssh deploy@apps.test v1.2.3@${tagSha}\nreceiver deploy@apps.test v1.2.3@${tagSha}\n`)
    const argv = read(`${calls}.argv`).trim()
    expect(argv.endsWith(` deploy@apps.test v1.2.3@${tagSha}`), argv).toBe(true)
    for (const opt of ['IdentitiesOnly=yes', 'BatchMode=yes', 'StrictHostKeyChecking=yes', 'UserKnownHostsFile=']) expect(argv).toContain(opt)
    expect(read(`${calls}.key`).trim()).toBe('deploy-key-material')
    expect(read(`${calls}.keymode`).trim()).toBe('600')
    expect(read(`${calls}.stdin`)).toBe('')
    expect(fs.readdirSync(keyTmp)).toEqual([])
    expect(r.out).not.toContain('key-material')
    expect(r.out).toContain(`served v1.2.3 ${tagSha} (previous v1.0.0)`)
    expect(r.out).toMatch(/live: .*\/components\/ 200/)
    expect(r.out).toMatch(/live: .*components\/index\.json version 1\.2\.3/)
    expect(fs.existsSync(record)).toBe(false)
  })

  it('deploy --target live --tag fails naming the check when the site does not serve X.Y.Z after the receiver answered 0', async () => {
    const r = await deployTag('v1.2.3', [], { RECEIVER_SERVE: '' })
    expect(r.status, r.out).toBe(1)
    expect(r.out).toMatch(/live check failed: components\/index\.json version is 1\.0\.0, not 1\.2\.3/)
    expect(fs.readdirSync(keyTmp)).toEqual([])
  })

  it('deploy --target live --tag fails naming /catalogue/ when the site does not serve the catalogue', async () => {
    fs.rmSync(path.join(site, 'html/catalogue'), { recursive: true })
    const r = await deployTag('v1.2.3')
    expect(r.status, r.out).toBe(1)
    expect(r.out).toMatch(/live check failed: http:\/\/127\.0\.0\.1:\d+\/catalogue\/ answered 404/)
    expect(fs.readdirSync(keyTmp)).toEqual([])
  })

  it.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [255, 1],
  ])('deploy --target live --tag: a receiver exit %i comes back as %i, with no live check', async (code, want) => {
    const r = await deployTag('v1.2.3', [], { RECEIVER_EXIT: String(code), RECEIVER_SERVE: '' })
    expect(r.status, r.out).toBe(want)
    expect(r.out).not.toMatch(/^live: /m)
    if (code === 3) expect(r.out).toMatch(/look at the site now/)
    if (code === 255) expect(r.out).toMatch(/ssh to deploy@apps\.test failed/)
    expect(fs.readdirSync(keyTmp)).toEqual([])
  })

  it('publish --tag sends brickyard-publish@LIVE_HOST exactly vX.Y.Z@<sha> with empty stdin and writes its stdout to .publish-record', async () => {
    const out = ['status: published', 'package: @munero/brickyard@1.2.3', `commit: ${tagSha}`, 'shasum: 0123abcd', 'dist-tag: latest'].join('\n')
    const r = await publishTag('v1.2.3', [], { RECEIVER_OUT: out })
    expect(r.status, r.out).toBe(0)
    expect(read(calls)).toBe(`ssh brickyard-publish@apps.test v1.2.3@${tagSha}\nreceiver brickyard-publish@apps.test v1.2.3@${tagSha}\n`)
    const argv = read(`${calls}.argv`).trim()
    expect(argv.endsWith(` brickyard-publish@apps.test v1.2.3@${tagSha}`), argv).toBe(true)
    for (const opt of ['IdentitiesOnly=yes', 'BatchMode=yes', 'StrictHostKeyChecking=yes', 'UserKnownHostsFile=']) expect(argv).toContain(opt)
    expect(read(`${calls}.key`).trim()).toBe('publish-key-material')
    expect(read(`${calls}.keymode`).trim()).toBe('600')
    expect(read(`${calls}.stdin`)).toBe('')
    expect(read(record)).toBe(`${out}\n`)
    expect(r.out).toContain(out)
    expect(r.out).not.toContain('key-material')
    expect(fs.readdirSync(keyTmp)).toEqual([])
  })

  it('publish --tag refuses when .publish-record already exists, before any ssh, and leaves it as it was', async () => {
    write(record, 'status: published\nfrom an earlier run\n')
    const r = await publishTag('v1.2.3', [], { RECEIVER_OUT: 'status: published' })
    expect(r.status, r.out).toBe(1)
    expect(r.out).toMatch(/\.publish-record already exists/)
    expect(read(calls)).toBe('')
    expect(read(record)).toBe('status: published\nfrom an earlier run\n')
  })

  it.each([
    [1, 1],
    [2, 2],
    [255, 1],
  ])('publish --tag: a receiver exit %i comes back as %i, and no record is written', async (code, want) => {
    const r = await publishTag('v1.2.3', [], { RECEIVER_EXIT: String(code), RECEIVER_OUT: 'refused: a guard' })
    expect(r.status, r.out).toBe(want)
    expect(r.out).toContain('refused: a guard')
    expect(fs.existsSync(record)).toBe(false)
    expect(fs.readdirSync(keyTmp)).toEqual([])
  })

  it('publish --tag refuses a receiver that answered 0 without a status line, and writes no record', async () => {
    const r = await publishTag('v1.2.3', [], { RECEIVER_OUT: 'something else' })
    expect(r.status, r.out).toBe(1)
    expect(r.out).toMatch(/no status: published or status: already-published line/)
    expect(fs.existsSync(record)).toBe(false)
  })

  it('--dry-run checks the tag and prints the word and the host, with no key and no ssh', async () => {
    const noKeys = { LIVE_PUBLISH_SSH_KEY: '', LIVE_DEPLOY_SSH_KEY: '', LIVE_KNOWN_HOSTS: '', LIVE_URL: undefined }
    const d = await deployTag('v1.2.3', ['--dry-run'], noKeys)
    expect(d.status, d.out).toBe(0)
    expect(d.out).toContain(`dry run: would send v1.2.3@${tagSha} to deploy@apps.test, then check that https://brickyard.munero.co.uk serves 1.2.3`)
    const p = await publishTag('v1.2.3', ['--dry-run'], noKeys)
    expect(p.status, p.out).toBe(0)
    expect(p.out).toContain(`dry run: would send v1.2.3@${tagSha} to brickyard-publish@apps.test and write its record to .publish-record`)
    nothingSent()
    // A dry run still refuses what the real run would.
    const bad = await deployTag('v1.2.4', ['--dry-run'], noKeys)
    expect(bad.status, bad.out).toBe(1)
    nothingSent()
  })

  it('release --tag runs release.mjs forgejo-release X.Y.Z --record-file .publish-record in the checkout, its exit passed through', async () => {
    write(record, 'status: published\n')
    const r = await run(['release', '--tag', 'v1.2.3'])
    expect(r.status, r.out).toBe(0)
    const got = JSON.parse(read(`${calls}.release`))
    expect(got).toEqual({ argv: ['forgejo-release', '1.2.3', '--record-file', '.publish-record'], cwd: fs.realpathSync(checkout), record: 'status: published\n' })
    const failed = await run(['release', '--tag', 'v1.2.3'], { RELEASE_EXIT: '1' })
    expect(failed.status, failed.out).toBe(1)
  })

  it('release --tag refuses a malformed or pre-release tag and a missing record before running release.mjs', async () => {
    for (const [args, msg] of [
      [['release', '--tag', 'v1.2.3-rc.1'], /no pre-release/],
      [['release', '--tag', '1.2.3'], /refusing TAG='1\.2\.3'/],
      [['release'], /usage: \.\/ctl\.sh release --tag vX\.Y\.Z/],
      [['release', '--tag', 'v1.2.3'], /no \.publish-record/],
    ]) {
      const r = await run(args)
      expect(r.status, `${args}: ${r.out}`).toBe(1)
      expect(r.out).toMatch(msg)
      expect(fs.existsSync(`${calls}.release`)).toBe(false)
    }
  })

  const parts = { 'test:unit': 'npm run test:changed\n', 'test:checks': 'npm run check:rest\n' }

  it('test:unit and test:checks each run their own part, in the checkout, and pass its exit on', async () => {
    for (const [command, script] of Object.entries(parts)) {
      fs.rmSync(calls, { force: true })
      const r = await run([command])
      expect(r.status, r.out).toBe(0)
      expect(read(calls)).toBe(script)
      const f = await run([command], { NPM_FAIL: script.trim().slice('npm '.length) })
      expect(f.status, f.out).toBe(7)
    }
  })

  it('test:unit hands on the commit and the files a pull request names, and no login', async () => {
    const r = await run(['test:unit'], { TEST_SINCE: 'abc123', TEST_FILES: 'a.test.ts', GITHUB_TOKEN: 'another' })
    expect(r.status, r.out).toBe(0)
    expect(read(`${calls}.env`)).toBe('abc123|a.test.ts|\n')
  })

  it('refuses an argument, and test without the name of a part', async () => {
    fs.rmSync(calls, { force: true })
    for (const [args, status] of [[['test:unit', 'a.test.ts'], 1], [['test:checks', 'lint'], 1], [['test'], 2], [['test:other'], 2]]) {
      const r = await run(args)
      expect(r.status, `${args}: ${r.out}`).toBe(status)
      expect(r.out).toMatch(/usage: |\.\/ctl\.sh test:unit/)
    }
    expect(fs.existsSync(calls) ? read(calls) : '').toBe('')
  })

  describe('test:unit and test:checks on a release', () => {
    const release = { TEST_DEPTH: 'release', FORGE_TOKEN: 'a-login', GITHUB_TOKEN: 'another', FORGEJO_TOKEN: 'a third' }
    // The stand-in ci/test-scope.py answers only when it is asked about a release and can read the forge.
    const scope = (answer) =>
      write(path.join(checkout, 'ci/test-scope.py'), `import os, sys\nif sys.argv[1:] != ['release'] or os.environ.get('FORGE_TOKEN') != 'a-login': sys.exit(2)\n${answer}\n`)
    afterEach(() => {
      for (const file of ['ci/test-scope.py', 'scripts/test-changed.mjs']) fs.rmSync(path.join(checkout, file), { force: true })
    })

    it('runs the install and the checks in a container, on a clone, with the commit and the tests ci/test-scope.py names and no login', async () => {
      scope("print('run=none\\nsince=abc123\\ntests=a.test.ts b.test.ts')")
      const r = await run(['test:unit'], release)
      expect(r.status, r.out).toBe(0)
      expect(read(calls)).toBe('npm ci --ignore-scripts\nnpm run test:changed\n')
      expect(read(`${calls}.env`)).toBe('abc123|a.test.ts b.test.ts|\n')
      inContainer()
    })

    it('runs the other checks in the same container, and asks nothing with the login it is given', async () => {
      const r = await run(['test:checks'], release)
      expect(r.status, r.out).toBe(0)
      expect(read(calls)).toBe('npm ci --ignore-scripts\nnpm run check:rest\n')
      inContainer()
    })

    // What both commands have to hold: one container, no login in it, and a clone that is gone afterwards.
    const inContainer = () => {
      const docker = read(`${calls}.docker`)
      expect(docker).toMatch(/^run --rm --init --user \d+:\d+ --cap-drop ALL --security-opt no-new-privileges /)
      expect(docker).toMatch(/ node:[\d.]+-bookworm@sha256:[0-9a-f]{64} bash -c /)
      expect(docker.match(/ -e \S+/g)).toEqual([' -e HOME=/tmp', ' -e CI', ' -e TEST_SINCE', ' -e TEST_FILES'])
      expect(docker.match(/ -v \S+/g)).toHaveLength(1)
      expect(docker).not.toMatch(/a-login|another|a third|docker\.sock|--env-file|--privileged|host/)
      // The clone, not the checkout, and gone afterwards.
      const folder = read(`${calls}.pwd`).trim()
      expect(docker).toContain(` -v ${folder}:/work `)
      expect(folder).not.toBe(checkout)
      expect(fs.existsSync(folder)).toBe(false)
    }

    it('fails when the install or the checks fail in the container', async () => {
      scope("print('run=none\\nsince=abc123\\ntests=')")
      for (const [command, script] of Object.entries(parts)) {
        for (const fail of ['ci --ignore-scripts', script.trim().slice('npm '.length)]) {
          const r = await run([command], { ...release, NPM_FAIL: fail })
          expect(r.status, `${command}, ${fail}: ${r.out}`).toBe(7)
        }
      }
    })

    it('starts nothing when the script stops or names no commit', async () => {
      for (const answer of ['sys.exit(2)', "print('run=all\\nsince=\\ntests=')"]) {
        scope(answer)
        const r = await run(['test:unit'], release)
        expect(r.status, r.out).toBe(1)
        expect(fs.existsSync(calls) ? read(calls) : '').toBe('')
      }
    })

    it('with no commit named, says to release the next version: a pushed tag is never moved', async () => {
      scope("print('run=all\\nsince=\\ntests=')")
      const r = await run(['test:unit'], release)
      expect(r.out).toContain('release the next version')
      expect(r.out).not.toContain('take the line out')
    })

    it('with TEST_LIST=1 lists the tests and starts nothing', async () => {
      scope("print('run=none\\nsince=abc123\\ntests=a.test.ts')")
      write(path.join(checkout, 'scripts/test-changed.mjs'), "console.log('test:unit: would run', process.argv.slice(2).join(), process.env.TEST_SINCE, process.env.TEST_FILES, process.env.FORGE_TOKEN ?? 'no login')\n")
      const r = await run(['test:unit'], { ...release, TEST_LIST: '1' })
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain('test:unit: would run --list abc123 a.test.ts no login')
      const rest = await run(['test:checks'], { ...release, TEST_LIST: '1' })
      expect(rest.status, rest.out).toBe(0)
      expect(rest.out).toMatch(/^test:checks: would run npm run check:rest, /m)
      expect(fs.existsSync(calls) ? read(calls) : '').toBe('')
    })
  })
})

// shellcheck is not a package dependency, and whether the CI runner image carries it is not established here, so the
// case runs wherever shellcheck is installed and is reported as skipped, by name, where it is not.
const shellcheck = spawnSync('shellcheck', ['--version'], { encoding: 'utf8' })
describe('ctl.sh', () => {
  it.skipIf(shellcheck.error)('is shellcheck-clean, following the scripts it sources (skipped where shellcheck is not installed)', () => {
    const r = spawnSync('shellcheck', ['-x', 'ctl.sh'], { cwd: root, encoding: 'utf8' })
    expect(r.status, r.stdout + r.stderr).toBe(0)
  })
})

// Staging: a checkout holding this repo's ctl.sh and the script it sources, with an origin whose main has two commits
// and a branch commit off main. The staging server answers with what the staging host sends: X-Staging-Commit (the commit
// the forced command last served), X-Robots-Tag, and the catalogue's index.json.
describe('./ctl.sh deploy --target staging', () => {
  let checkout, served, stagingServer, stagingUrl, state, keyTmp, mainSha, offMainSha

  beforeAll(async () => {
    stagingServer = http.createServer((req, res) => {
      const rel = new URL(req.url, 'http://x').pathname
      const headers = { 'X-Staging-Commit': fs.existsSync(served) ? read(served) : 'none' }
      if (state.robots) headers['X-Robots-Tag'] = state.robots
      if (rel === '/components/index.json') {
        if (state.index === null) res.writeHead(404, headers).end()
        else res.writeHead(200, headers).end(state.index)
        return
      }
      res.writeHead(rel === '/' || rel === '/components/' || rel === '/catalogue/' ? 200 : 404, headers).end('page')
    })
    await new Promise((resolve) => stagingServer.listen(0, '127.0.0.1', resolve))
    stagingUrl = `http://127.0.0.1:${stagingServer.address().port}`
  })
  afterAll(async () => {
    await new Promise((resolve) => stagingServer.close(resolve))
  })

  beforeEach(() => {
    const dir = fs.mkdtempSync(path.join(tmp, 'staging-'))
    served = path.join(dir, 'served-commit')
    write(served, 'oldsha')
    keyTmp = path.join(dir, 'tmp')
    fs.mkdirSync(keyTmp)
    state = { robots: 'noindex, nofollow', index: '{"version": "1.2.3"}' }
    const bare = path.join(dir, 'origin.git')
    sh(`git init -q --bare -b main ${bare}`)
    checkout = path.join(dir, 'checkout')
    fs.mkdirSync(checkout)
    sh('git init -q -b main && git config user.email t@example.invalid && git config user.name test', checkout)
    for (const f of ['ctl.sh', 'scripts/remote-work.sh']) {
      fs.mkdirSync(path.dirname(path.join(checkout, f)), { recursive: true })
      fs.copyFileSync(path.join(root, f), path.join(checkout, f))
    }
    write(path.join(checkout, 'package.json'), JSON.stringify({ name: 'x', version: '1.2.3' }))
    sh(`git add -A && git commit -q -m one && echo two > two.txt && git add two.txt && git commit -q -m two`, checkout)
    sh(`git remote add origin ${bare} && git push -q origin main && git fetch -q origin`, checkout)
    mainSha = sh('git rev-parse HEAD', checkout).trim()
    sh('git switch -q -c side && echo side > side.txt && git add side.txt && git commit -q -m side && git switch -q main', checkout)
    offMainSha = sh('git rev-parse side', checkout).trim()
  })

  const staging = (args, env = {}) =>
    spawnCtl(path.join(checkout, 'ctl.sh'), ['deploy', '--target', 'staging', ...args], {
      STAGING_HOST: 'staging.test',
      STAGING_URL: stagingUrl,
      STAGING_DEPLOY_SSH_KEY: 'test-key-material',
      STAGING_KNOWN_HOSTS: 'staging.test ssh-ed25519 AAAAtest',
      STAGING_CHECK_TRIES: '1',
      SERVED_COMMIT: served,
      TMPDIR: keyTmp,
      ...env,
    })

  it("sends the commit's git archive to the staging host's forced command and waits until staging serves it", async () => {
    const r = await staging(['--ref', mainSha])
    expect(r.status, r.out).toBe(0)
    expect(read(calls)).toContain(`deploy-staging brickyard ${mainSha}`)
    // The forced command got exactly that commit's tree as a tar (the archive's own commit id says which).
    expect(sh(`git get-tar-commit-id < ${calls}.tar`).trim()).toBe(mainSha)
    // ssh with only the given key and host key, never an agent's identity or a host key learnt on the fly.
    const argv = read(`${calls}.argv`)
    for (const opt of ['IdentitiesOnly=yes', 'BatchMode=yes', 'StrictHostKeyChecking=yes', 'UserKnownHostsFile=']) expect(argv).toContain(opt)
    expect(argv).toContain('deploy@staging.test deploy-staging brickyard')
    expect(read(`${calls}.key`).trim()).toBe('test-key-material')
    expect(read(`${calls}.keymode`).trim()).toBe('600')
    // The key's folder is gone after the run.
    expect(fs.readdirSync(keyTmp)).toEqual([])
    expect(r.out).not.toContain('test-key-material')
    expect(r.out).toMatch(new RegExp(`staging: .*X-Staging-Commit ${mainSha}`))
  })

  it('refuses a missing ref, a ref that is not a commit, a commit off main and a checkout that is not the ref, before any ssh', async () => {
    for (const [args, msg] of [
      [[], /needs --ref <sha>/],
      [['--ref', 'nosuchref'], /nosuchref is not a commit here/],
      [['--ref', offMainSha], /is not on main/],
      [['--ref', 'HEAD~1'], /the checkout is not HEAD~1/],
      [['--ref', mainSha, '--force'], /unknown option '--force'/],
    ]) {
      const r = await staging(args)
      expect(r.status, `${args}: ${r.out}`).toBe(1)
      expect(r.out).toMatch(msg)
      expect(read(calls)).toBe('')
    }
  })

  it('refuses a missing key or known_hosts line before any ssh', async () => {
    for (const name of ['STAGING_DEPLOY_SSH_KEY', 'STAGING_KNOWN_HOSTS']) {
      const r = await staging(['--ref', mainSha], { [name]: '' })
      expect(r.status, r.out).toBe(1)
      expect(r.out).toContain(`${name} is not set`)
      expect(read(calls)).toBe('')
    }
  })

  it('--dry-run checks the ref and names what it would send, with no key and no ssh', async () => {
    const r = await staging(['--ref', mainSha, '--dry-run'], { STAGING_DEPLOY_SSH_KEY: '', STAGING_KNOWN_HOSTS: '' })
    expect(r.status, r.out).toBe(0)
    expect(r.out).toMatch(new RegExp(`dry run: would send deploy-staging brickyard ${mainSha} \\(\\d+ bytes\\) to deploy@staging\\.test`))
    expect(read(calls)).toBe('')
    expect(fs.readdirSync(keyTmp)).toEqual([])
  })

  it('fails naming the check when X-Staging-Commit stays at another commit past the wait', async () => {
    const r = await staging(['--ref', mainSha], { STAGING_STALE: '1' })
    expect(r.status, r.out).toBe(1)
    expect(r.out).toMatch(new RegExp(`staging check failed: X-Staging-Commit is 'oldsha', not ${mainSha}`))
    expect(fs.readdirSync(keyTmp)).toEqual([])
  })

  it('fails naming the check when components/index.json is missing', async () => {
    state.index = null
    const r = await staging(['--ref', mainSha])
    expect(r.status, r.out).toBe(1)
    expect(r.out).toMatch(/staging check failed: .*\/components\/index\.json answered 404/)
  })

  it('fails naming the check when components/index.json does not parse', async () => {
    state.index = '<html>not json'
    const r = await staging(['--ref', mainSha])
    expect(r.status, r.out).toBe(1)
    expect(r.out).toMatch(/staging check failed: components\/index\.json does not parse/)
  })

  it('fails naming the check when X-Robots-Tag lacks noindex', async () => {
    for (const robots of [undefined, 'nofollow']) {
      state.robots = robots
      const r = await staging(['--ref', mainSha])
      expect(r.status, `${robots}: ${r.out}`).toBe(1)
      expect(r.out).toMatch(/staging check failed: X-Robots-Tag is '[^']*', not noindex/)
    }
  })
})

// The workflows that run ./ctl.sh, read as text (no YAML parser is a dependency). deploy-staging.yml deploys each push to main and nothing else, and the staging
// credentials are read in one place only: the env of the step that runs the deploy. ci.yml reads no secret at all.
// deploy-live.yml runs on a pushed v* tag alone: the whole suite, then
// publish, release and deploy in that order, each live secret only in its own step's env; deploy-live-dispatch.yml
// redeploys a required tag input and nothing else; both share the group deploy-production.
describe('visual: what it refuses before anything starts, and what it would run', () => {
  const visual = (...args) => spawnSync('bash', [path.join(root, 'ctl.sh'), 'visual', ...args], { cwd: root, encoding: 'utf8' })
  const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim()
  const good = ['--commit', head, '--engine', 'chromium', '--shard', '1/4', '--dry-run']

  it('names the spec files asked for, and leaves out those skipped', () => {
    const some = visual(...good, '--specs', 'button slider', '--skip', 'slider')
    expect(some.status, some.stderr).toBe(0)
    expect(some.stdout.trim().split('\n').slice(1)).toEqual(['/tests/visual/button.spec.ts'])
    const all = visual(...good, '--skip', 'button').stdout.trim().split('\n').slice(1)
    const files = fs.readdirSync(path.join(root, 'tests', 'visual')).filter((f) => f.endsWith('.spec.ts') && f !== 'button.spec.ts')
    expect(all.sort()).toEqual(files.map((f) => `/tests/visual/${f}`).sort())
  })

  it.each([
    ['a commit that is not a sha', ['--commit', 'main; id', '--engine', 'chromium', '--shard', '1/4'], "takes a commit's sha"],
    ['a browser it does not know', ['--commit', head, '--engine', 'opera', '--shard', '1/4'], 'chromium, firefox or webkit'],
    ['a shard past the last', ['--commit', head, '--engine', 'webkit', '--shard', '5/4'], '--shard is <i>/<n>'],
    ['a spec file that is not there', [...good, '--specs', 'no-such-spec'], 'has no tests/visual/no-such-spec.spec.ts'],
    ['nothing left to run', [...good, '--specs', 'button', '--skip', 'button'], 'no spec file is left'],
  ])('refuses %s', (_, args, message) => {
    const r = visual(...args)
    expect(r.status).toBe(1)
    expect(r.stderr).toContain(message)
  })
})

describe('visual-build', () => {
  it.each([
    ['nothing named', [], 'takes --commit <sha>'],
    ['a commit that is not a sha', ['--commit', 'main; id'], "takes a commit's sha"],
    ['a commit that is not there', ['--commit', '0'.repeat(40)], 'no commit 0000000'],
  ])('refuses %s before anything starts', (_, args, message) => {
    const r = spawnSync('bash', [path.join(root, 'ctl.sh'), 'visual-build', ...args], { cwd: root, encoding: 'utf8' })
    expect(r.status).toBe(1)
    expect(r.stderr).toContain(message)
    expect(fs.existsSync(path.join(root, '.visual-run'))).toBe(false)
  })
})

describe('.forgejo/workflows', () => {
  const dir = path.join(root, '.forgejo', 'workflows')
  // A workflow's lines without comments: a commented-out key is not a key.
  const lines = (name) =>
    read(path.resolve(dir, name))
      .split('\n')
      .map((l) => l.replace(/(^|\s)#.*$/, '').replace(/\s+$/, ''))
  const indent = (l) => l.length - l.trimStart().length
  // The lines nested under the key line at index i (deeper indent, blank lines skipped), with their indexes.
  const under = (ls, i) => {
    const out = []
    for (let j = i + 1; j < ls.length; j++) {
      if (ls[j] === '') continue
      if (indent(ls[j]) <= indent(ls[i])) break
      out.push([j, ls[j].trim()])
    }
    return out
  }
  const keyAt = (ls, re) => {
    const found = ls.flatMap((l, i) => (re.test(l) ? [i] : []))
    expect(found, `${re}`).toHaveLength(1)
    return found[0]
  }
  const deployCommand = './ctl.sh deploy --target staging --ref "$GITHUB_SHA"'
  const credentials = ['STAGING_DEPLOY_SSH_KEY', 'STAGING_KNOWN_HOSTS']
  const liveCredentials = ['LIVE_PUBLISH_SSH_KEY', 'LIVE_DEPLOY_SSH_KEY', 'LIVE_KNOWN_HOSTS', 'RELEASE_API_TOKEN', 'FORGEJO_TOKEN']

  // The job named <job>: its key line's index and its nested lines.
  const job = (ls, name) => {
    const jobsAt = keyAt(ls, /^jobs:$/)
    const at = under(ls, jobsAt).find(([, l]) => l === `${name}:`)
    expect(at, `job ${name}`).toBeDefined()
    return [at[0], under(ls, at[0])]
  }
  const jobNames = (ls) => {
    const jobsAt = keyAt(ls, /^jobs:$/)
    const depth = indent(ls[jobsAt + 1])
    return under(ls, jobsAt)
      .filter(([i]) => indent(ls[i]) === depth)
      .map(([, l]) => l.replace(/:$/, ''))
  }
  // The steps of the job at index j: each step's lines (its "- " line, without the dash, then its nested lines).
  const steps = (ls, j) => {
    const stepsAt = under(ls, j).find(([, l]) => l === 'steps:')
    expect(stepsAt, 'the job has steps').toBeDefined()
    return under(ls, stepsAt[0])
      .filter(([i]) => ls[i].trimStart().startsWith('- '))
      .map(([i, l]) => [[i, l.slice(2)], ...under(ls, i)])
  }
  const stepRun = (step) => step.find(([, l]) => l.startsWith('run: '))?.[1].slice('run: '.length)
  const stepEnv = (ls, step) => {
    const at = step.find(([, l]) => l === 'env:')
    return at ? under(ls, at[0]) : []
  }
  // Every line of a file that reads a secret or a variable, or names a live credential.
  const credentialReads = (ls) =>
    ls.flatMap((l, i) => (/secrets|vars\.|LIVE_|RELEASE_API_TOKEN|FORGEJO_TOKEN/i.test(l) ? [i] : []))
  const checkoutWith = (ls, step) => {
    const at = step.find(([, l]) => l === 'with:')
    return at ? under(ls, at[0]).map(([, l]) => l) : []
  }

  it('finds the workflows it judges', () => {
    expect(fs.readdirSync(dir).sort()).toEqual(['ci.yml', 'deploy-live-dispatch.yml', 'deploy-live.yml', 'deploy-staging.yml', 'visual.yml'])
  })

  it('ci.yml reads no secret and no deploy credential, and publishes, releases and deploys nothing', () => {
    const text = lines('ci.yml').join('\n')
    expect(text).not.toMatch(/secrets/i)
    for (const name of [...credentials, ...liveCredentials]) expect(text).not.toContain(name)
    expect(text).not.toMatch(/ctl\.sh (deploy|publish|release)/)
  })

  it.each([path.join(dir, 'ci.yml'), path.join(root, '.github', 'workflows', 'pull-request.yml')])('%s takes a base, cases and test_all by hand, and hands the chosen tests to ./ctl.sh test:unit', (file) => {
    const ls = lines(file)
    const inputs = under(ls, under(ls, keyAt(ls, /^ {2}workflow_dispatch:$/)).find(([, l]) => l === 'inputs:')[0])
    expect(inputs.map(([, l]) => l.split(':')[0])).toEqual(['base', 'cases', 'test_all'])
    // Typed by a person, so they reach the shell through env alone.
    for (const l of ls.filter((line) => /\brun:/.test(line))) expect(l).not.toContain('${{')
    const [scope] = job(ls, 'scope')
    const decide = steps(ls, scope).find((step) => stepRun(step)?.includes('ci/test-scope.py'))
    expect(stepEnv(ls, decide).map(([, l]) => l)).toEqual([
      'EVENT: ${{ github.event_name }}',
      "BASE: ${{ inputs.base || format('origin/{0}', github.event.repository.default_branch) }}",
      'CASES: ${{ inputs.cases }}',
      'TEST_ALL: ${{ inputs.test_all }}',
    ])
    expect(stepRun(decide)).toBe('python3 ci/test-scope.py --event "$EVENT" --base "$BASE" --cases "$CASES" --test-all "$TEST_ALL" --format github >> "$GITHUB_OUTPUT"')
    expect(under(ls, scope).map(([, l]) => l)).toContain('tests: ${{ steps.s.outputs.tests }}')
    const [test, body] = job(ls, 'test')
    expect(body.map(([, l]) => l)).toEqual(expect.arrayContaining(['TEST_SINCE: ${{ needs.scope.outputs.since }}', 'TEST_FILES: ${{ needs.scope.outputs.tests }}']))
    expect(steps(ls, test).map(stepRun).filter(Boolean)).toEqual(['npm ci --ignore-scripts --no-audit --no-fund', './ctl.sh test:unit'])
  })

  it('deploy-live.yml runs on a pushed v* tag alone and queues in deploy-production, never cancelling', () => {
    const ls = lines('deploy-live.yml')
    expect(under(ls, keyAt(ls, /^on:$/)).map(([, l]) => l)).toEqual(['push:', "tags: ['v*']"])
    expect(under(ls, keyAt(ls, /^concurrency:$/)).map(([, l]) => l)).toEqual([
      'group: deploy-production',
      'cancel-in-progress: false',
    ])
    expect(jobNames(ls)).toEqual(['test', 'deploy-live'])
  })

  it('deploy-live.yml tests the tag on a checkout with the full history that keeps no token', () => {
    const ls = lines('deploy-live.yml')
    const [j, body] = job(ls, 'test')
    expect(body.map(([, l]) => l)).toContain('runs-on: lab-ubuntu-24.04')
    const s = steps(ls, j)
    expect(s.map((step) => step[0][1].split('@')[0])).toEqual(['uses: actions/checkout', 'run: ./ctl.sh test:unit', 'run: ./ctl.sh test:checks'])
    expect(checkoutWith(ls, s[0])).toEqual(['fetch-depth: 0', 'persist-credentials: false'])
    // One login, the run's own, on the two steps and never on the job. No other secret, variable or credential in the job.
    const login = 'FORGE_TOKEN: ${{ secrets.GITHUB_TOKEN }}'
    for (const step of s.slice(1)) expect(stepEnv(ls, step).map(([, l]) => l)).toEqual(['TEST_DEPTH: release', login])
    expect(body.filter(([i]) => credentialReads(ls).includes(i)).map(([, l]) => l)).toEqual([login, login])
  })

  it('deploy-live.yml publishes, releases and deploys the tag in that order, each secret only in its own step', () => {
    const ls = lines('deploy-live.yml')
    const [j, body] = job(ls, 'deploy-live')
    const keys = body.filter(([i]) => indent(ls[i]) === indent(ls[j]) + 2).map(([, l]) => l)
    expect(keys).toContain('needs: test')
    expect(keys.some((k) => k.startsWith('if:'))).toBe(false)
    const s = steps(ls, j)
    expect(s[0][0][1]).toMatch(/^uses: actions\/checkout@/)
    // The deploy job reads origin (ctl.sh's git ls-remote on a private repository), so its checkout keeps the job's
    // token; the full history places the tag on origin/main.
    expect(checkoutWith(ls, s[0])).toEqual(['fetch-depth: 0', 'persist-credentials: true'])
    expect(s.slice(1).map(stepRun)).toEqual([
      './ctl.sh publish --tag "$TAG"',
      './ctl.sh release --tag "$TAG"',
      './ctl.sh deploy --target live --tag "$TAG"',
    ])
    for (const step of s) expect(step.some(([, l]) => l.startsWith('if:'))).toBe(false)
    const envs = s.slice(1).map((step) => stepEnv(ls, step).map(([, l]) => l))
    expect(envs).toEqual([
      [
        'TAG: ${{ github.ref_name }}',
        'LIVE_PUBLISH_SSH_KEY: ${{ secrets.LIVE_PUBLISH_SSH_KEY }}',
        'LIVE_HOST: ${{ vars.LIVE_HOST }}',
        'LIVE_KNOWN_HOSTS: ${{ vars.LIVE_KNOWN_HOSTS }}',
      ],
      ['TAG: ${{ github.ref_name }}', 'MUNERO_NPM_REGISTRY: ${{ vars.MUNERO_NPM_REGISTRY }}', 'RELEASE_API_TOKEN: ${{ secrets.FORGEJO_TOKEN }}'],
      [
        'TAG: ${{ github.ref_name }}',
        'LIVE_DEPLOY_SSH_KEY: ${{ secrets.LIVE_DEPLOY_SSH_KEY }}',
        'LIVE_HOST: ${{ vars.LIVE_HOST }}',
        'LIVE_KNOWN_HOSTS: ${{ vars.LIVE_KNOWN_HOSTS }}',
      ],
    ])
    // Every line in the file that reads a secret or a variable, or names a live credential, is one of those env lines.
    const envLines = [...steps(ls, job(ls, 'test')[0]), ...s.slice(1)].flatMap((step) => stepEnv(ls, step).map(([i]) => i))
    expect(credentialReads(ls)).toEqual(envLines.filter((i) => /secrets|vars\./.test(ls[i])))
  })

  it('deploy-live-dispatch.yml redeploys a required tag input, and runs no test and no publish', () => {
    const ls = lines('deploy-live-dispatch.yml')
    const on = under(ls, keyAt(ls, /^on:$/)).map(([, l]) => l)
    expect(on[0]).toBe('workflow_dispatch:')
    expect(on).toContain('required: true')
    expect(on).toContain('type: string')
    expect(on.filter((l) => /^[a-z_]+:$/.test(l) && l !== 'inputs:' && l !== 'tag:')).toEqual(['workflow_dispatch:'])
    expect(under(ls, keyAt(ls, /^concurrency:$/)).map(([, l]) => l)).toEqual([
      'group: deploy-production',
      'cancel-in-progress: false',
    ])
    expect(jobNames(ls)).toEqual(['deploy-live'])
    const [j] = job(ls, 'deploy-live')
    const s = steps(ls, j)
    expect(s).toHaveLength(2)
    expect(s[0][0][1]).toMatch(/^uses: actions\/checkout@/)
    expect(checkoutWith(ls, s[0])).toEqual(['fetch-depth: 0', 'persist-credentials: true'])
    expect(stepRun(s[1])).toBe('./ctl.sh deploy --target live --tag "$TAG"')
    expect(s[1].some(([, l]) => l.startsWith('if:'))).toBe(false)
    expect(stepEnv(ls, s[1]).map(([, l]) => l)).toEqual([
      'TAG: ${{ inputs.tag }}',
      'LIVE_DEPLOY_SSH_KEY: ${{ secrets.LIVE_DEPLOY_SSH_KEY }}',
      'LIVE_HOST: ${{ vars.LIVE_HOST }}',
      'LIVE_KNOWN_HOSTS: ${{ vars.LIVE_KNOWN_HOSTS }}',
    ])
    const text = ls.join('\n')
    expect(text).not.toMatch(/ctl\.sh (test|publish|release)/)
    for (const name of ['LIVE_PUBLISH_SSH_KEY', 'RELEASE_API_TOKEN', 'FORGEJO_TOKEN']) expect(text).not.toContain(name)
    expect(credentialReads(ls)).toEqual(stepEnv(ls, s[1]).filter(([, l]) => /secrets|vars\./.test(l)).map(([i]) => i))
  })

  it('visual.yml starts by hand only, builds once, runs one shard at a time, on the commit it is given, and reads no secret', () => {
    const ls = lines('visual.yml')
    // A newer run of the same part stops the older one, whatever commit either tests.
    expect(under(ls, keyAt(ls, /^concurrency:$/)).map(([, l]) => l)).toEqual([
      'group: visual-${{ inputs.engines }}-${{ inputs.shards }}-${{ inputs.of }}-${{ inputs.name || inputs.specs }}-${{ inputs.skip }}',
      'cancel-in-progress: true',
    ])
    const on = under(ls, keyAt(ls, /^on:$/)).map(([, l]) => l)
    expect(on.filter((l) => /^(push|pull_request|schedule|workflow_run|workflow_call|workflow_dispatch):/.test(l))).toEqual(['workflow_dispatch:'])
    expect(jobNames(ls)).toEqual(['build', 'visual'])
    const [b] = job(ls, 'build')
    const made = steps(ls, b)
    expect(checkoutWith(ls, made[0])).toEqual(['fetch-depth: 0', 'persist-credentials: false'])
    expect(made.map(stepRun).filter(Boolean)).toEqual(['./ctl.sh visual-build --commit "$COMMIT"'])
    const [j, body] = job(ls, 'visual')
    const text = body.map(([, l]) => l)
    expect(text).toContain('needs: build')
    expect(text).toContain('max-parallel: 1')
    expect(text).toContain('fail-fast: false')
    const s = steps(ls, j)
    expect(checkoutWith(ls, s[0])).toEqual(['fetch-depth: 0', 'persist-credentials: false'])
    expect(s.map(stepRun).filter(Boolean)).toEqual([
      './ctl.sh visual --commit "$COMMIT" --engine "$ENGINE" --shard "$SHARD" --specs "$SPECS" --skip "$SKIP"',
    ])
    expect(credentialReads(ls)).toEqual([])
  })

  // A workflow checker the maintainers keep outside the repository, run where WORKFLOW_CHECKER names it, with the forge,
  // branch and runner given so it asks nothing of the network, and reported as skipped, by name, where it is not set.
  const checkCi = process.env.WORKFLOW_CHECKER ?? ''
  it.skipIf(!fs.existsSync(checkCi))(
    'passes the workflow checker with 0 findings (skipped where WORKFLOW_CHECKER is not set)',
    () => {
      const args = [checkCi, root, '--forge', 'forgejo', '--default-branch', 'main', '--runner-label', 'lab-ubuntu-24.04', '--deploy-runner-label', 'lab-deploy', '--runner-mode', 'host']
      const r = spawnSync('python3', args, { encoding: 'utf8' })
      const out = `${r.stdout}${r.stderr}`
      expect(r.status, out).toBe(0)
      // Five .forgejo workflows and the two in .github/workflows, which the checker reads as the GitHub push mirror's
      // because .sdlc/flow declares mirror: github.
      expect(out).toMatch(/^7 workflow file\(s\), 0 finding\(s\)$/m)
    },
  )

  // The GitHub mirror's workflows, pull-request.yml and publish-npmjs.yml. Forgejo never runs them: it reads .github/workflows
  // only "In the absence of a .forgejo/workflows directory" (forgejo.org/docs/latest/user/actions/overview/). The mirrored
  // release tag starts publish-npmjs.yml; it holds no secret, and only its publish job gets id-token: write (npm trusted publishing
  // exchanges the OIDC token), and gates and publishes through scripts/npmjs.mjs.
  describe('.github/workflows/pull-request.yml (the GitHub mirror)', () => {
    const text = read(path.join(root, '.github', 'workflows', 'pull-request.yml')).replace(/(^|\s)#.*$/gm, '')

    it('runs code from outside with no secret, a read-only token and only on a GitHub-hosted runner', () => {
      expect(text).toMatch(/^on:\n {2}pull_request:$/m)
      const jobs = (t) => [...t.slice(t.indexOf('\njobs:')).matchAll(/^ {2}([a-z]+):$/gm)].map((m) => m[1])
      expect(jobs(text)).toEqual(jobs(read(path.join(dir, 'ci.yml'))))
      expect(text).not.toMatch(/pull_request_target|workflow_run|secrets|github\.token|self-hosted|: write/)
      expect(text).toMatch(/^permissions: \{\}$/m)
      expect(new Set([...text.matchAll(/runs-on: (.*)/g)].map((m) => m[1].trim()))).toEqual(new Set(['ubuntu-24.04']))
      expect(text.match(/persist-credentials: false/g)?.length).toBe(text.match(/uses: actions\/checkout/g)?.length)
      for (const [, ref] of text.matchAll(/uses: \S+@(\S+)/g)) expect(ref).toMatch(/^[0-9a-f]{40}$/)
    })
  })

  describe('.github/workflows/publish-npmjs.yml (the GitHub mirror)', () => {
    const ghDir = path.join(root, '.github', 'workflows')
    const ls = read(path.join(ghDir, 'publish-npmjs.yml'))
      .split('\n')
      .map((l) => l.replace(/(^|\s)#.*$/, '').replace(/\s+$/, ''))
    const text = ls.join('\n')

    it('is one of two GitHub workflows, and .forgejo/workflows exists, so Forgejo never reads them', () => {
      expect(fs.readdirSync(ghDir).sort()).toEqual(['publish-npmjs.yml', 'pull-request.yml'])
      expect(fs.readdirSync(dir).length).toBeGreaterThan(0)
    })

    it('runs on a pushed vX.Y.Z tag alone and never cancels a publish', () => {
      expect(under(ls, keyAt(ls, /^on:$/)).map(([, l]) => l)).toEqual(['push:', "tags: ['v*.*.*']"])
      expect(under(ls, keyAt(ls, /^concurrency:$/)).map(([, l]) => l)).toEqual(['group: publish-npmjs', 'cancel-in-progress: false'])
    })

    const permissions = (name) => under(ls, job(ls, name)[1].find(([, l]) => l === 'permissions:')[0]).map(([, l]) => l)

    it('grants nothing at the top, and id-token: write only to the job that publishes, on GitHub-hosted runners', () => {
      keyAt(ls, /^permissions: \{\}$/)
      expect(jobNames(ls)).toEqual(['pack', 'publish'])
      for (const name of ['pack', 'publish']) expect(job(ls, name)[1].map(([, l]) => l)).toContain('runs-on: ubuntu-24.04')
      expect(permissions('pack')).toEqual(['contents: read'])
      expect(permissions('publish')).toEqual(['contents: read', 'id-token: write'])
    })

    it('reads no secret and no token: setup-node writes no .npmrc and npm takes only the OIDC token', () => {
      expect(text).not.toMatch(/secrets\.|github\.token|NPM_TOKEN|NODE_AUTH_TOKEN|_authToken|registry-url|--provenance/)
      expect(ls.filter((l) => /token/i.test(l)).map((l) => l.trim())).toEqual(['id-token: write'])
    })

    it('installs, checks and packs in one job, and publishes in another that installs nothing', () => {
      const s = Object.fromEntries(['pack', 'publish'].map((name) => [name, steps(ls, job(ls, name)[0])]))
      const names = (list) => list.map((step) => (step.find(([, l]) => l.startsWith('uses: ')) ?? step.find(([, l]) => l.startsWith('run: ')))[1].split('@')[0])
      expect(names(s.pack)).toEqual([
        'uses: actions/checkout',
        'uses: actions/setup-node',
        'run: npm ci --ignore-scripts --no-audit --no-fund',
        'run: node scripts/npmjs.mjs pack "${TAG#v}" "$RUNNER_TEMP/npm-package"',
        'uses: actions/upload-artifact',
      ])
      // Nothing here may install or run a dependency: this job can publish.
      expect(names(s.publish)).toEqual([
        'uses: actions/checkout',
        'uses: actions/setup-node',
        'uses: actions/download-artifact',
        'run: node scripts/npmjs.mjs publish "${TAG#v}" "$RUNNER_TEMP/npm-package" "$INTEGRITY"',
      ])
      for (const list of Object.values(s)) {
        expect(checkoutWith(ls, list[0])).toEqual(['fetch-depth: 0', 'persist-credentials: false'])
        expect(checkoutWith(ls, list[1])).toEqual(['node-version: 24.22.2'])
        for (const [, l] of list.flat().filter(([, l]) => l.startsWith('uses: '))) expect(l).toMatch(/@[0-9a-f]{40}$/)
      }
      // The tag's name and the integrity reach the shell only through env; npmjs.mjs refuses any other form of either.
      expect(stepEnv(ls, s.pack[3]).map(([, l]) => l)).toEqual(['TAG: ${{ github.ref_name }}'])
      expect(stepEnv(ls, s.publish[3]).map(([, l]) => l)).toEqual(['TAG: ${{ github.ref_name }}', 'INTEGRITY: ${{ needs.pack.outputs.integrity }}'])
      // A version npmjs.com already holds packs nothing, and the publish is then left out.
      const publish = job(ls, 'publish')[1].map(([, l]) => l)
      expect(publish).toContain('needs: pack')
      expect(publish).toContain("if: needs.pack.outputs.packed == 'yes'")
    })
  })

  it('deploy-staging.yml runs on a push to main alone and never cancels a deploy', () => {
    const ls = lines('deploy-staging.yml')
    const on = under(ls, keyAt(ls, /^on:$/)).map(([, l]) => l)
    expect(on).toEqual(['push:', 'branches: [main]'])
    const concurrency = under(ls, keyAt(ls, /^concurrency:$/)).map(([, l]) => l)
    expect(concurrency).toEqual(['group: deploy-staging', 'cancel-in-progress: false'])
    // The runner for deploys alone: a test run never holds one up.
    expect(ls.map((l) => l.trim())).toContain('runs-on: lab-deploy')
    // The full history: ctl.sh refuses a sha it cannot place on origin/main.
    expect(under(ls, keyAt(ls, /^\s+- uses: actions\/checkout@/)).map(([, l]) => l)).toContain('fetch-depth: 0')
  })

  it("deploy-staging.yml runs the one deploy command, and the credentials are read only in that step's env", () => {
    const ls = lines('deploy-staging.yml')
    const run = keyAt(ls, /ctl\.sh/)
    expect(ls[run].trim()).toBe(`run: ${deployCommand}`)
    // The step holding the run line: from the nearest list item above it to the next item.
    let start = run
    while (!ls[start].trimStart().startsWith('- ')) start--
    const step = [[start, ls[start].trim().slice(2)], ...under(ls, start)]
    const envAt = step.find(([, l]) => l === 'env:')
    expect(envAt, 'the deploy step has an env').toBeDefined()
    const env = under(ls, envAt[0])
    expect(env.map(([, l]) => l)).toEqual([
      'STAGING_DEPLOY_SSH_KEY: ${{ secrets.STAGING_DEPLOY_SSH_KEY }}',
      'STAGING_HOST: ${{ vars.STAGING_HOST }}',
      'STAGING_URL: ${{ vars.STAGING_URL }}',
      'STAGING_KNOWN_HOSTS: ${{ vars.STAGING_KNOWN_HOSTS }}',
    ])
    // Every line in the file that reads a secret or a variable, or names a credential, is one of those two.
    const reads = ls.flatMap((l, i) => (/secrets|vars\.|STAGING_/i.test(l) ? [i] : []))
    expect(reads).toEqual(env.map(([i]) => i))
  })
})

// The build-and-stage helper on its own, as the staging image's build stage runs it: in a source tree whose
// dependencies are installed, it builds and writes the served tree to the stage folder.
describe('scripts/site-build.sh', () => {
  let src
  beforeEach(() => {
    src = fs.mkdtempSync(path.join(tmp, 'src-'))
    write(path.join(src, 'package.json'), JSON.stringify({ name: 'x', version: '2.0.0' }))
  })

  it("builds the three apps and stages the site at the root and the catalogue under catalogue/, at package.json's version", async () => {
    const stage = path.join(src, 'stage')
    const r = await spawnCtl(helper, [src, stage], {}, src)
    expect(r.status, r.out).toBe(0)
    expect(read(calls)).toBe('npm run build\nnpm run site:build\nnpm run catalog:build\n')
    expect(tree(stage)).toEqual({
      'index.html': 'site 2.0.0\n',
      'assets/site.js': 'js\n',
      'llms.txt': 'llms 2.0.0\n',
      '404.html': 'not found 2.0.0\n',
      'components/index.html': 'components 2.0.0\n',
      'components/index.json': '{"version": "2.0.0"}\n',
      'catalogue/index.html': 'catalog 2.0.0\n',
      'catalogue/index.json': '{"version": "2.0.0"}\n',
    })
  })

  it('refuses a broken build and a stage folder that is not empty', async () => {
    const r = await spawnCtl(helper, [src, path.join(src, 'stage')], { BUILD_DROP: 'apps/site/dist/components/index.json' }, src)
    expect(r.status, r.out).toBe(1)
    expect(r.out).toContain('the build has no components/index.json')
    const full = path.join(tmp, `full-${path.basename(src)}`)
    write(path.join(full, 'stray.txt'), 'x')
    const s = await spawnCtl(helper, [src, full], {}, src)
    expect(s.status, s.out).toBe(1)
    expect(s.out).toMatch(/is not empty/)
    const u = await spawnCtl(helper, [src], {}, src)
    expect(u.status, u.out).toBe(1)
    expect(u.out).toMatch(/usage: scripts\/site-build\.sh <source> <stage>/)
  })
})
