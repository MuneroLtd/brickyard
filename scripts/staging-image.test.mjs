// @vitest-environment node
// The staging image, checked offline: what can be proved without docker, so CI holds it on every push. The
// root Dockerfile is what the staging host builds from the merged commit's `git archive`; .dockerignore keeps a
// working tree's local files out of a local build's context; .gitattributes export-ignore keeps unserved paths out of
// the archive the host is sent; deploy/nginx.conf is how the image serves the staged tree. The image itself, built and
// run under the host compose's limits, is proved by scripts/staging-image-check.sh on a docker host.
//
// Each rule is a function returning a list of problems, run on the committed files (empty) and on a copy broken the
// way the rule exists to catch (that problem named), so no rule passes by examining nothing.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.join(import.meta.dirname, '..')
const text = (file) => {
  const p = path.join(root, file)
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''
}
const lines = (s) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '' && !l.startsWith('#'))

/** The Dockerfile as stages: each FROM's image and name, and the instructions after it (continuations joined). */
function stages(dockerfile) {
  const joined = dockerfile.replace(/\\\n/g, ' ')
  const out = []
  for (const line of lines(joined)) {
    const m = /^FROM\s+(?:--platform=\S+\s+)?(\S+)(?:\s+AS\s+(\S+))?$/i.exec(line)
    if (m) out.push({ image: m[1], name: m[2] ?? '', steps: [] })
    else if (out.length > 0) out.at(-1).steps.push(line)
  }
  return out
}

/** Does a node version (x.y.z) satisfy engines.node? Only the `^a.b.c || >=a.b.c` forms package.json uses. */
function satisfies(version, range) {
  const [maj, min, pat] = version.split('.').map(Number)
  const cmp = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2])
  return range.split('||').some((part) => {
    const m = /^\s*(\^|>=)(\d+)\.(\d+)\.(\d+)\s*$/.exec(part)
    if (!m) throw new Error(`engines.node part not understood: ${part}`)
    const floor = [Number(m[2]), Number(m[3]), Number(m[4])]
    if (cmp([maj, min, pat], floor) < 0) return false
    return m[1] === '>=' || maj === floor[0]
  })
}

const PINNED = /^[\w./-]+:[\w.-]+@sha256:[0-9a-f]{64}$/
const SECRET = /token|secret|passw|_auth|npmrc|credential/i

/** What is wrong with the Dockerfile, as a list. */
function dockerfileProblems(dockerfile, enginesNode) {
  const problems = []
  const s = stages(dockerfile)
  if (s.length !== 2) return [`expected 2 stages (build, serve), found ${s.length}`]
  const [build, serve] = s
  for (const st of s) if (!PINNED.test(st.image)) problems.push(`${st.image} is not pinned to a version tag and a digest`)

  const node = /^node:(\d+\.\d+\.\d+)-/.exec(build.image)
  if (!node) problems.push(`the build stage is not an official node image with a full version: ${build.image}`)
  else if (!satisfies(node[1], enginesNode)) problems.push(`node ${node[1]} is outside engines.node ${enginesNode}`)
  if (!build.name) problems.push('the build stage has no name for COPY --from')
  const buildRuns = build.steps.filter((l) => /^RUN\s/i.test(l)).join('\n')
  if (!/npm ci\b[^\n]*--ignore-scripts/.test(buildRuns)) problems.push('the build stage does not run npm ci --ignore-scripts')
  if (/npm (install|i)\b/.test(buildRuns)) problems.push('the build stage runs npm install')
  if (!/(^|\s)(bash\s+)?scripts\/site-build\.sh\s+\S+\s+\S+/.test(buildRuns)) problems.push('the build stage does not run scripts/site-build.sh <source> <stage>')
  for (const step of ['npm run build', 'site:build', 'catalog:build'])
    if (buildRuns.includes(step)) problems.push(`the build stage copies a step of scripts/site-build.sh (${step})`)

  if (!/^nginx:[\d.]+-alpine@/.test(serve.image)) problems.push(`the serving stage is not nginx:alpine: ${serve.image}`)
  for (const l of serve.steps) {
    if (/^(RUN|ADD)\s/i.test(l)) problems.push(`the serving stage runs or adds something: ${l}`)
    const copy = /^COPY\s+(.*)$/i.exec(l)
    if (copy) {
      const from = /--from=(\S+)/.exec(copy[1])
      const fromBuild = from && from[1] === build.name
      const conf = /^(--chown=\S+\s+)?deploy\/nginx\.conf\s+\/etc\/nginx\/nginx\.conf$/.test(copy[1])
      if (!fromBuild && !conf) problems.push(`the serving stage copies something other than the staged tree or deploy/nginx.conf: ${l}`)
    }
  }
  const user = serve.steps.find((l) => /^USER\s/i.test(l))
  if (!user || /^USER\s+(root|0)(:|$)/i.test(user)) problems.push('the serving stage does not run as a non-root user')
  for (const l of [...build.steps, ...serve.steps])
    if (/^(ARG|ENV)\s/i.test(l) && SECRET.test(l)) problems.push(`a build argument or environment names a secret: ${l}`)
  if (/--mount=type=secret/.test(dockerfile)) problems.push('the build mounts a secret')
  if (/\.npmrc/.test(dockerfile)) problems.push('the build reads an .npmrc')
  return problems
}

