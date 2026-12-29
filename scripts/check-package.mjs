#!/usr/bin/env node
// check-package.mjs [--keep <dir>]: packs the library as npm would publish it, installs the tarball in an empty project
// outside this repository, and checks what a reader and an app get. Run after `npm run build`.
//
//   - no test, fixture, catalogue, test-setup or meta.json file, no second copy of a file, and no more than LIMIT files and bytes
//   - every export resolves to a shipped file, and nothing inside dist or src can be imported by path
//   - every entry point loads in Node or is a client module of one that does, and type-checks with skipLibCheck off
//   - every source a source map names is shipped, and so is every file index.json names; each component's agent-docs file resolves
//   - `npx brickyard theme` writes a stylesheet
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
// The agreed ceiling, just above the package it was last set for. Raise it in the change that needs it, with the reason.
// Set at 1,743 files and 5.91 MB: FilterBar, ChangeSet, ActivityTrail, RunView, AccessGrant and Form's schema added
// about 115 files and 0.45 MB of source, types, maps and docs.
const LIMIT = { files: 1780, bytes: 6_000_000 }
/** Type errors in a dependency's own declarations are not the package's: only lines that name it, or the check, count. */
const OURS = /@munero|check\.ts/

const problems = []
const at = process.argv.indexOf('--keep')
const work = at === -1 ? fs.mkdtempSync(path.join(os.tmpdir(), 'brickyard-package-')) : path.resolve(process.argv[at + 1])
fs.mkdirSync(work, { recursive: true })
const run = (command, args, cwd = work) => spawnSync(command, args, { cwd, encoding: 'utf8' })
const must = (r, what) => {
  if (r.status !== 0) throw new Error(`${what} failed (exit ${r.status}): ${(r.stderr || r.stdout).slice(-1500)}`)
  return r.stdout
}

const [pack] = JSON.parse(must(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', work], root), 'npm pack'))
const files = new Set(pack.files.map((f) => f.path))
const stray = [...files].filter((f) => /\.test\.|\.catalogue\.|(^|\/)meta\.json$|(^|\/)(test|fixtures|__snapshots__)\//.test(f))
if (stray.length) problems.push(`${stray.length} files for working on the library are shipped: ${stray.slice(0, 5).join(', ')}`)
if (pack.entryCount > LIMIT.files) problems.push(`${pack.entryCount} files, over the limit of ${LIMIT.files}`)
if (pack.unpackedSize > LIMIT.bytes) problems.push(`${pack.unpackedSize} bytes unpacked, over the limit of ${LIMIT.bytes}`)

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8')).packages
const version = (name) => `${name}@${lock[`node_modules/${name}`].version}`
fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'package-check', private: true, type: 'module' }))
const dev = ['react', 'react-dom', 'typescript', '@types/react', '@types/react-dom', 'eslint', 'vitest', '@types/node', '@testing-library/user-event', '@testing-library/dom'].map(version)
// Every package is named, so npm resolves no peers: npm 10 crashes on Vitest's optional ones (check-consumer-lock.mjs).
must(run('npm', ['install', '--legacy-peer-deps', '--no-audit', '--no-fund', '--prefer-offline', '--ignore-scripts', path.join(work, pack.filename), ...dev]), 'npm install')

const installed = path.join(work, 'node_modules', manifest.name)
/** Files over 10 KB with the same contents: one of them is not needed. */
const seen = new Map()
for (const f of files) {
  const data = fs.readFileSync(path.join(installed, f))
  if (data.length < 10_000) continue
  const key = createHash('sha256').update(data).digest('hex')
  if (seen.has(key)) problems.push(`${f} is a second copy of ${seen.get(key)}`)
  else seen.set(key, f)
}
const entries = [...files].map((f) => /^dist\/([\w-]+)\.js$/.exec(f)?.[1]).filter((e) => e && e !== 'index')
for (const e of entries) if (!files.has(`dist/types/${e}/index.d.ts`)) problems.push(`${manifest.name}/${e} has no types`)
for (const target of Object.values(manifest.exports).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v ?? {})))) {
  if (!target.includes('*') && !files.has(target.slice(2))) problems.push(`the export ${target} is not shipped`)
}

