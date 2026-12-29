// Publish this package to the private registry named in the environment (MUNERO_NPM_REGISTRY, read by
// scripts/registry.mjs, so no file names the host) and record the publish in a Forgejo
// Release carrying the version's CHANGELOG section. A release is a pushed annotated tag vX.Y.Z: CI's deploy-live
// workflow sends it to the publish receiver, which runs publish-tag in a clean clone at the tag, then CI runs
// forgejo-release with the receiver's record. There is no other mode: anything else is refused as an unknown command.
//
//   node scripts/release.mjs publish-tag <X.Y.Z> [--dry-run]
//       publish the pushed annotated tag vX.Y.Z from a clean clone at that tag; never creates or pushes a tag. Before
//       anything is packed it refuses a version that is not x.y.z (no pre-release), a dirty tree, a tag absent here or
//       on origin, a lightweight tag, a local tag object unlike origin's, a tag whose commit is not HEAD or not on
//       origin/main, a package.json that is not X.Y.Z and a missing CHANGELOG section. It then asks the registry: a
//       version already there prints `status: already-published` and the registry's record and publishes nothing; an
//       E404 packs once and publishes that tarball under the dist-tag distTagFor gives; any other answer refuses. stdout
//       carries only `status: <published | already-published | dry-run>` and the record lines (package, registry,
//       commit, shasum, integrity, files, publisher, dist-tag); everything else goes to stderr.
//   node scripts/release.mjs forgejo-release <X.Y.Z> [--record-file f]
//       create the Release for a tag on origin: the CHANGELOG section, `---`, then the record from the file (CI's
//       Release step, the publish step's output) or, without it, from the registry (the recovery); never from the tag
//       message. A Release that already exists (HTTP 409) is done.
//
// Publish token: MUNERO_NPM_PUBLISH_TOKEN, else the file MUNERO_NPM_PUBLISH_TOKEN_FILE (default
// in the maintainer's config folder; a write:package token held only by the publish receiver). It
// reaches npm only through the child's environment as the registry's nerf-darted _authToken setting, so no .npmrc holds
// it and it never appears on a command line; the registry reads (npm view, the tarball download) use it too. Forgejo
// token for the Release: RELEASE_API_TOKEN (CI passes the run's automatic token under that name), else the git
// credential for origin's host. Neither is ever printed.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { homedir, hostname, tmpdir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changelogSection } from './changelog.mjs';
import { isMain } from './is-main.mjs';
import { setPackModes } from './pack-modes.mjs';
import { registryUrl } from './registry.mjs';

const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
// A release tag's version: only x.y.z; a pre-release tag is refused.
const RELEASE_VERSION = /^\d+\.\d+\.\d+$/;
const STATUSES = ['published', 'already-published'];

class Refusal extends Error {}
const refuse = (message) => {
  throw new Refusal(message);
};

function semverParts(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(version);
  return match ? { core: match.slice(1, 4).map(Number), pre: Boolean(match[4]) } : null;
}

/**
 * The npm dist-tag a release of `version` goes under: `latest` only when it is semver-higher than the registry's current
 * `latest` (or there is none), else `release-X.Y`, so a patch to an older line never moves what `npm install` takes.
 */
export function distTagFor(version, latest) {
  const next = semverParts(version);
  if (!next) throw new Error(`distTagFor: ${version} is not x.y.z`);
  const current = latest ? semverParts(latest) : null;
  if (!current) return 'latest';
  for (let i = 0; i < 3; i++) {
    if (next.core[i] !== current.core[i]) return next.core[i] > current.core[i] ? 'latest' : `release-${next.core[0]}.${next.core[1]}`;
  }
  // Same x.y.z: a release is above its own pre-release (semver.org item 11), and equal to itself.
  return current.pre && !next.pre ? 'latest' : `release-${next.core[0]}.${next.core[1]}`;
}

function parseFlags(args, known, booleans = []) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (booleans.includes(name)) {
      flags[name] = true;
      continue;
    }
    if (!known.includes(name)) refuse(`unknown option ${arg}`);
    if (i + 1 >= args.length) refuse(`${arg} needs a value`);
    flags[name] = args[++i];
  }
  return { flags, positional };
}

