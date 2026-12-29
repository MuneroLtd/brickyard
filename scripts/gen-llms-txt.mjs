#!/usr/bin/env node
// gen-llms-txt.mjs [--root <dir>] [--check]: writes llms.txt, Brickyard's entry point for AI agents in llmstxt.org's
// format (https://llmstxt.org: an H1, a summary blockquote, a Base URL line, notes, then H2 lists of links), served at
// https://brickyard.munero.co.uk/llms.txt and shipped in the package. It is generated, so it cannot drift: the name,
// summary and version from package.json; the component list and the testing rules from index.json (conventions); the
// lint rules from the plugin's source (src/eslint); the testing pages it links from docs/OVERVIEW.md's AI-native
// testability section; the docs from scripts/doc-sources.mjs.
//
// siteFiles() is the one emitter of every file the site serves for agents and crawlers, which the site's build
// (apps/site/vite.config.ts) writes beside its pages: llms.txt; components.md, every component in one line; the testing
// pages (testing.md, testing/*.md); each
// component's and each doc's markdown twin at <route>index.md (llmstxt.org: a page's markdown at its URL plus .md, and
// index.md for a URL with no file name), from src/<Name>/README.md and the doc's source markdown, links rewritten to
// twins; sitemap.xml (every route); and robots.txt. npm run llms rewrites llms.txt, after npm run index.
//
// --check (npm run llms:check) fails when the committed llms.txt is stale; --check --built (npm run llms:check:built,
// after the site and catalogue builds) also when a file of the built apps/site/dist is missing or stale, when the JSON
// Schema index.json names as its $schema has no current copy in the built site, and, naming the route, when a built
// page is missing from sitemap.xml or llms.txt, does not link its markdown twin or /llms.txt, or a sitemap entry has no
// page, or the search index (search.json) is missing, does not parse, leaves out a component or doc, or points at a
// page the build does not have. npm run check runs both.
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { CHANGELOG_SOURCE, DOC_SOURCES, GUIDE_SOURCES } from './doc-sources.mjs'
import { isMain } from './is-main.mjs'

export const BASE_URL = 'https://brickyard.munero.co.uk/'
const SECTION = 'AI-native testability'
/** What the component list says before a summary; a stable component needs no word. */
const STATUS_NOTE = { stable: '', experimental: 'Experimental: it may change in any release. ', deprecated: 'Deprecated. ' }

/** The doc whose AI-native testability section the testing pages are cut from. */
const OVERVIEW = 'docs/OVERVIEW.md'

/** The overview's top-level bullets that get a page of their own: the bullet's bold lead, the page and its link note. */
const TOPICS = [
  { lead: 'Machine-readable map', file: 'testing/machine-readable-map.md', title: 'Machine-readable map', note: 'what index.json records per component, and how `measured` is taken from the catalogue states' },
  { lead: 'Stable test IDs', file: 'testing/test-ids.md', title: 'Test IDs', note: 'the `<area>.<component>.<element>` scheme, parts derived from one `testId`, list items with `data-key`' },
  { lead: 'State is visible to tests', file: 'testing/state.md', title: 'Visible state: data-state', note: 'the `data-state` values and their precedence; after an action wait for the StatusLine, Progress, StepList, SaveBar, FileField, CopyButton, ChangeSet or RunView that reports it to be `success`, and for a list to stop loading, never for a timeout' },
  { lead: 'Deterministic rendering for tests', file: 'testing/test-mode.md', title: 'Test mode', note: '`data-test-mode` and `<BrickyardProvider testMode>`: no animation, and `useBrickyard()`’s time and seed fixed; the init script that sets it' },
  { lead: 'Lint (', file: 'testing/eslint.md', title: 'ESLint plugin: @munero/brickyard/eslint', note: 'the rules, their options, `configs.recommended` and `configs.strict`, and what ESLint cannot see' },
  { lead: 'Test kit (', file: 'testing/test-kit.md', title: 'Test kit: @munero/brickyard/test-kit', note: '`setupUser` and `installTestKit` for Vitest: a test that ends or times out stops its user' },
  { lead: 'What the Node-side subpaths run inside', file: 'testing/dev-dependencies.md', title: 'What the lint plugin, test kit and component index need', note: 'the devDependencies and version floors each Node-side subpath checks when it loads' },
]