/** The .gitignore patterns a .dockerignore must also exclude, in .dockerignore's own form. */
function wantedFromGitignore(gitignore) {
  return lines(gitignore)
    .filter((g) => !g.startsWith('!'))
    .map((g) => g.replace(/\/$/, ''))
    .map((g) => (g.startsWith('/') ? g.slice(1) : g.includes('/') ? g : `**/${g}`))
}

/** What a .dockerignore leaves in a local build's context that it must not, as a list. */
function dockerignoreProblems(dockerignore, gitignore) {
  const have = lines(dockerignore)
  const covered = (p) => have.some((d) => d === p || p.startsWith(`${d}/`))
  const problems = []
  for (const p of ['.git', '**/node_modules', '**/test-results', '**/.env*', ...wantedFromGitignore(gitignore)])
    if (!covered(p)) problems.push(`.dockerignore does not exclude ${p}`)
  if (have.some((d) => d.startsWith('!'))) problems.push('.dockerignore re-includes a path')
  return problems
}

/** What an export-ignore could drop that the build reads, as a list: each must be a path .dockerignore already excludes
 * from the context (so the build never sees it, from a working tree or an archive), written `/<path>/** export-ignore`. */
function exportIgnoreProblems(gitattributes, dockerignore) {
  const have = lines(dockerignore)
  const problems = []
  for (const l of lines(gitattributes)) {
    if (!/\bexport-ignore\b/.test(l)) continue
    const m = /^\/([\w./-]+)\/\*\*\s+export-ignore$/.exec(l)
    if (!m) problems.push(`export-ignore line not of the form /<path>/** export-ignore: ${l}`)
    else if (!have.includes(m[1])) problems.push(`export-ignore drops ${m[1]}, which .dockerignore does not exclude, so the build may read it`)
  }
  return problems
}

