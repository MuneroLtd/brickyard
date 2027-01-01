// Publish each release to npmjs.com as well, by npm trusted publishing from the GitHub mirror. npm's trusted publishing
// (OIDC) accepts GitHub Actions on GitHub-hosted runners, GitLab and CircleCI, not Forgejo (docs.npmjs.com/trusted-publishers,
// "Supported CI/CD providers"), so the Forgejo run cannot publish there itself. The Forgejo push mirror carries each
// release tag to GitHub, where .github/workflows/publish-npmjs.yml checks the tag out and runs this script. The GitHub
// run gates itself with the suite the publish receiver runs (npm run check:release, npm run consumer:check) rather than
// waiting for Forgejo's publish: a GitHub-hosted runner cannot reach the Forgejo server, which is on a private network, and a cross-forge token would be the one secret
// this path otherwise does without.
//
// Two commands, for two jobs: pack runs the dependencies' code and may not publish; publish may, and installs nothing.
//
//   node scripts/npmjs.mjs pack <X.Y.Z> <folder>
//       Refuses, before anything is run: a version that is not x.y.z (no pre-release); a tag vX.Y.Z that is not HEAD; a
//       commit not on origin/main; a dirty tree; a package.json that is not X.Y.Z. Then asks npmjs.com: a version already
//       there is a green no-op (status: already-published, nothing run or packed); an E404 runs npm run check:release and
//       npm run consumer:check, packs once into <folder> and refuses a tarball that is not this package at X.Y.Z; any other
//       answer refuses. In a GitHub job it sets the outputs packed (yes or no) and integrity (the tarball's sha512).
//   node scripts/npmjs.mjs publish <X.Y.Z> <folder> <integrity>
//       The same refusals, and npm older than 11.5.1 or Node older than 22.14.0 (the minimum for trusted publishing,
//       docs.npmjs.com/trusted-publishers). <folder> must hold one file, the tarball, with that integrity. It is unpacked
//       into a new folder, which must hold package/ alone with the tag's own package.json in it, byte for byte, and npm is
//       given that folder, never the tarball: npm drops the first part of every path in a tarball, so a second
//       package.json under another folder would be the one it reads. An npm-shrinkwrap.json or a binding.gyp beside it is
//       refused too: one sets dependencies, the other an install script. So what was packed can neither name another
//       package nor add a dependency or a script. Then it publishes with --access public under the dist-tag distTagFor gives
//       against npmjs.com's latest, and runs no package script. No token is read or passed, and every npm token variable is
//       stripped from npm's environment: npm exchanges the run's OIDC token for a one-publish credential. Provenance is
//       left to npm: it attests a trusted publish on its own from a public repository, and "Provenance generation is not
//       supported for private repositories" (docs.npmjs.com/trusted-publishers), so --provenance is not passed.
//
// What the split does not do: the packed files are built with the dependencies, so a bad one could still change what is in
// them. It can no longer ask npm for a publish of its own.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.mjs';
import { setPackModes } from './pack-modes.mjs';
import { distTagFor } from './release.mjs';

export const NPMJS = 'https://registry.npmjs.org/';
// docs.npmjs.com/trusted-publishers: "Trusted publishing requires npm CLI version 11.5.1 or later and Node version
// 22.14.0 or higher."
export const MIN_NPM = '11.5.1';
export const MIN_NODE = '22.14.0';
const RELEASE_VERSION = /^\d+\.\d+\.\d+$/;

class Refusal extends Error {}
const refuse = (message) => {
  throw new Refusal(message);
};

/** Whether dotted version a is at least b (x.y.z, numeric parts; anything after the core is ignored). */
export function atLeast(a, b) {
  const parts = (v) => String(v).replace(/^v/, '').split(/[.-]/).slice(0, 3).map(Number);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return true;
}

/** The environment npm runs in: this process's, without any npm token (trusted publishing needs none). */
export function npmEnv(env) {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !/^(NODE_AUTH_TOKEN|NPM_TOKEN)$/i.test(k) && !/_authtoken$/i.test(k)));
}

function gitOut(deps, args, what) {
  const r = deps.git(args);
  if (r.status !== 0) refuse(`${what} failed (git ${args.join(' ')}: exit ${r.status})`);
  return r.stdout.trim();
}

/** npm view <args> --json against npmjs.com: the parsed answer, or null for E404; any other answer refuses. */
function npmjsView(deps, args, spec) {
  const answer = deps.npm(['view', ...args, '--json', '--registry', NPMJS]);
  let body;
  try {
    body = answer.stdout?.trim() ? JSON.parse(answer.stdout) : undefined;
  } catch {
    body = undefined;
  }
  if (body?.error) {
    if (body.error.code === 'E404') return null;
    refuse(`npmjs.com did not answer for ${spec} (npm view exited ${answer.status}, ${body.error.code ?? 'no error code'})`);
  }
  if (body === undefined || answer.status !== 0) refuse(`npmjs.com did not answer for ${spec} (npm view exited ${answer.status})`);
  return body;
}