function recordLines({ pkg, registry, sha, shasum, integrity, files, publisher, distTag }) {
  return [
    `package: ${pkg.name}@${pkg.version}`,
    `registry: ${registry}`,
    `commit: ${sha}`,
    `shasum: ${shasum}`,
    `integrity: ${integrity}`,
    `files: ${files}`,
    `publisher: ${publisher}`,
    ...(distTag === undefined ? [] : [`dist-tag: ${distTag}`]),
  ].join('\n');
}

function gitOk(deps, args, what) {
  const result = deps.git(args);
  if (result.status !== 0) refuse(`${what} failed: git ${args[0]} exited ${result.status}${result.stderr ? `: ${result.stderr.trim()}` : ''}`);
  return result.stdout;
}

function assertOnOriginMain(deps, sha, label) {
  gitOk(deps, ['fetch', '--quiet', 'origin', 'main'], 'fetching origin main');
  const ancestor = deps.git(['merge-base', '--is-ancestor', sha, 'origin/main']);
  if (ancestor.status === 1) refuse(`${label} is not on origin/main: push it first, or release from a commit that is`);
  if (ancestor.status !== 0) refuse(`could not compare ${label} with origin/main (git merge-base exited ${ancestor.status})`);
}

/** The object origin's refs/tags/<tag> names, or null when origin has no such tag. */
function originTagObject(deps, tag) {
  const remote = gitOk(deps, ['ls-remote', '--tags', 'origin', `refs/tags/${tag}`], 'listing the tags on origin');
  const line = remote.split('\n').find((entry) => entry.split('\t')[1] === `refs/tags/${tag}`);
  return line ? line.split('\t')[0] : null;
}

/**
 * The tag exists here and on origin, is annotated, and is the same tag object on both: a pushed tag is never rewritten
 * (git-scm.com/docs/git-tag), so a local tag unlike origin's is someone's re-tag. Returns the commit it names.
 */
function assertPushedAnnotatedTag(deps, tag) {
  const type = deps.git(['cat-file', '-t', `refs/tags/${tag}`]);
  if (type.status !== 0) refuse(`${tag} is not a tag here: release from a clone at the tag (git fetch --tags)`);
  if (type.stdout.trim() !== 'tag') refuse(`${tag} is a lightweight tag (git cat-file -t says ${type.stdout.trim()}): a release tag is annotated (git tag -a)`);
  const origin = originTagObject(deps, tag);
  if (!origin) refuse(`${tag} is not on origin: push the tag first`);
  const local = gitOk(deps, ['rev-parse', '--verify', `refs/tags/${tag}`], `reading ${tag}`).trim();
  if (local !== origin) refuse(`${tag} here (${local}) is not origin's (${origin}): fetch the tag again; a pushed tag is never moved`);
  return gitOk(deps, ['rev-parse', '--verify', `refs/tags/${tag}^{commit}`], `resolving ${tag}'s commit`).trim();
}

function checkPackage(pkg) {
  if (pkg.publishConfig) refuse('package.json has a publishConfig: the registry is scripts/registry.mjs, so the shipped package.json names no internal host');
  if (pkg.private) refuse('package.json is "private": npm refuses to publish it');
  if (!VERSION.test(pkg.version ?? '')) refuse(`package.json's version "${pkg.version}" is not x.y.z`);
}

function assertCleanTree(deps) {
  const status = gitOk(deps, ['status', '--porcelain', '--untracked-files=normal'], 'reading the working tree');
  if (status.trim()) refuse(`the working tree is not clean (release from a clean clone or worktree at the release commit):\n${status.trimEnd()}`);
}

function releaseNotes(deps, version) {
  const notes = changelogSection(deps.readChangelog(), version);
  if (!notes) refuse(`CHANGELOG.md has no "## ${version}" section: add the release notes first`);
  return notes;
}

async function createRelease(deps, { version, notes, lines }) {
  const tag = `v${version}`;
  let status;
  try {
    status = await deps.forgejo.createRelease({ tag_name: tag, name: `Brickyard ${version}`, body: `${notes}\n\n---\n\n${lines}\n`, draft: false, prerelease: false });
  } catch (error) {
    refuse(`${tag} is tagged, but creating its Forgejo Release failed (${error.message}); finish with: node scripts/release.mjs forgejo-release ${version}`);
  }
  // Forgejo answers 409 when the tag already has a Release (routers/api/v1/repo/release.go): a re-run's work is done.
  if (status === 409) deps.log(`release: ${tag} already has a Forgejo Release in ${deps.forgejo.repo}; nothing to do`);
  else deps.log(`release: created the Forgejo Release ${tag} in ${deps.forgejo.repo}`);
}