// test-kit and component-index import Vitest, which cannot load outside a test run: their types are checked below.
fs.writeFileSync(
  path.join(work, 'load.mjs'),
  `const out = {}
out['(root)'] = await import('${manifest.name}').then((m) => Object.keys(m).length, (error) => String(error).split('\\n')[0])
for (const e of ${JSON.stringify(entries.filter((e) => e !== 'test-kit' && e !== 'component-index'))}) {
  try { out[e] = Object.keys(await import('${manifest.name}/' + e)).length } catch (error) { out[e] = String(error).split('\\n')[0] }
}
for (const inner of ['modules/internal/dev', 'modules/Button/Button', 'dist/Button', 'src/Button/Button']) {
  try { await import('${manifest.name}/' + inner); out[inner] = 'can be imported' } catch { /* what exports is for */ }
}
console.log(JSON.stringify(out))`,
)
// A component file imports its stylesheet, which a bundler reads and Node does not.
fs.writeFileSync(path.join(work, 'css-loader.mjs'), `export const load = (url, context, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context))`)
fs.writeFileSync(path.join(work, 'css-register.mjs'), `import { register } from 'node:module'\nregister('./css-loader.mjs', import.meta.url)`)
const loaded = JSON.parse(must(run(process.execPath, ['--no-warnings', '--import', './css-register.mjs', 'load.mjs']), 'loading the entry points'))
for (const [e, n] of Object.entries(loaded)) if (typeof n === 'string') problems.push(`${manifest.name}/${e}: ${n}`)

const all = [manifest.name, `${manifest.name}/visual-audit`, ...entries.map((e) => `${manifest.name}/${e}`)]
fs.writeFileSync(path.join(work, 'check.ts'), all.map((s, i) => `import * as m${i} from '${s}'\nexport const k${i}: string[] = Object.keys(m${i})`).join('\n'))
fs.writeFileSync(path.join(work, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'es2022', lib: ['ES2023', 'DOM', 'DOM.Iterable'], module: 'esnext', moduleResolution: 'bundler', strict: true, noEmit: true, jsx: 'react-jsx', skipLibCheck: false, types: ['node'] }, files: ['check.ts'] }))
const typeErrors = run(path.join(work, 'node_modules/.bin/tsc'), ['-p', '.']).stdout.split('\n').filter((l) => /error TS/.test(l) && OURS.test(l))
if (typeErrors.length) problems.push(`${typeErrors.length} type errors, first: ${typeErrors[0]}`)

let maps = 0
for (const f of files) {
  if (!f.endsWith('.map')) continue
  maps++
  const map = JSON.parse(fs.readFileSync(path.join(installed, f), 'utf8'))
  const lost = map.sources.filter((s, i) => !map.sourcesContent?.[i] && !files.has(path.posix.join(path.posix.dirname(f), map.sourceRoot ?? '', s)))
  if (lost.length) problems.push(`${f} names ${lost[0]}, which is not shipped`)
}
const index = fs.readFileSync(path.join(installed, 'index.json'), 'utf8')
// The file an agent reads for each component is there, and an app reaches it by the package's name.
const fromApp = createRequire(path.join(work, 'package.json'))
for (const { name } of JSON.parse(index).components) {
  try {
    fs.accessSync(fromApp.resolve(`${manifest.name}/agent-docs/${name}.md`))
  } catch {
    problems.push(`${manifest.name}/agent-docs/${name}.md does not resolve to a file`)
  }
}
for (const [, f] of index.matchAll(/"(src\/[\w./-]+)"/g)) if (!files.has(f)) problems.push(`index.json names ${f}, which is not shipped`)

// A theme needs an id of its own; the rest of a shipped theme passes its own checks.
const tokens = JSON.parse(fs.readFileSync(path.join(installed, 'themes/munero.tokens.json'), 'utf8'))
tokens.$extensions.brickyard.id = 'package-check'
fs.writeFileSync(path.join(work, 'own.tokens.json'), JSON.stringify(tokens))
const theme = run('npx', ['--no-install', 'brickyard', 'theme', 'own.tokens.json', 'theme.css'])
if (theme.status !== 0 || !fs.existsSync(path.join(work, 'theme.css'))) problems.push(`npx brickyard theme: exit ${theme.status} ${(theme.stderr || theme.stdout).slice(0, 300)}`)

if (at === -1) fs.rmSync(work, { recursive: true, force: true })
if (problems.length) {
  console.error([...new Set(problems)].slice(0, 30).join('\n'))
  process.exit(1)
}
console.log(`package: ${pack.entryCount} files, ${pack.unpackedSize} bytes unpacked, ${pack.size} packed; ${all.length} entry points load and type-check, ${maps} source maps reach their source, brickyard theme runs`)