function run(deps, args) {
  const r = deps.npm(args);
  if (r.status !== 0) refuse(`npm ${args.join(' ')} failed (exit ${r.status})`);
}

const USAGE = 'npmjs.mjs pack <X.Y.Z> <folder> | publish <X.Y.Z> <folder> <integrity> (a release is x.y.z: no pre-release)';
const INTEGRITY = /^sha512-[A-Za-z0-9+/]{86}==$/;

/** Refuses a checkout that is not version's tag on main, clean; returns the commit. */
function releaseCommit(deps, version) {
  const tag = `v${version}`;
  const head = gitOut(deps, ['rev-parse', 'HEAD'], 'reading HEAD');
  const tagged = gitOut(deps, ['rev-parse', '--verify', `refs/tags/${tag}^{commit}`], `reading ${tag}`);
  if (tagged !== head) refuse(`${tag} names ${tagged}, not HEAD ${head}: publish from a checkout of the tag`);
  const onMain = deps.git(['merge-base', '--is-ancestor', head, 'origin/main']).status;
  if (onMain === 1) refuse(`${tag}'s commit ${head} is not on origin/main`);
  if (onMain !== 0) refuse(`could not tell whether ${head} is on origin/main (git merge-base exit ${onMain})`);
  const dirty = gitOut(deps, ['status', '--porcelain', '--untracked-files=normal'], 'reading the working tree');
  if (dirty) refuse(`the working tree is not clean:\n${dirty}`);
  if (deps.pkg.version !== version) refuse(`package.json is ${deps.pkg.version}, not ${version}: the tag is on the wrong commit`);
  return head;
}

/** Whether npmjs.com holds the version already, said in the log when it does. */
function alreadyPublished(deps, spec) {
  const view = npmjsView(deps, [spec], spec);
  if (!view) return false;
  deps.log(`status: already-published\npackage: ${spec}\nregistry: ${NPMJS}\nshasum: ${view.dist?.shasum ?? 'not recorded'}\nfiles: ${view.dist?.fileCount ?? 'not recorded'}`);
  return true;
}

function pack(deps, args) {
  const [version, folder, ...extra] = args;
  if (!RELEASE_VERSION.test(version ?? '') || !folder || extra.length) refuse(`usage: ${USAGE}`);
  const head = releaseCommit(deps, version);
  const spec = `${deps.pkg.name}@${version}`;
  if (alreadyPublished(deps, spec)) {
    deps.output('packed', 'no');
    return;
  }

  // The gate the publish receiver runs before its own publish, on this same commit.
  run(deps, ['run', 'check:release']);
  run(deps, ['run', 'consumer:check']);

  deps.setPackModes();
  const dir = deps.emptyFolder(folder);
  const packed = deps.npm(['pack', '--json', '--pack-destination', dir]);
  if (packed.status !== 0) refuse(`npm pack failed (exit ${packed.status})`);
  const [tarball] = JSON.parse(packed.stdout.slice(packed.stdout.indexOf('[')));
  if (tarball.name !== deps.pkg.name || tarball.version !== version) refuse(`npm pack made ${tarball.name}@${tarball.version}, not ${spec}`);
  deps.output('packed', 'yes');
  deps.output('integrity', tarball.integrity);
  deps.log(['status: packed', `package: ${spec}`, `commit: ${head}`, `shasum: ${tarball.shasum}`, `integrity: ${tarball.integrity}`, `files: ${tarball.entryCount}`].join('\n'));
}