const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8')

/** The AI-native testability section of the overview: its body (heading line dropped) and its top-level bullets. */
function testability(overview) {
  const lines = overview.split('\n')
  const start = lines.findIndex((l) => l.startsWith(`## ${SECTION}`))
  if (start < 0) throw new Error(`${OVERVIEW} has no "## ${SECTION}" section (llms.txt links its pages)`)
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '))
  const body = lines.slice(start + 1, end < 0 ? undefined : end)
  const bullets = []
  for (const line of body) {
    if (line.startsWith('- ')) bullets.push([line])
    else if (bullets.length && (line === '' || line.startsWith('  '))) bullets.at(-1).push(line)
    else if (line.trim()) bullets.length && bullets.at(-1).push(line)
  }
  return {
    body: body.join('\n').trim(),
    // Each bullet as its own markdown: the "- " and the two-space continuation indent removed.
    bullets: bullets.map((b) => b.map((l, i) => (i === 0 ? l.slice(2) : l.replace(/^ {2}/, ''))).join('\n').trim()),
  }
}

/** The lint plugin's rules (src/eslint/index.ts) with the description each rule's meta.docs gives. */
function lintRules(root) {
  const index = read(root, 'src/eslint/index.ts')
  const map = /const rules: \w+ = \{([^}]*)\}/.exec(index)
  if (!map) throw new Error('src/eslint/index.ts: no "const rules = { ... }" map to read the rule names from')
  const rules = [...map[1].matchAll(/'([a-z-]+)':\s*(\w+)/g)].map(([, name, ident]) => {
    const from = new RegExp(`import \\{[^}]*\\b${ident}\\b[^}]*\\} from '\\./(\\w+)'`).exec(index)
    if (!from) throw new Error(`src/eslint/index.ts: rule ${name} (${ident}) is not imported from a file beside it`)
    const description = /description:\s*'((?:[^'\\]|\\.)*)'/.exec(read(root, `src/eslint/${from[1]}.ts`))
    if (!description) throw new Error(`src/eslint/${from[1]}.ts: rule ${name} has no meta.docs.description`)
    return { name, description: description[1].replace(/\\'/g, "'") }
  })
  if (!rules.length) throw new Error('src/eslint/index.ts: the rules map names no rule')
  return rules
}

/** Every component in one line, as markdown; `file` says where each one's own file is, from the list. */
export function componentList(index, file) {
  const line = (c) => `- ${c.name}: ${c.status === 'stable' ? '' : `${c.status === 'experimental' ? 'Experimental' : 'Deprecated'}. `}${c.summary}`
  return ['# Brickyard components', '', `Before you use one, read its file: \`${file}\`. Import it from \`${index.name}/<Name>\`.`, '', ...index.components.map(line), ''].join('\n')
}

/** The first n sentences of a convention (a full stop, a space, then a capital). */
const sentences = (text, n) => text.split(/(?<=\.) (?=[A-Z])/).slice(0, n).join(' ')

/** A page's markdown twin, by its route: the llmstxt.org rule for a URL with no file name ("/docs/x/" → "/docs/x/index.md"). */
export const TWIN_FILE = 'index.md'
export const twinOf = (route) => `${route}${TWIN_FILE}`

/** A component's route, from its index.json name (routes.tsx slug()). */
export const componentRoute = (name) => `/components/${name.toLowerCase()}/`

/**
 * The site's pages that have no markdown source of their own, as apps/site/src/routes.tsx serves them; llms.txt links
 * their HTML. The built-site check fails when the build has a page this list, the components and the docs leave out.
 */
