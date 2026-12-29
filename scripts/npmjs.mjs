// Publish each release to npmjs.com as well, by npm trusted publishing from the GitHub mirror. npm's trusted publishing
// (OIDC) accepts GitHub Actions on GitHub-hosted runners, GitLab and CircleCI, not Forgejo (docs.npmjs.com/trusted-publishers,
// "Supported CI/CD providers"), so the Forgejo run cannot publish there itself. The Forgejo push mirror carries each
// release tag to GitHub, where .github/workflows/publish-npmjs.yml checks the tag out and runs this script. The GitHub
// run gates itself with the suite the publish receiver runs (npm run check:release, npm run consumer:check) rather than
// waiting for Forgejo's publish: a GitHub-hosted runner cannot reach the Forgejo server, which is on a private network, and a cross-forge token would be the one secret
// this path otherwise does without.
//
//   node scripts/npmjs.mjs publish <X.Y.Z>
//       Refuses, before anything is run: a version that is not x.y.z (no pre-release); npm older than 11.5.1 or Node
//       older than 22.14.0 (the minimum for trusted publishing, docs.npmjs.com/trusted-publishers); a tag vX.Y.Z that is
//       not HEAD; a commit not on origin/main; a dirty tree; a package.json that is not X.Y.Z. Then asks npmjs.com: a
//       version already there is a green no-op (status: already-published, nothing run or published); an E404 runs npm
//       run check:release and npm run consumer:check, packs once, refuses a tarball that is not this package at X.Y.Z, and
//       publishes that tarball with --access public under the dist-tag distTagFor gives against npmjs.com's latest; any
//       other answer refuses. No token is read or passed, and every npm token variable is stripped from npm's
//       environment: npm exchanges the run's OIDC token for a one-publish credential. Provenance is left to npm: it
//       attests a trusted publish on its own from a public repository, and "Provenance generation is not supported for
//       private repositories" (docs.npmjs.com/trusted-publishers), so --provenance is not passed.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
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

async function publish(deps, args) {
  const [version, ...extra] = args;
  if (!RELEASE_VERSION.test(version ?? '') || extra.length) refuse('usage: npmjs.mjs publish <X.Y.Z> (a release is x.y.z: no pre-release)');
  const { pkg } = deps;
  const tag = `v${version}`;

  const npmVersion = deps.npm(['--version']);
  if (npmVersion.status !== 0) refuse(`npm --version exited ${npmVersion.status}`);
  if (!atLeast(npmVersion.stdout.trim(), MIN_NPM)) refuse(`npm ${npmVersion.stdout.trim()} is older than ${MIN_NPM}, the first that publishes by trusted publishing`);
  if (!atLeast(deps.nodeVersion, MIN_NODE)) refuse(`Node ${deps.nodeVersion} is older than ${MIN_NODE}, the first trusted publishing supports`);

  const head = gitOut(deps, ['rev-parse', 'HEAD'], 'reading HEAD');
  const tagged = gitOut(deps, ['rev-parse', '--verify', `refs/tags/${tag}^{commit}`], `reading ${tag}`);
  if (tagged !== head) refuse(`${tag} names ${tagged}, not HEAD ${head}: publish from a checkout of the tag`);
  const onMain = deps.git(['merge-base', '--is-ancestor', head, 'origin/main']).status;
  if (onMain === 1) refuse(`${tag}'s commit ${head} is not on origin/main`);
  if (onMain !== 0) refuse(`could not tell whether ${head} is on origin/main (git merge-base exit ${onMain})`);
  const dirty = gitOut(deps, ['status', '--porcelain', '--untracked-files=normal'], 'reading the working tree');
  if (dirty) refuse(`the working tree is not clean:\n${dirty}`);
  if (pkg.version !== version) refuse(`package.json is ${pkg.version}, not ${version}: the tag is on the wrong commit`);

  const spec = `${pkg.name}@${version}`;
  const view = npmjsView(deps, [spec], spec);
  if (view) {
    deps.log(`status: already-published\npackage: ${spec}\nregistry: ${NPMJS}\nshasum: ${view.dist?.shasum ?? 'not recorded'}\nfiles: ${view.dist?.fileCount ?? 'not recorded'}`);
    return;
  }
  const distTags = npmjsView(deps, [pkg.name, 'dist-tags'], `${pkg.name} dist-tags`);
  const distTag = distTagFor(version, distTags?.latest);

  // The gate the publish receiver runs before its own publish, on this same commit.
  run(deps, ['run', 'check:release']);
  run(deps, ['run', 'consumer:check']);

  deps.setPackModes();
  const dir = deps.packDir();
  const packed = deps.npm(['pack', '--json', '--pack-destination', dir]);
  if (packed.status !== 0) refuse(`npm pack failed (exit ${packed.status})`);
  const [tarball] = JSON.parse(packed.stdout.slice(packed.stdout.indexOf('[')));
  if (tarball.name !== pkg.name || tarball.version !== version) refuse(`npm pack made ${tarball.name}@${tarball.version}, not ${spec}`);

  run(deps, ['publish', join(dir, tarball.filename), '--registry', NPMJS, '--access', 'public', '--tag', distTag]);
  deps.log(
    [
      'status: published',
      `package: ${spec}`,
      `registry: ${NPMJS}`,
      `commit: ${head}`,
      `shasum: ${tarball.shasum}`,
      `integrity: ${tarball.integrity}`,
      `files: ${tarball.entryCount}`,
      `dist-tag: ${distTag}`,
    ].join('\n'),
  );
}

/** The whole script: returns the exit code. Every collaborator comes from deps, so the tests run it on stubs. */
export async function runNpmjs(argv, deps) {
  try {
    const [command, ...rest] = argv;
    if (command === 'publish') await publish(deps, rest);
    else refuse(`${command === undefined ? 'no command' : `unknown command "${command}"`}: usage: npmjs.mjs publish <X.Y.Z>`);
    return 0;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    deps.error(`npmjs: ${error.message}`);
    return 1;
  }
}

function realDeps() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const env = npmEnv(process.env);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  return {
    pkg,
    nodeVersion: process.versions.node,
    git: (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
    // pack, view and --version answer on stdout, which is read here; check, consumer:check and publish write to stderr.
    npm: (args) => {
      const capture = args[0] === 'pack' || args[0] === 'view' || args[0] === '--version';
      return spawnSync('npm', args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', capture ? 'pipe' : 2, 'inherit'] });
    },
    setPackModes: () => setPackModes(root, pkg.files),
    packDir: () => mkdtempSync(join(tmpdir(), 'brickyard-npmjs-')),
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  };
}

if (isMain(import.meta.url)) {
  process.exit(await runNpmjs(process.argv.slice(2), realDeps()));
}