/** What is wrong with the serving config, as a list. */
function nginxProblems(conf) {
  const c = conf.replace(/#.*$/gm, '')
  const problems = []
  if (!/try_files\s+\$uri\s+\$uri\/\s+=404\s*;/.test(c)) problems.push('unknown paths are not a real 404 (try_files $uri $uri/ =404)')
  if (/try_files[^;]*index\.html/.test(c)) problems.push('a fallback to index.html answers unknown paths with a page')
  if (!/error_page\s+404\s+\/404\.html\s*;/.test(c)) problems.push("a 404 is not the site's not-found page (error_page 404 /404.html)")
  if (/^\s*user\s/m.test(c)) problems.push('a user directive (the master already runs as the image user)')
  if (!/^\s*pid\s+\/tmp\//m.test(c)) problems.push('the pid file is not under /tmp (the root filesystem is read-only)')
  for (const t of ['client_body', 'proxy', 'fastcgi', 'uwsgi', 'scgi'])
    if (!new RegExp(`${t}_temp_path\\s+/tmp/`).test(c)) problems.push(`${t}_temp_path is not under /tmp`)
  const workers = /^\s*worker_processes\s+(\S+);/m.exec(c)
  if (!workers || !/^[1-4]$/.test(workers[1])) problems.push('worker_processes is not a fixed 1 to 4 (pids_limit 64, 64 MB)')
  if (!/listen\s+80\b/.test(c)) problems.push('it does not listen on port 80 (the host compose and its healthcheck)')
  if (!/text\/markdown\s+md\s*;/.test(c)) problems.push('.md is not served as text/markdown')
  if (!/^\s*charset\s+utf-8;/m.test(c)) problems.push('no charset utf-8')
  if (!/X-Robots-Tag\s+"?noindex/.test(c)) problems.push('no X-Robots-Tag noindex (the image serves staging only)')
  return problems
}

/** Where the staged tree lands against what nginx serves, as a list: the one root nginx serves must be the folder the
 * serving stage copies the staged tree into, and not nginx:alpine's /usr/share/nginx/html, which already holds the
 * base image's index.html and 50x.html (a stray /50x.html was served from it, seen by scripts/staging-image-check.sh). */
function rootProblems(dockerfile, conf) {
  const roots = [...conf.replace(/#.*$/gm, '').matchAll(/^\s*root\s+(\S+);/gm)].map((m) => m[1])
  if (roots.length !== 1) return [`nginx.conf has ${roots.length} root directives, not 1`]
  const [root] = roots
  const problems = []
  if (root.replace(/\/$/, '') === '/usr/share/nginx/html') problems.push(`nginx serves ${root}, where the base image ships its own pages`)
  const serve = stages(dockerfile).at(-1)
  const dests = (serve?.steps ?? []).flatMap((l) => {
    const m = /^COPY\s+--from=\S+\s+\S+\s+(\S+)$/i.exec(l)
    return m ? [m[1].replace(/\/$/, '')] : []
  })
  if (dests.length !== 1 || dests[0] !== root.replace(/\/$/, ''))
    problems.push(`the staged tree is copied to ${dests.join(', ') || 'nowhere'}, nginx serves ${root}`)
  return problems
}

const enginesNode = JSON.parse(text('package.json')).engines.node

describe('the staging image: Dockerfile', () => {
  it('builds in a pinned node stage within engines.node through scripts/site-build.sh, and serves from pinned nginx:alpine as non-root', () => {
    expect(text('Dockerfile'), 'Dockerfile missing').not.toBe('')
    expect(dockerfileProblems(text('Dockerfile'), enginesNode)).toEqual([])
  })

  it('names each break it exists to catch', () => {
    const good = text('Dockerfile')
    const cases = [
      [good.replace(/scripts\/site-build\.sh/g, 'scripts/other.sh'), /does not run scripts\/site-build\.sh/],
      [good.replace(/(RUN[^\n]*scripts\/site-build\.sh[^\n]*)/, 'RUN npm run build && npm run site:build\n$1'), /copies a step of scripts\/site-build\.sh \(npm run build\)/],
      [good.replace(/--ignore-scripts/g, ''), /does not run npm ci --ignore-scripts/],
      [good.replace(/@sha256:[0-9a-f]{64}/, ''), /is not pinned/],
      [good.replace(/^FROM node:\d+\.\d+\.\d+/m, 'FROM node:18.20.0'), /outside engines\.node/],
      [good.replace(/^USER \d+:\d+$/m, 'USER root'), /non-root/],
      [good.replace(/^USER \d+:\d+$/m, ''), /non-root/],
      [good.replace(/^(FROM nginx[^\n]*\n)/m, '$1COPY . /usr/share/nginx/html\n'), /copies something other/],
      [good.replace(/^(FROM nginx[^\n]*\n)/m, '$1RUN apk add nodejs\n'), /runs or adds something/],
      [good.replace(/^(FROM node[^\n]*\n)/m, '$1ARG NPM_TOKEN\n'), /names a secret/],
      [`${good}\nFROM busybox:1.37.0@sha256:${'0'.repeat(64)}\n`, /expected 2 stages/],
    ]
    for (const [broken, problem] of cases) {
      expect(broken, `mutation did not change the Dockerfile for ${problem}`).not.toBe(good)
      expect(dockerfileProblems(broken, enginesNode).join('\n')).toMatch(problem)
    }
  })

  it('reads engines.node as npm does for the forms package.json uses', () => {
    expect(satisfies('22.24.0', '^20.19.0 || >=22.12.0')).toBe(true)
    expect(satisfies('20.19.2', '^20.19.0 || >=22.12.0')).toBe(true)
    expect(satisfies('20.18.9', '^20.19.0 || >=22.12.0')).toBe(false)
    expect(satisfies('21.9.0', '^20.19.0 || >=22.12.0')).toBe(false)
    expect(satisfies('22.11.0', '^20.19.0 || >=22.12.0')).toBe(false)
  })
})

describe('the staging image: build context and archive', () => {
  it('.dockerignore keeps .git, node_modules, test results, env files and every .gitignore path out of the context', () => {
    expect(text('.dockerignore'), '.dockerignore missing').not.toBe('')
    expect(wantedFromGitignore(text('.gitignore')).length).toBeGreaterThan(5)
    expect(dockerignoreProblems(text('.dockerignore'), text('.gitignore'))).toEqual([])
  })

  it('.dockerignore: a missing exclusion or a re-include is named', () => {
    const good = text('.dockerignore')
    const drop = (line) => good.split('\n').filter((l) => l.trim() !== line).join('\n')
    expect(dockerignoreProblems(drop('**/node_modules'), text('.gitignore')).join('\n')).toMatch(/does not exclude \*\*\/node_modules/)
    expect(dockerignoreProblems(drop('**/.env*'), text('.gitignore')).join('\n')).toMatch(/does not exclude \*\*\/\.env\*/)
    expect(dockerignoreProblems(drop('**/test-results'), text('.gitignore')).join('\n')).toMatch(/does not exclude \*\*\/test-results/)
    expect(dockerignoreProblems(`${good}\n!.env.example\n`, text('.gitignore')).join('\n')).toMatch(/re-includes/)
  })

  it('.gitattributes export-ignores only paths the build context already excludes', () => {
    const attrs = text('.gitattributes')
    expect(lines(attrs).filter((l) => /export-ignore/.test(l)).length, 'no export-ignore line').toBeGreaterThan(0)
    expect(exportIgnoreProblems(attrs, text('.dockerignore'))).toEqual([])
    expect(exportIgnoreProblems('/src/** export-ignore\n', text('.dockerignore')).join('\n')).toMatch(/drops src/)
    expect(exportIgnoreProblems('plan export-ignore\n', text('.dockerignore')).join('\n')).toMatch(/not of the form/)
  })
})

describe('the staging image: deploy/nginx.conf', () => {
  it('serves the staged tree read-only and non-root, unknown paths a real 404 with the not-found page, text with utf-8, noindex', () => {
    expect(text('deploy/nginx.conf'), 'deploy/nginx.conf missing').not.toBe('')
    expect(nginxProblems(text('deploy/nginx.conf'))).toEqual([])
  })

  it('names each break it exists to catch', () => {
    const good = text('deploy/nginx.conf')
    const cases = [
      [good.replace(/=404;/, '/index.html;'), /not a real 404/],
      [good.replace(/^(\s*)pid\s+\/tmp\//m, '$1pid /run/'), /pid file/],
      [good.replace(/client_body_temp_path\s+\/tmp\//, 'client_body_temp_path /var/cache/nginx/'), /client_body_temp_path/],
      [good.replace(/worker_processes\s+\S+;/, 'worker_processes auto;'), /worker_processes/],
      [good.replace(/^(\s*)pid /m, '$1user nginx;\n$1pid '), /user directive/],
      [good.replace(/X-Robots-Tag/g, 'X-Other'), /noindex/],
      [good.replace(/error_page\s+404[^;]*;/, ''), /not-found page/],
    ]
    for (const [broken, problem] of cases) {
      expect(broken, `mutation did not change nginx.conf for ${problem}`).not.toBe(good)
      expect(nginxProblems(broken).join('\n')).toMatch(problem)
    }
  })

  it("serves exactly the folder the staged tree is copied to, never the base image's html folder", () => {
    const dockerfile = text('Dockerfile')
    const conf = text('deploy/nginx.conf')
    expect(rootProblems(dockerfile, conf)).toEqual([])
    const root = /^\s*root\s+(\S+);/m.exec(conf)[1]
    const swap = (s) => s.split(root).join('/usr/share/nginx/html')
    expect(rootProblems(swap(dockerfile), swap(conf)).join('\n')).toMatch(/where the base image ships its own pages/)
    expect(rootProblems(dockerfile, conf.replace(`root ${root};`, 'root /srv/elsewhere;')).join('\n')).toMatch(/copied to .*, nginx serves \/srv\/elsewhere/)
    expect(rootProblems(dockerfile, `${conf}\nroot /x;\n`).join('\n')).toMatch(/2 root directives/)
  })
})