const PAGES = [
  { path: '/', title: 'Home', note: 'what Brickyard is, the latest release and where to start' },
  { path: '/components/', title: 'Components', note: 'every component, grouped by what it is for' },
  { path: '/examples/', title: 'Examples', note: 'whole screens made of the components, live' },
  { path: '/examples/dashboard/', title: 'Example: Dashboard', note: 'widgets that the reader can add, move and resize' },
  { path: '/examples/agent/', title: 'Example: Agent control', note: 'an agent asks for access, proposes changes and makes the approved ones' },
  { path: '/examples/app/', title: 'Example: App page', note: 'a project page in AppShell, with AppBar and AppNav' },
  { path: '/examples/publication/', title: 'Example: Publication', note: 'the front page of a magazine' },
  { path: '/docs/', title: 'Docs', note: 'every doc, with a line on what each covers' },
  { path: '/accessibility/', title: 'Accessibility', note: 'what was tested in this version, the contrast of each theme and the known gaps' },
  { path: CHANGELOG_SOURCE.path, title: CHANGELOG_SOURCE.label, note: 'what changed in every release, newest first' },
]

/** Each line of a markdown text with whether it is inside a fenced code block (the fence lines count as inside). */
function fenced(text) {
  let fence = null
  return text.split('\n').map((line) => {
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (fence === null && open) {
      fence = open[1]
      return { line, code: true }
    }
    if (fence !== null) {
      if (line.trim().startsWith(fence[0].repeat(fence.length)) && line.trim().replace(new RegExp(`^\\${fence[0]}+`), '') === '') fence = null
      return { line, code: true }
    }
    return { line, code: false }
  })
}

/**
 * A markdown file's links rewritten for its twin: a link to a doc or a component's README goes to that page's twin, one
 * to CHANGELOG.md to the changelog page, and a web link or an anchor stays.
 * Code blocks and code spans are left as written. A link to any other file throws, naming the file and the link.
 */