/** Pack the working tree once; returns the tarball's path and npm's report on it (shasum, integrity, entryCount). */
function packOnce(deps, extra = []) {
  const dir = deps.packDir();
  const packed = deps.npm(['pack', ...extra, '--json', '--pack-destination', dir, ...(extra.length ? ['--registry', deps.registry] : [])], extra.length ? { token: deps.token() } : {});
  if (packed.status !== 0) refuse(`npm pack ${extra.join(' ')}${extra.length ? ' ' : ''}failed (exit ${packed.status})`);
  const [tarball] = JSON.parse(packed.stdout.slice(packed.stdout.indexOf('[')));
  return { path: join(dir, tarball.filename), tarball };
}

/**
 * npm view <args> --json against the package's registry, with the publish token. Returns the parsed answer, or null for
 * E404 (docs.npmjs.com/cli/v10/commands/npm-view: a missing package or version is E404, measured exit 1 with the error
 * as JSON on stdout). Any other answer refuses: an unreachable or unauthorised registry must never read as "absent".
 */
function npmView(deps, args, spec) {
  const { registry } = deps;
  const answer = deps.npm(['view', ...args, '--json', '--registry', registry], { token: deps.token() });
  let body;
  try {
    body = answer.stdout?.trim() ? JSON.parse(answer.stdout) : undefined;
  } catch {
    body = undefined;
  }
  if (body === undefined) refuse(`the registry did not answer for ${spec} (npm view exited ${answer.status}, no JSON)`);
  if (body?.error) {
    if (body.error.code === 'E404') return null;
    refuse(`the registry did not answer for ${spec} (npm view exited ${answer.status}, ${body.error.code ?? 'no error code'})`);
  }
  if (answer.status !== 0) refuse(`the registry did not answer for ${spec} (npm view exited ${answer.status})`);
  return body;
}

/** The record of a version the registry already holds, read from its version document. */
function registryRecord(deps, { pkg, sha, view }) {
  const spec = `${pkg.name}@${pkg.version}`;
  const { shasum, integrity, fileCount } = view.dist ?? {};
  if (!shasum || !integrity) refuse(`the registry's record of ${spec} has no dist.shasum or dist.integrity`);
  let files = fileCount;
  if (files === undefined) {
    // Forgejo's registry may leave dist.fileCount out: count the entries of the published tarball itself, once its bytes
    // are proven to be the ones the registry recorded.
    const { tarball } = packOnce(deps, [spec]);
    if (tarball.shasum !== shasum) refuse(`the downloaded tarball's shasum ${tarball.shasum} is not the registry's ${shasum} for ${spec}`);
    files = tarball.entryCount;
  }
  const user = view._npmUser;
  const publisher = typeof user === 'string' ? user : user?.name ? `${user.name}${user.email ? ` <${user.email}>` : ''}` : 'not recorded by the registry';
  const tags = Object.entries(view['dist-tags'] ?? {}).filter(([, v]) => v === pkg.version).map(([name]) => name);
  return recordLines({ pkg, registry: deps.registry, sha, shasum, integrity, files, publisher, distTag: tags.length ? tags.join(', ') : 'none' });
}