function publish(deps, args) {
  const [version, folder, integrity, ...extra] = args;
  if (!RELEASE_VERSION.test(version ?? '') || !folder || !INTEGRITY.test(integrity ?? '') || extra.length) refuse(`usage: ${USAGE}`);

  const npmVersion = deps.npm(['--version']);
  if (npmVersion.status !== 0) refuse(`npm --version exited ${npmVersion.status}`);
  if (!atLeast(npmVersion.stdout.trim(), MIN_NPM)) refuse(`npm ${npmVersion.stdout.trim()} is older than ${MIN_NPM}, the first that publishes by trusted publishing`);
  if (!atLeast(deps.nodeVersion, MIN_NODE)) refuse(`Node ${deps.nodeVersion} is older than ${MIN_NODE}, the first trusted publishing supports`);

  const head = releaseCommit(deps, version);
  const spec = `${deps.pkg.name}@${version}`;
  const tarball = deps.tarball(folder);
  if (tarball.names.length !== 1 || !tarball.names[0].endsWith('.tgz')) refuse(`${folder} must hold one file, the tarball; it holds ${tarball.names.join(', ') || 'nothing'}`);
  const found = tarball.integrity();
  if (found !== integrity) refuse(`${tarball.names[0]} is not the tarball that was packed: its integrity is ${found}, not ${integrity}`);
  const unpacked = tarball.unpack();
  if (unpacked.manifest !== deps.manifest) refuse(`${tarball.names[0]} does not hold the package.json of v${version}`);

  if (alreadyPublished(deps, spec)) return;
  const distTags = npmjsView(deps, [deps.pkg.name, 'dist-tags'], `${deps.pkg.name} dist-tags`);
  const distTag = distTagFor(version, distTags?.latest);
  run(deps, ['publish', unpacked.folder, '--ignore-scripts', '--registry', NPMJS, '--access', 'public', '--tag', distTag]);
  deps.log(['status: published', `package: ${spec}`, `registry: ${NPMJS}`, `commit: ${head}`, `integrity of the packed tarball: ${integrity}`, `dist-tag: ${distTag}`].join('\n'));
}

/** The whole script: returns the exit code. Every collaborator comes from deps, so the tests run it on stubs. */
export async function runNpmjs(argv, deps) {
  try {
    const [command, ...rest] = argv;
    if (command === 'pack') pack(deps, rest);
    else if (command === 'publish') publish(deps, rest);
    else refuse(`${command === undefined ? 'no command' : `unknown command "${command}"`}: usage: ${USAGE}`);
    return 0;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    deps.error(`npmjs: ${error.message}`);
    return 1;
  }
}

/** Files npm acts on at install without package.json naming them: pinned dependencies, and a native build. */
const INSTALL_FILES = ['npm-shrinkwrap.json', 'binding.gyp'];

/**
 * What a folder holds and, of its first file, the integrity npm gives it. unpack() unpacks that file into a new folder and
 * gives the package's folder there with its package.json, and refuses a tarball that holds anything beside package/ or one of INSTALL_FILES.
 */
export function readTarball(dir) {
  const names = readdirSync(dir);
  const path = join(dir, names[0] ?? '');
  return {
    names,
    integrity: () => `sha512-${createHash('sha512').update(readFileSync(path)).digest('base64')}`,
    unpack: () => {
      const out = mkdtempSync(join(tmpdir(), 'brickyard-npmjs-'));
      const r = spawnSync('tar', ['-xzpf', path, '-C', out], { encoding: 'utf8' });
      if (r.status !== 0) refuse(`${path} could not be unpacked (tar exit ${r.status}): ${r.stderr}`);
      const top = readdirSync(out);
      if (top.length !== 1 || top[0] !== 'package') refuse(`${path} must hold package/ alone; it holds ${top.join(', ') || 'nothing'}`);
      const folder = join(out, 'package');
      const manifest = join(folder, 'package.json');
      // Neither may be a link, which could lead npm to another file than the one compared.
      if (!lstatSync(folder).isDirectory() || !lstatSync(manifest, { throwIfNoEntry: false })?.isFile()) refuse(`${path} holds no package/package.json`);
      const added = readdirSync(folder).filter((name) => INSTALL_FILES.includes(name.toLowerCase()));
      if (added.length) refuse(`${path} holds ${added.join(', ')}, which changes what an install does`);
      return { folder, manifest: readFileSync(manifest, 'utf8') };
    },
  };
}

function realDeps() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const env = npmEnv(process.env);
  const manifest = readFileSync(join(root, 'package.json'), 'utf8');
  const pkg = JSON.parse(manifest);
  return {
    pkg,
    manifest,
    nodeVersion: process.versions.node,
    git: (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
    // pack, view and --version answer on stdout, which is read here; check:release, consumer:check and publish write to stderr.
    npm: (args) => {
      const capture = args[0] === 'pack' || args[0] === 'view' || args[0] === '--version';
      return spawnSync('npm', args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', capture ? 'pipe' : 2, 'inherit'] });
    },
    setPackModes: () => setPackModes(root, pkg.files),
    emptyFolder: (folder) => {
      const dir = resolve(folder);
      mkdirSync(dir, { recursive: true });
      if (readdirSync(dir).length > 0) refuse(`${dir} is not empty`);
      return dir;
    },
    tarball: (folder) => readTarball(resolve(folder)),
    output: (name, value) => {
      if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
    },
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  };
}

if (isMain(import.meta.url)) {
  process.exit(await runNpmjs(process.argv.slice(2), realDeps()));
}