function rewriteLinks(text, from, readmes) {
  const docs = new Map([...GUIDE_SOURCES, ...DOC_SOURCES].map((d) => [d.file, d]))
  /** The twin's URL for a link written in `from`. */
  const target = (url) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('#')) return url
    const hashAt = url.indexOf('#')
    const file = hashAt < 0 ? url : url.slice(0, hashAt)
    const hash = hashAt < 0 ? '' : url.slice(hashAt)
    if (file.startsWith('/')) throw new Error(`${from}: the link ${url} is a site path: link to the markdown file instead`)
    const to = path.posix.normalize(path.posix.join(path.posix.dirname(from), file))
    const doc = docs.get(to)
    if (doc) return `${BASE_URL}${twinOf(doc.path).slice(1)}${hash}`
    if (to === CHANGELOG_SOURCE.file) return `${BASE_URL}${CHANGELOG_SOURCE.path.slice(1)}${hash}`
    const component = readmes.get(to)
    if (component) return `${BASE_URL}${twinOf(componentRoute(component)).slice(1)}`
    throw new Error(`${from}: the link ${url} goes to ${to}, which is not a page on the site`)
  }
  const inline = /(!?)\[((?:[^[\]]|\[[^\]]*\])*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g
  return fenced(text)
    .map(({ line, code }) => {
      if (code) return line
      const definition = /^( {0,3}\[[^\]]+\]:\s*)(\S+)(.*)$/.exec(line)
      if (definition) {
        return `${definition[1]}${target(definition[2])}${definition[3]}`
      }
      // Code spans (a run of backticks to the same run) are kept as written; the text between them is rewritten.
      return line
        .split(/(`+[^`]*`+)/)
        .map((part, i) =>
          i % 2 ? part : part.replace(inline, (_, bang, words, url, title) => `${bang}[${words}](${target(url)}${title})`),
        )
        .join('')
    })
    .join('\n')
}

/** The markdown twins, by path under the site root: each component's from its README, each doc's from its source. */
function twins(root, index) {
  const readmes = new Map(index.components.map((c) => [c.readme ?? `src/${c.name}/README.md`, c.name]))
  const files = {}
  for (const [readme, name] of readmes) {
    const route = componentRoute(name)
    files[twinOf(route).slice(1)] = `${rewriteLinks(read(root, readme), readme, readmes).trim()}\n`
  }
  for (const d of [...GUIDE_SOURCES, ...DOC_SOURCES]) {
    files[twinOf(d.path).slice(1)] = `${rewriteLinks(read(root, d.file), d.file, readmes).trim()}\n`
  }
  return files
}

/** Every route of the site, as absolute URLs: the pages, each component, each doc, and the catalogue. */
function siteUrls(index) {
  const routes = [...PAGES.map((p) => p.path), ...GUIDE_SOURCES.map((d) => d.path), ...index.components.map((c) => componentRoute(c.name)), ...DOC_SOURCES.map((d) => d.path), '/catalogue/']
  return routes.map((r) => `${BASE_URL}${r.slice(1)}`)
}

const xml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * sitemap.xml (sitemaps.org 0.9): every route as an absolute URL, nothing else. No lastmod: Google uses it only when it
 * is "consistently and verifiably accurate", and a page here has no date of its own; priority and changefreq are
 * ignored (developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap, read 18/12/26).
 */
function sitemap(index) {
  const urls = siteUrls(index).map((u) => `  <url><loc>${xml(u)}</loc></url>`)
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n')
}

/**
 * robots.txt: every page may be crawled, and the sitemap is named. The same file is served wherever the built tree is,
 * so it blocks nothing: a copy that must stay out of search sends X-Robots-Tag: noindex instead, and a crawler a
 * robots.txt rule keeps out never sees that header, so the page could still be listed
 * (developers.google.com/search/docs/crawling-indexing/block-indexing, read 18/12/26).
 */
const robots = () => ['User-agent: *', 'Allow: /', '', `Sitemap: ${BASE_URL}sitemap.xml`, ''].join('\n')

/**
 * Every file the site serves for agents and crawlers, by path under the site root: llms.txt, the testing pages, each
 * component's and doc's markdown twin, sitemap.xml and robots.txt.
 * @param {string} root the Brickyard checkout (package.json, index.json, docs/OVERVIEW.md, src/eslint)
 */
export function siteFiles(root) {
  const pkg = JSON.parse(read(root, 'package.json'))
  const index = JSON.parse(read(root, 'index.json'))
  if (index.version !== pkg.version) {
    throw new Error(`index.json is at ${index.version} but package.json at ${pkg.version}: run npm run index first`)
  }
  const { body, bullets } = testability(read(root, OVERVIEW))
  const rules = lintRules(root)
  const c = index.conventions
  const release = `${pkg.name} ${pkg.version}`
  const from = `> From Brickyard's overview, ${SECTION} (${release}). The whole section: [testing.md](${BASE_URL}testing.md).`

  const files = { 'testing.md': [`# ${SECTION}`, '', `> From Brickyard's overview (${release}).`, '', body, ''].join('\n') }
  for (const t of TOPICS) {
    const bullet = bullets.find((b) => b.startsWith(`**${t.lead}`))
    if (!bullet) throw new Error(`${OVERVIEW} → ${SECTION} has no bullet starting "**${t.lead}" (llms.txt links it as ${t.file})`)
    files[t.file] = [`# ${t.title}`, '', from, '', bullet, ''].join('\n')
  }

  const L = []
  L.push('# Brickyard', '')
  L.push(`> ${pkg.description} ${release}: ${index.components.length} components, each publishing its props, states, test-ID parts, roles and example Playwright steps in a machine-readable index, so an agent can build with, test and drive an app made from them.`, '')
  L.push(`Base URL: ${BASE_URL}`, '')
  L.push(`The same file ships in the package as \`${pkg.name}/llms.txt\`.`, '')
  L.push('### Testing an app built on Brickyard', '')
  L.push(`- **Locate.** ${c.locate}`)
  L.push(`- **Test IDs.** ${sentences(c.testIds, 3)}`)
  L.push(`- **Wait on state.** ${c.state}`)
  L.push(`- **Test mode.** ${c.testMode} The catalogue turns it on with \`?test\` in its address (catalogue/?test); an app gives its test runs the same switch by reading \`?test\` before it renders and passing \`testMode\` to the provider.`)
  L.push(`- **Users in Vitest.** ${c.testKit}`)
  L.push(`- **Lint.** \`${pkg.name}/eslint\` (\`configs.recommended\` or \`configs.strict\`): ${rules.map((r) => `\`brickyard/${r.name}\`: ${r.description}`).join(' ')}`)
  L.push('')
  L.push('### Components', '')
  L.push(`- **Choose.** \`node_modules/${pkg.name}/agent-docs/components.md\` has every component in one line.`)
  L.push(`- **Read one before you use it.** \`node_modules/${pkg.name}/agent-docs/<Name>.md\`: what it is for, an example that type-checks, its props, test IDs, states and common mistakes, for the version installed. Each is under 8 KB and is exported as \`${pkg.name}/agent-docs/<Name>.md\`.`)
  L.push(`- **Import** each from \`${pkg.name}/<Name>\`.`)
  L.push(`- **Do not load index.json whole.** It is for tools and is about ${Math.round(Buffer.byteLength(read(root, 'index.json')) / 1e5) * 100} KB.`)
  L.push('')
  L.push('## Component index', '')
  L.push(`- [Component list](components.md): every component in one line.`)
  L.push(`- [index.json, ${release}](components/index.json): for tools. ${index.description} The release it describes is its \`version\`; the same file ships in the package as \`${pkg.name}/index.json\`.`)
  L.push('- [Component catalogue](catalogue/): every component in every state, light and dark, with copyable usage, Playwright steps and each component\'s test-ID table.')
  L.push('- [Catalogue in test mode](catalogue/?test): the catalogue with `?test`: no animation, a fixed clock and seed, as a Playwright run sees it. It draws a component as it comes near the window; add `&filter=Button` for one component.')
  L.push('')
  L.push('## Components', '')
  for (const x of index.components) L.push(`- [${x.name}](${twinOf(componentRoute(x.name)).slice(1)}): ${STATUS_NOTE[x.status]}${x.summary} Also called: ${x.aliases.join(', ')}.`)
  L.push('')
  L.push('## Guides', '')
  for (const d of GUIDE_SOURCES) L.push(`- [${d.label}](${twinOf(d.path).slice(1)}): ${d.about}`)
  L.push('')
  L.push('## Docs', '')
  for (const d of DOC_SOURCES) L.push(`- [${d.label}](${twinOf(d.path).slice(1)}): ${d.about}`)
  L.push('')
  L.push('## Pages', '')
  for (const p of PAGES) L.push(`- [${p.title}](${p.path.slice(1) || './'}): ${p.note}.`)
  L.push('')
  L.push('## Testing', '')
  L.push(`- [${SECTION}](testing.md): the overview's whole testing section: roles first, test IDs, state, test mode, the machine-readable map, the lint plugin and the test kit.`)
  for (const t of TOPICS) L.push(`- [${t.title}](${t.file}): ${t.note}.`)
  L.push('')
  files['llms.txt'] = L.join('\n')
  files['components.md'] = componentList(index, `components/<name in lower case>/${TWIN_FILE}`)
  Object.assign(files, twins(root, index))
  files['sitemap.xml'] = sitemap(index)
  files['robots.txt'] = robots()
  return files
}

