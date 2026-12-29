#!/usr/bin/env node
// check-next.mjs [--keep <dir>]: builds a Next.js App Router app (tests/next) with the packed package. Its page is a
// server component that renders every component but those in NEEDS_THE_BROWSER, which its client file renders. Run after
// `npm run build`.
//
// A build that passes is not enough: a component whose stylesheet was lost still builds, and a server component that
// reads a plain value from a client module gets nothing in its place, with no error. So the written page is read too:
//   - every component of index.json is rendered, by the page or, when it is in NEEDS_THE_BROWSER, by client.tsx
//   - every Brickyard class on the page has a rule in the app's stylesheets
//   - the values the page prints are there, and Card's section is outside its body
//   - a page that imports from the root entry sends no more than one that imports from the components' own
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

const root = path.resolve(import.meta.dirname, '..')
const NEXT = '16.5.3'
/** These take a function that runs in the browser, which a server component cannot send; each with the prop. */
const NEEDS_THE_BROWSER = {
  CommandPalette: 'onAction',
  FilterBar: 'its children, a function of the filters set',
  SaveBar: 'onDiscard',
  Table: 'rowKey and each column’s cell',
  Toast: 'toasts, which createToasts() makes in the browser',
  TypedConfirm: 'onConfirm, onCancel',
  WidgetGrid: 'registry, whose widgets have a render function',
}

const at = process.argv.indexOf('--keep')
const work = at === -1 ? fs.mkdtempSync(path.join(os.tmpdir(), 'brickyard-next-')) : path.resolve(process.argv[at + 1])
fs.mkdirSync(work, { recursive: true })
const run = (command, args, cwd = work) => {
  const r = spawnSync(command, args, { cwd, encoding: 'utf8', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } })
  if (r.status !== 0) {
    console.error(`${command} ${args.slice(0, 2).join(' ')} failed (exit ${r.status})\n${(r.stdout + r.stderr).slice(-3000)}`)
    process.exit(1)
  }
  return r.stdout
}

const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8')).packages
const version = (name) => `${name}@${lock[`node_modules/${name}`].version}`
const [pack] = JSON.parse(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', work], root))
fs.cpSync(path.join(root, 'tests/next/app'), path.join(work, 'app'), { recursive: true })
fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'next-check', private: true }))
run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline', path.join(work, pack.filename), `next@${NEXT}`, ...['react', 'react-dom', 'typescript', '@types/react', '@types/node'].map(version)])
run('npx', ['--no-install', 'next', 'build'])

const problems = []
// The number of themes the pages print: one token file each.
const THEMES = fs.readdirSync(path.join(root, 'themes')).filter((f) => f.endsWith('.tokens.json')).length
if (THEMES === 0) problems.push('no theme found in themes/')
/** The components a file imports from their own entry and renders: an import alone does not count. */
function rendered(...names) {
  const found = new Set()
  for (const name of names) {
    const text = fs.readFileSync(path.join(work, 'app', name), 'utf8')
    for (const [, list, entry] of text.matchAll(/^import \{([^}]*)\} from '@munero\/brickyard\/(\w+)'$/gm)) {
      if (list.split(',').some((n) => new RegExp(`<${n.trim()}[\\s/>]`).test(text))) found.add(entry)
    }
  }
  return found
}
const onServer = rendered('page.tsx', 'entry/page.tsx')
const inBrowser = rendered('client.tsx')
const { components } = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'))
for (const { name } of components) {
  if (name in NEEDS_THE_BROWSER) {
    if (onServer.has(name)) problems.push(`${name} is rendered by the server page, so it does not belong in NEEDS_THE_BROWSER`)
    else if (!inBrowser.has(name)) problems.push(`${name} is not rendered in tests/next/app/client.tsx`)
  } else if (!onServer.has(name)) problems.push(`${name} is not rendered in tests/next/app/page.tsx and is not in NEEDS_THE_BROWSER`)
}

const html = fs.readFileSync(path.join(work, '.next/server/app/index.html'), 'utf8')
const markup = html.replace(/<script[\s\S]*?<\/script>/g, '')
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]))
const css = walk(path.join(work, '.next/static')).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const classes = new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap(([, value]) => value.split(/\s+/)).filter((c) => c.startsWith('by-')))
const source = walk(path.join(root, 'dist/assets')).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const styled = (text, c) => new RegExp(`\\.${c}(?![\\w-])`).test(text)
for (const c of classes) if (styled(source, c) && !styled(css, c)) problems.push(`the class ${c} is on the page and has no rule in the app's stylesheets`)
if (classes.size < 100) problems.push(`only ${classes.size} Brickyard classes on the page: the components did not render`)

const values = /data-testid="home\.values"[^>]*>([\s\S]*?)<\/p>/.exec(markup)?.[1].replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim()
if (!new RegExp(`^${THEMES} munero Not available: \\S.* compact$`).test(values ?? '')) problems.push(`the plain values a server component reads came out as "${values}"`)
const body = /data-testid="home\.order\.body"[^>]*>([\s\S]*?)<\/div>/.exec(markup)?.[1]
if (body === undefined || body.includes('Section') || !markup.includes('data-testid="home.order.section"')) problems.push('Card did not take its CardSection out of its body')

/** The JavaScript a built page asks for, gzipped. */
const weight = (name) => {
  const text = fs.readFileSync(path.join(work, `.next/server/app/${name}.html`), 'utf8')
  if (!new RegExp(`data-testid="weight\\.button"[^>]*>(?:(?!</button>)[\\s\\S])*?\\b${THEMES}(<!-- -->)? themes`).test(text)) problems.push(`the ${name} page did not print the number of themes`)
  return [...new Set([...text.matchAll(/\/_next\/(static\/[\w./~-]+\.js)/g)].map(([, f]) => f))].reduce((sum, f) => sum + zlib.gzipSync(fs.readFileSync(path.join(work, '.next', f)), { level: 9 }).length, 0)
}
const [own, whole] = [weight('entry'), weight('root')]
if (own < 50_000 || whole > own * 1.01) problems.push(`a page that imports from the root entry sends ${whole} bytes of JavaScript, and ${own} from the components' own entries`)

if (at === -1) fs.rmSync(work, { recursive: true, force: true })
if (problems.length) {
  console.error(problems.slice(0, 40).join('\n'))
  process.exit(1)
}
console.log(`next ${NEXT}: ${components.length - Object.keys(NEEDS_THE_BROWSER).length} components render from a server component and ${Object.keys(NEEDS_THE_BROWSER).length} from a client one, ${classes.size} classes styled; ${whole} bytes of JavaScript from the root entry, ${own} from the components' own`)