async function publishTag(deps, args) {
  const { flags, positional } = parseFlags(args, [], ['dry-run']);
  const [version] = positional;
  if (positional.length !== 1 || !RELEASE_VERSION.test(version ?? '')) refuse('usage: release.mjs publish-tag <X.Y.Z> [--dry-run] (a release tag is vX.Y.Z: no pre-release)');
  const dryRun = Boolean(flags['dry-run']);
  const tag = `v${version}`;
  const { pkg } = deps;

  assertCleanTree(deps);
  const sha = assertPushedAnnotatedTag(deps, tag);
  const head = gitOk(deps, ['rev-parse', 'HEAD'], 'reading HEAD').trim();
  if (sha !== head) refuse(`${tag} names ${sha}, not HEAD ${head}: publish from a clone checked out at the tag`);
  assertOnOriginMain(deps, sha, `${tag}'s commit ${sha}`);
  checkPackage(pkg);
  if (pkg.version !== version) refuse(`package.json is ${pkg.version}, not ${version}: the tag is on the wrong commit`);
  releaseNotes(deps, version);

  // The registry refuses a republish (forgejo.org/docs/latest/user/packages/npm/), so a re-run answers from the record.
  const spec = `${pkg.name}@${version}`;
  const view = npmView(deps, [spec], spec);
  if (view) {
    deps.log(`status: already-published\n${registryRecord(deps, { pkg, sha, view })}`);
    return;
  }
  const distTags = npmView(deps, [pkg.name, 'dist-tags'], `${pkg.name} dist-tags`);
  const distTag = distTagFor(version, distTags?.latest);

  deps.setPackModes();
  const { path, tarball } = packOnce(deps);
  if (tarball.version !== undefined && tarball.version !== version) refuse(`npm pack made ${tarball.name}@${tarball.version}, not ${version}`);
  const published = deps.npm(['publish', path, '--registry', deps.registry, '--tag', distTag, ...(dryRun ? ['--dry-run'] : [])], dryRun ? {} : { token: deps.token() });
  if (published.status !== 0) refuse(`npm publish failed (exit ${published.status})`);

  const tagger = gitOk(deps, ['for-each-ref', `refs/tags/${tag}`, '--format=%(taggername) %(taggeremail)'], `reading ${tag}'s tagger`).trim();
  const publisher = `${tagger} via ${deps.username()} on ${deps.hostname()}`;
  const lines = recordLines({ pkg, registry: deps.registry, sha, shasum: tarball.shasum, integrity: tarball.integrity, files: tarball.entryCount, publisher, distTag });
  deps.log(`status: ${dryRun ? 'dry-run' : 'published'}\n${lines}`);
}

/** The record lines of a publish record file: its `status:` names a real publish and its package is this version. */
function recordFromFile(deps, file, spec) {
  let text;
  try {
    text = deps.readFile(file);
  } catch (error) {
    refuse(`could not read the record file ${file} (${error.message})`);
  }
  const lines = text.split('\n').map((line) => line.trimEnd()).filter(Boolean);
  const status = /^status: (.*)$/.exec(lines[0] ?? '')?.[1];
  if (!STATUSES.includes(status)) refuse(`${file} is not a publish record (status: ${status ?? 'missing'})`);
  const rest = lines.slice(1);
  if (!rest.includes(`package: ${spec}`)) refuse(`${file} does not record ${spec}`);
  return rest.join('\n');
}

async function releaseForTag(deps, args) {
  const { flags, positional } = parseFlags(args, ['record-file']);
  const [version] = positional;
  if (positional.length !== 1 || !RELEASE_VERSION.test(version ?? '')) refuse('usage: release.mjs forgejo-release <X.Y.Z> [--record-file f]');
  const tag = `v${version}`;
  if (!originTagObject(deps, tag)) refuse(`${tag} is not on origin: a Release is made for a pushed tag`);
  const notes = releaseNotes(deps, version);
  const pkg = { ...deps.pkg, version };
  const spec = `${pkg.name}@${version}`;
  let lines;
  if (flags['record-file']) {
    lines = recordFromFile(deps, flags['record-file'], spec);
  } else {
    const view = npmView(deps, [spec], spec);
    if (!view) refuse(`${spec} is not in the registry: publish it first (release.mjs publish-tag)`);
    const sha = assertPushedAnnotatedTag(deps, tag);
    lines = registryRecord(deps, { pkg, sha, view });
  }
  await createRelease(deps, { version, notes, lines });
}

/** The whole script: returns the exit code. Every collaborator comes from deps, so the tests run it on stubs. */
export async function runRelease(argv, deps) {
  try {
    const [command, ...rest] = argv;
    if (command === 'publish-tag') {
      await publishTag(deps, rest);
    } else if (command === 'forgejo-release') {
      await releaseForTag(deps, rest);
    } else {
      refuse(`${command === undefined ? 'no command' : `unknown command "${command}"`}: usage: release.mjs publish-tag <X.Y.Z> [--dry-run] | forgejo-release <X.Y.Z> [--record-file f]`);
    }
    return 0;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    deps.error(`release: ${error.message}`);
    return 1;
  }
}

function readPublishToken() {
  let token = process.env.MUNERO_NPM_PUBLISH_TOKEN?.trim();
  if (!token) {
    const file = process.env.MUNERO_NPM_PUBLISH_TOKEN_FILE || join(homedir(), '.config/munero/npm-publish-token');
    let mode;
    try {
      mode = statSync(file).mode;
    } catch {
      refuse(`no publish token: set MUNERO_NPM_PUBLISH_TOKEN or create ${file} (mode 600)`);
    }
    if (mode & 0o077) refuse(`${file} is readable by group or others: chmod 600 it`);
    token = readFileSync(file, 'utf8').trim();
  }
  if (!token) refuse('the publish token is empty');
  return token;
}