/** The [name](url) entries of llms.txt's link lists, each with its note. */
export function links(text) {
  return [...text.matchAll(/^- \[([^\]]+)\]\(([^)\s]+)\)(?:: (.*))?$/gm)].map(([, name, url, note]) => ({ name, url, note: note ?? '' }))
}

/**
 * Where a URL on the site is in the built trees: catalogue/… in the catalogue's build (apps/catalog/dist, served at
 * catalogue/), anything else (the pages, and components/index.json with its schema) in the site's (apps/site/dist).
 * Throws for a URL off the site.
 */
export function builtPath(url) {
  if (!url.startsWith(BASE_URL)) throw new Error(`${url} is not on the site (${BASE_URL}), so no build serves it`)
  const rel = url.slice(BASE_URL.length)
  return rel.startsWith('catalogue/') ? `apps/catalog/dist/${rel.slice('catalogue/'.length)}` : `apps/site/dist/${rel}`
}

/**
 * The files that differ from what siteFiles(root) gives: the committed llms.txt and, with built, every page of the
 * built site in apps/site/dist and the built copy of the JSON Schema index.json names as its $schema (index.schema.json,
 * which npm run index writes and the site build copies to components/), and every schema index.json holds, at
 * the address its $id gives. A missing file counts. Paths relative to root.
 */