/**
 * origin's Forgejo: "https://host/Owner/repo(.git)" gives the API base and the repo. createRelease resolves to 201
 * (created) or 409 (the tag already has a Release) and throws on anything else. The token is RELEASE_API_TOKEN, else
 * credential(host); FORGEJO_TOKEN is never read (check-ci refuses a FORGEJO_* env key in a live workflow).
 */
export function forgejoOf(url, { env, fetch, credential }) {
  const match = /^https:\/\/([^/@]+@)?([^/]+)\/([^/]+)\/([^/]+?)(\.git)?$/.exec(url);
  if (!match) return { repo: url, createRelease: async () => refuse(`origin ${url} is not an https Forgejo URL`) };
  const [, , host, owner, name] = match;
  const repo = `${owner}/${name}`;
  const token = () => {
    const fromEnv = env.RELEASE_API_TOKEN?.trim();
    if (fromEnv) return fromEnv;
    const password = credential(host);
    if (!password) throw new Error(`no Forgejo token: set RELEASE_API_TOKEN or store a git credential for ${host}`);
    return password;
  };
  return {
    repo,
    async createRelease(release) {
      const response = await fetch(`https://${host}/api/v1/repos/${repo}/releases`, {
        method: 'POST',
        headers: { Authorization: `token ${token()}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(release),
      });
      if (response.status === 201 || response.status === 409) return response.status;
      const text = await response.text();
      throw new Error(`HTTP ${response.status} from ${host}: ${text.slice(0, 300)}`);
    },
  };
}

// The "via <user>" of the publisher line. USER first: the publish receiver runs this in a container whose uid has
// no passwd entry, where os.userInfo() throws. A missing name never stops a publish that has already been checked.
export function usernameOf({ env, userInfo: info }) {
  const fromEnv = env.USER?.trim();
  if (fromEnv) return fromEnv;
  try {
    const name = info().username?.trim();
    if (name) return name;
  } catch {
    // no passwd entry for this uid
  }
  return 'unknown user';
}

function realDeps() {
  const registry = registryUrl();
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const git = (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  // Publish with the npm that runs this script (npm_execpath), so a receiver that runs it through npm 10 publishes with npm 10.
  const npmCli = process.env.npm_execpath;
  const npm = (args, { token } = {}) => {
    const env = { ...process.env };
    delete env.MUNERO_NPM_PUBLISH_TOKEN;
    // npm reads npm_config_* variables as config; keys that start with // are taken verbatim (not case-folded). The
    // child is spawned without a shell on purpose: sh drops variables whose names hold '/' or ':', so this one would vanish.
    if (token) env[`npm_config_${new URL(registry).href.replace(/^https?:/, '')}:_authToken`] = token;
    const [command, full] = npmCli ? [process.execPath, [npmCli, ...args]] : ['npm', args];
    // pack and view answer in JSON on stdout, which is read here; every other npm's stdout goes to this process's
    // stderr, so publish-tag's stdout carries the record and nothing else.
    const capture = args[0] === 'pack' || args[0] === 'view';
    return spawnSync(command, full, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', capture ? 'pipe' : 2, 'inherit'] });
  };
  const credential = (host) => {
    const filled = spawnSync('git', ['credential', 'fill'], { cwd: root, encoding: 'utf8', input: `protocol=https\nhost=${host}\n\n`, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
    return /^password=(.*)$/m.exec(filled.stdout ?? '')?.[1] ?? null;
  };
  return {
    pkg,
    registry,
    git,
    npm,
    readChangelog: () => readFileSync(join(root, 'CHANGELOG.md'), 'utf8'),
    readFile: (file) => readFileSync(file, 'utf8'),
    token: readPublishToken,
    hostname,
    username: () => usernameOf({ env: process.env, userInfo }),
    setPackModes: () => setPackModes(root, pkg.files),
    packDir: () => mkdtempSync(join(tmpdir(), 'brickyard-pack-')),
    forgejo: forgejoOf(git(['remote', 'get-url', 'origin']).stdout.trim(), { env: process.env, fetch, credential }),
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  };
}

if (isMain(import.meta.url)) {
  process.exit(await runRelease(process.argv.slice(2), realDeps()));
}