export function staleFiles(root, { built = false } = {}) {
  const files = siteFiles(root)
  const differs = (rel, text) => !fs.existsSync(path.join(root, rel)) || fs.readFileSync(path.join(root, rel), 'utf8') !== text
  const stale = differs('llms.txt', files['llms.txt']) ? ['llms.txt'] : []
  if (!built) return stale
  const dist = 'apps/site/dist'
  for (const [rel, text] of Object.entries(files)) if (differs(`${dist}/${rel}`, text)) stale.push(`${dist}/${rel}`)
  const { $schema, schemas = {} } = JSON.parse(read(root, 'index.json'))
  const schema = builtPath($schema)
  if (differs(schema, read(root, 'index.schema.json'))) stale.push(`${schema} (index.json's $schema, ${$schema})`)
  for (const one of Object.values(schemas)) {
    const rel = builtPath(one.$id)
    const file = path.join(root, rel)
    if (!fs.existsSync(file) || !isDeepStrictEqual(JSON.parse(fs.readFileSync(file, 'utf8')), one)) stale.push(`${rel} (a schema in index.json, ${one.$id})`)
  }
  return stale
}

/** The <link> tags of an HTML page, each as its attributes (names lower-cased, values unquoted). */
function linkTags(html) {
  return [...html.matchAll(/<link\b([^>]*)>/gi)].map(([, attrs]) =>
    Object.fromEntries([...attrs.matchAll(/([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)].map(([, k, a, b, c]) => [k.toLowerCase(), a ?? b ?? c])),
  )
}

/** Every page of a built tree, by route: each <dir>/index.html as /<dir>/. */
function builtRoutes(dist) {
  const out = []
  const walk = (dir, route) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(dir, e.name), `${route}${e.name}/`)
      else if (e.name === 'index.html') out.push(route)
    }
  }
  if (fs.existsSync(dist)) walk(dist, '/')
  return out.sort()
}

/**
 * What is wrong with the built site's routes, one line each, naming the route: a page of apps/site/dist missing from
 * sitemap.xml or llms.txt (directly or through its twin), a component or doc page with no twin, a page that does not link
 * its twin (rel="alternate" type="text/markdown") or /llms.txt (rel="describedby"), a sitemap entry with no built page,
 * and a search index (search.json) that is missing, does not parse, leaves out a component or doc page, or links a page
 * the build does not have. The twins' text is checked by staleFiles.
 */
export function routeProblems(root) {
  const files = siteFiles(root)
  const dist = path.join(root, 'apps/site/dist')
  const routes = builtRoutes(dist)
  // The catalogue is its own build (apps/catalog/dist), served at /catalogue/.
  const served = new Set([...routes, ...(fs.existsSync(path.join(root, builtPath(`${BASE_URL}catalogue/index.html`))) ? ['/catalogue/'] : [])])
  const problems = []
  if (!routes.length) return [`no built pages in apps/site/dist (run npm run site:build)`]
  const sitemap = new Set([...files['sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, u]) => `/${u.slice(BASE_URL.length)}`))
  const listed = new Set(links(files['llms.txt']).map((l) => `/${l.url === './' ? '' : l.url}`))
  for (const route of routes) {
    const twin = twinOf(route)
    const hasTwin = twin.slice(1) in files
    if (!sitemap.has(route)) problems.push(`${route}: not in sitemap.xml`)
    if (!listed.has(route) && !(hasTwin && listed.has(twin))) problems.push(`${route}: not in llms.txt`)
    if (!hasTwin && /^\/(components|docs)\/[^/]+\/$/.test(route)) problems.push(`${route}: no markdown twin (${twin}) among the files siteFiles() emits`)
    if (hasTwin && !fs.existsSync(path.join(dist, twin.slice(1)))) problems.push(`${route}: its markdown twin ${twin} is missing from the build`)
    else if (hasTwin && fs.readFileSync(path.join(dist, twin.slice(1)), 'utf8') !== files[twin.slice(1)]) problems.push(`${route}: its markdown twin ${twin} is stale`)
    const tags = linkTags(fs.readFileSync(path.join(dist, route.slice(1), 'index.html'), 'utf8'))
    const has = (rel, href, type) => tags.some((t) => (t.rel ?? '').split(/\s+/).includes(rel) && t.href === href && (type === undefined || t.type === type))
    if (hasTwin && !has('alternate', twin, 'text/markdown')) problems.push(`${route}: the page does not link its markdown twin (<link rel="alternate" type="text/markdown" href="${twin}">)`)
    if (!has('describedby', '/llms.txt')) problems.push(`${route}: the page does not link /llms.txt (<link rel="describedby" href="/llms.txt">)`)
  }
  for (const route of sitemap) if (!served.has(route)) problems.push(`${route}: in sitemap.xml but the build has no page there`)

  const searchFile = path.join(dist, 'search.json')
  let search
  try {
    search = JSON.parse(fs.readFileSync(searchFile, 'utf8'))
    if (!Array.isArray(search)) throw new Error('it is not a list of entries')
  } catch (error) {
    problems.push(`/search.json: ${fs.existsSync(searchFile) ? `does not parse as the search index (${error.message})` : 'missing from the build'}`)
    return problems
  }
  const found = new Set(search.map((e) => String(e?.href ?? '').split('#')[0]))
  const index = JSON.parse(read(root, 'index.json'))
  for (const route of [...index.components.map((c) => componentRoute(c.name)), ...GUIDE_SOURCES.map((d) => d.path), ...DOC_SOURCES.map((d) => d.path)]) {
    if (!found.has(route)) problems.push(`${route}: not in /search.json`)
  }
  for (const href of found) if (!served.has(href)) problems.push(`${href || '(no href)'}: /search.json links it but the build has no page there`)
  return problems
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--root')
  const root = at >= 0 ? path.resolve(args[at + 1]) : path.resolve(import.meta.dirname, '..')
  if (args.includes('--check')) {
    const built = args.includes('--built')
    let stale, routes
    try {
      stale = staleFiles(root, { built })
      routes = built ? routeProblems(root) : []
    } catch (error) {
      console.error(`llms check: ${error.message}`)
      process.exit(1)
    }
    if (stale.length) console.error(`stale: ${stale.join(', ')} (run npm run index and npm run llms, then npm run site:build and npm run catalog:build)`)
    for (const problem of routes) console.error(problem)
    if (stale.length || routes.length) process.exit(1)
    console.log(built ? "llms.txt, the built site's files for agents and crawlers, its routes and the index schema are current" : 'llms.txt is current')
  } else {
    const text = siteFiles(root)['llms.txt']
    fs.writeFileSync(path.join(root, 'llms.txt'), text)
    console.log(`wrote llms.txt (${links(text).length} links)`)
  }
}
