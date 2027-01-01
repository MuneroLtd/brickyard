// @vitest-environment node
// gen-llms-txt.mjs: llms.txt (llmstxt.org) for agents, from package.json, index.json, docs/OVERVIEW.md's AI-native testability
// section and the lint plugin's rules, plus the testing pages it links (built into the site). Each case builds from a
// copy of the real inputs in a fresh folder, so a case can break one input and watch the generator or --check notice.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const root = path.resolve(import.meta.dirname, '..')
const script = path.join(import.meta.dirname, 'gen-llms-txt.mjs')
const index0 = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'))
const { DOC_SOURCES, GUIDE_SOURCES } = await import('./doc-sources.mjs')
/** The guides and the docs: each a page with a markdown twin. */
const DOC_PAGES = [...GUIDE_SOURCES, ...DOC_SOURCES]
// The generator's inputs: the package, the index, the lint rules, and every markdown file it makes a twin of.
const INPUTS = [
  'package.json',
  'index.json',
  'src/eslint/index.ts',
  'src/eslint/testidScheme.ts',
  'src/eslint/interactiveNeedsHandle.ts',
  'src/eslint/preferComponent.ts',
  'src/eslint/noHardCodedStyle.ts',
  'src/eslint/noHardCodedClass.ts',
  'src/eslint/noInternalClass.ts',
  'src/eslint/exceptionNeedsReason.ts',
  ...new Set([...DOC_PAGES.map((d) => d.file), ...index0.components.map((c) => c.readme)]),
]
const gen = () => import('./gen-llms-txt.mjs')

/** Every temp folder a case made, removed after it, pass or fail. */
const temps = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})
const tempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-llms-txt-'))
  temps.push(dir)
  return dir
}

/** A fresh root holding copies of the generator's inputs, each passed through edit(relative path, text). */
function fixture(edit = (_file, text) => text) {
  const dir = tempDir()
  for (const rel of INPUTS) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
    fs.writeFileSync(path.join(dir, rel), edit(rel, fs.readFileSync(path.join(root, rel), 'utf8')))
  }
  return dir
}
const runScript = (file, ...args) => spawnSync(process.execPath, [file, ...args], { encoding: 'utf8' })
const run = (...args) => runScript(script, ...args)
/** A copy of scripts/ (its modules, not its tests) under dir/rel, as a checkout at that path would hold it. */
function copyScripts(dir, rel) {
  const to = path.join(dir, rel, 'scripts')
  fs.mkdirSync(to, { recursive: true })
  for (const f of fs.readdirSync(import.meta.dirname)) {
    if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) fs.copyFileSync(path.join(import.meta.dirname, f), path.join(to, f))
  }
  return path.join(to, 'gen-llms-txt.mjs')
}
/**
 * Writes a built site into a fixture root as the two builds do: every page siteFiles gives into apps/site/dist, and the
 * site's copy of the index schema (the file index.json's $schema names) into apps/site/dist/components. The fixture's
 * root gets the committed index.schema.json first, as npm run index leaves it.
 */
async function builtSite(dir) {
  fs.copyFileSync(path.join(root, 'index.schema.json'), path.join(dir, 'index.schema.json'))
  const { siteFiles, BASE_URL } = await gen()
  const dist = path.join(dir, 'apps/site/dist')
  const files = siteFiles(dir)
  for (const [rel, text] of Object.entries(files)) writeFile(path.join(dist, rel), text)
  const components = path.join(dist, 'components')
  fs.mkdirSync(components, { recursive: true })
  fs.copyFileSync(path.join(dir, 'index.schema.json'), path.join(components, 'index.schema.json'))
  for (const one of Object.values(JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).schemas ?? {})) {
    writeFile(path.join(dist, one.$id.slice(BASE_URL.length)), JSON.stringify(one))
  }
  // A page at every route the sitemap names, as the prerender writes it: every page links /llms.txt, and a page with a
  // twin links it; the catalogue is its own build. The search index names every component and doc.
  const routes = [...files['sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, u]) => `/${u.slice(BASE_URL.length)}`)
  for (const route of routes) {
    if (route === '/catalogue/') {
      writeFile(path.join(dir, 'apps/catalog/dist/index.html'), '<!doctype html><title>Catalogue</title>')
      continue
    }
    writeFile(path.join(dist, route.slice(1), 'index.html'), page(route, `${route.slice(1)}index.md` in files))
  }
  const search = [
    ...index.components.map((c) => ({ id: `component-${c.name.toLowerCase()}`, href: `/components/${c.name.toLowerCase()}/` })),
    ...DOC_PAGES.map((d) => ({ id: `${d.id}-x`, href: `${d.path}#x` })),
  ]
  writeFile(path.join(dist, 'search.json'), JSON.stringify(search))
  return dist
}
function writeFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}
/** A built page's HTML, with the head links the prerender writes (render.tsx and index.html). */
function page(route, twin, { alternate = twin, describedby = true } = {}) {
  const head = [
    alternate ? `<link rel="alternate" type="text/markdown" href="${route}index.md" />` : '',
    describedby ? '<link rel="describedby" href="/llms.txt" />' : '',
  ].join('')
  return `<!doctype html><html><head><title>${route}</title>${head}</head><body><main>${route}</main></body></html>`
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const index = JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8'))

describe('gen-llms-txt', () => {
  it('writes llms.txt in llmstxt.org order: H1, the summary blockquote, Base URL, notes, then H2 link lists', async () => {
    const { siteFiles } = await gen()
    const text = siteFiles(root)['llms.txt']
    const lines = text.split('\n')
    expect(lines[0]).toBe('# Brickyard')
    expect(lines[1]).toBe('')
    expect(lines[2]).toMatch(/^> \S/)
    expect(lines).toContain('Base URL: https://brickyard.munero.co.uk/')
    expect(text.endsWith('\n')).toBe(true)
    // H1 once; nothing but H3 and lower in the notes before the first H2; every H2 section is a list of [name](url) links.
    expect(lines.filter((l) => l.startsWith('# '))).toHaveLength(1)
    const firstH2 = lines.findIndex((l) => l.startsWith('## '))
    expect(firstH2).toBeGreaterThan(0)
    const sections = text.slice(text.indexOf('\n## ') + 1).split(/^## /m).filter(Boolean)
    expect(sections.map((s) => s.split('\n')[0])).toEqual(['Component index', 'Components', 'Guides', 'Docs', 'Pages', 'Testing'])
    for (const s of sections) {
      const items = s.split('\n').slice(1).filter((l) => l.trim())
      expect(items.length).toBeGreaterThan(0)
      for (const item of items) expect(item).toMatch(/^- \[[^\]]+\]\([^)\s]+\)(: \S.*)?$/)
    }
  })

  it('names the package, its version and every component from package.json and index.json', async () => {
    const { siteFiles } = await gen()
    const text = siteFiles(root)['llms.txt']
    expect(text).toContain(`${pkg.name} ${pkg.version}`)
    expect(text).toContain(pkg.description)
    expect(index.components.length).toBeGreaterThan(40)
    for (const c of index.components) expect(text).toContain(c.name)
    // The rules an agent needs before its first test, from index.json's conventions, not retyped.
    expect(text).toContain(index.conventions.state)
    expect(text).toContain(index.conventions.testMode)
    expect(text).toContain(index.conventions.locate)
    expect(text).toContain(index.conventions.testKit)
    expect(text).toContain('?test')
    expect(text).toContain('brickyard/testid-scheme')
    expect(text).toContain('brickyard/interactive-needs-handle')
  })

  it('follows a new version and a new lint rule description', async () => {
    const { siteFiles } = await gen()
    const dir = fixture((file, text) => {
      if (file === 'package.json') return text.replace(`"version": "${pkg.version}"`, '"version": "9.8.7"')
      if (file === 'index.json') return text.replace(`"version": "${index.version}"`, '"version": "9.8.7"')
      if (file === 'src/eslint/testidScheme.ts') return text.replace(/description:\s*'[^']*'/, "description: 'A fresh description of the scheme rule.'")
      return text
    })
    const text = siteFiles(dir)['llms.txt']
    expect(text).toContain(`${pkg.name} 9.8.7`)
    expect(text).not.toContain(`${pkg.name} ${pkg.version}`)
    expect(text).toContain('A fresh description of the scheme rule.')
  })

  it('refuses index.json and package.json at different versions', async () => {
    const { siteFiles } = await gen()
    const dir = fixture((file, text) => (file === 'index.json' ? text.replace(`"version": "${index.version}"`, '"version": "0.0.1"') : text))
    expect(() => siteFiles(dir)).toThrow(/index\.json.*0\.0\.1.*package\.json/)
  })

  it('builds a page for every local link, each from the overview section it names', async () => {
    const { siteFiles, links } = await gen()
    const files = siteFiles(root)
    const local = links(files['llms.txt']).filter((l) => /^testing/.test(l.url))
    expect(local.map((l) => l.url)).toEqual(expect.arrayContaining(['testing.md', 'testing/state.md', 'testing/test-mode.md', 'testing/eslint.md', 'testing/test-kit.md', 'testing/machine-readable-map.md']))
    for (const l of local) {
      expect(Object.keys(files)).toContain(l.url)
      expect(files[l.url]).toMatch(/^# \S/)
    }
    expect(files['testing/state.md']).toContain('StatusLine, Progress, StepList, SaveBar, FileField, CopyButton, ChangeSet or RunView')
    // The eight it names are the components that are ever `success`, no more and no fewer.
    const ever = index.components.filter((c) => c.dataState.some((s) => /^success\b/.test(s))).map((c) => c.name)
    expect(ever).toEqual(['ChangeSet', 'CopyButton', 'FileField', 'Progress', 'RunView', 'SaveBar', 'StatusLine', 'StepList'])
    expect(files['testing/test-kit.md']).toContain('setupUser')
    expect(files['testing/eslint.md']).toContain('interactive-needs-handle')
    expect(files['testing/machine-readable-map.md']).toContain('measured')
    expect(files['testing.md']).toContain('Roles and names first')
  })

  it('fails loudly when the overview loses a section or a topic it links', async () => {
    const { siteFiles } = await gen()
    const noSection = fixture((file, text) => (file === 'docs/OVERVIEW.md' ? text.replace('## AI-native testability', '## Testability') : text))
    expect(() => siteFiles(noSection)).toThrow(/AI-native testability/)
    const noTopic = fixture((file, text) => (file === 'docs/OVERVIEW.md' ? text.replace('- **Test kit (0.6.0)', '- **Testing kit (0.6.0)') : text))
    expect(() => siteFiles(noTopic)).toThrow(/Test kit/)
  })

  it('writes llms.txt, and --check fails on a stale committed or built file', async () => {
    const dir = fixture()
    expect(run('--root', dir, '--check').status).toBe(1)
    const write = run('--root', dir)
    expect(write.status, write.stderr).toBe(0)
    expect(fs.existsSync(path.join(dir, 'llms.txt'))).toBe(true)
    expect(run('--root', dir, '--check').status).toBe(0)

    // The committed file goes stale when an input changes.
    fs.writeFileSync(path.join(dir, 'package.json'), fs.readFileSync(path.join(dir, 'package.json'), 'utf8').replace(pkg.description, 'Another summary.'))
    const stale = run('--root', dir, '--check')
    expect(stale.status).toBe(1)
    expect(stale.stderr).toContain('llms.txt')
    expect(run('--root', dir).status).toBe(0)

    // --built: no built site fails (nothing was checked), a built site with an old copy of any page fails, naming the
    // file, and one with every page current passes; plain --check never reads the built site.
    expect(run('--root', dir, '--check', '--built').status).toBe(1)
    await builtSite(dir)
    expect(run('--root', dir, '--check', '--built').status).toBe(0)
    const dist = path.join(dir, 'apps/site/dist')
    fs.writeFileSync(path.join(dist, 'testing.md'), 'old')
    const built = run('--root', dir, '--check', '--built')
    expect(built.status).toBe(1)
    expect(built.stderr).toContain('apps/site/dist/testing.md')
    expect(run('--root', dir, '--check').status).toBe(0)
  })

  it('runs its CLI from a checkout whose path has a space, and through a symlink: --check still fails on a stale llms.txt', () => {
    const stale = fixture()
    const expectStale = (file) => {
      const r = runScript(file, '--root', stale, '--check')
      expect(r.status, `${file}: ${r.stdout}${r.stderr}`).toBe(1)
      expect(r.stderr).toContain('stale: llms.txt')
    }
    const place = tempDir()
    // A space percent-encodes in import.meta.url (%20), so a guard comparing it with "file://" + argv[1] never matches.
    expectStale(copyScripts(place, 'a checkout with spaces'))
    // A symlinked checkout: Node resolves the main module's symlinks for import.meta.url but argv[1] keeps the link.
    const real = copyScripts(place, 'real')
    fs.symlinkSync(path.join(place, 'real'), path.join(place, 'linked'), 'dir')
    expectStale(path.join(place, 'linked', 'scripts', 'gen-llms-txt.mjs'))
    // A symlink to the script file itself.
    fs.symlinkSync(real, path.join(place, 'gen-llms-txt.mjs'))
    expectStale(path.join(place, 'gen-llms-txt.mjs'))
  })

  it('--check --built fails when a schema index.json holds is not at the address its $id gives', async () => {
    const dir = fixture()
    const file = path.join(dir, 'index.json')
    const index = JSON.parse(fs.readFileSync(file, 'utf8'))
    const { BASE_URL } = await gen()
    fs.writeFileSync(file, JSON.stringify({ ...index, schemas: { pageLayout: { $id: `${BASE_URL}components/page-layout.schema.json`, type: 'object' } } }))
    expect(run('--root', dir).status).toBe(0)
    await builtSite(dir)
    expect(run('--root', dir, '--check', '--built').status).toBe(0)
    const built = path.join(dir, 'apps/site/dist/components/page-layout.schema.json')
    for (const spoil of [() => fs.writeFileSync(built, '{}'), () => fs.rmSync(built)]) {
      spoil()
      const wrong = run('--root', dir, '--check', '--built')
      expect(wrong.status).toBe(1)
      expect(wrong.stderr).toContain('apps/site/dist/components/page-layout.schema.json')
    }
  })

  it('--check --built fails when the $schema index.json names has no file, or an old one, in the built site', async () => {
    const dir = fixture()
    expect(run('--root', dir).status).toBe(0)
    await builtSite(dir)
    expect(run('--root', dir, '--check', '--built').status).toBe(0)

    // The site build without its copy of the schema: the check names the file the $schema URL needs.
    const built = path.join(dir, 'apps/site/dist/components/index.schema.json')
    fs.rmSync(built)
    const missing = run('--root', dir, '--check', '--built')
    expect(missing.status).toBe(1)
    expect(missing.stderr).toContain('apps/site/dist/components/index.schema.json')
    expect(run('--root', dir, '--check').status).toBe(0)

    // An old copy fails the same way.
    fs.writeFileSync(built, '{}\n')
    expect(run('--root', dir, '--check', '--built').stderr).toContain('apps/site/dist/components/index.schema.json')
    fs.copyFileSync(path.join(dir, 'index.schema.json'), built)
    expect(run('--root', dir, '--check', '--built').status).toBe(0)

    // index.json naming a $schema the build does not have (renamed), or one off the site, fails too.
    const renamed = 'https://brickyard.munero.co.uk/components/index-v2.schema.json'
    const editIndex = (url) =>
      fs.writeFileSync(path.join(dir, 'index.json'), fs.readFileSync(path.join(root, 'index.json'), 'utf8').replace(index.$schema, url))
    editIndex(renamed)
    const elsewhere = run('--root', dir, '--check', '--built')
    expect(elsewhere.status).toBe(1)
    expect(elsewhere.stderr).toContain(renamed)
    editIndex('https://example.com/index.schema.json')
    const offSite = run('--root', dir, '--check', '--built')
    expect(offSite.status).toBe(1)
    expect(offSite.stderr).toContain('https://example.com/index.schema.json')
  })

  it('keeps the committed llms.txt in step with this checkout (npm run llms)', async () => {
    const { siteFiles } = await gen()
    expect(fs.readFileSync(path.join(root, 'llms.txt'), 'utf8')).toBe(siteFiles(root)['llms.txt'])
  })
})

describe('markdown twins, sitemap.xml and robots.txt', () => {
  it('gives every component and doc a twin at <route>index.md, and llms.txt links each twin, not its HTML route', async () => {
    const { siteFiles, links } = await gen()
    const files = siteFiles(root)
    const urls = links(files['llms.txt']).map((l) => l.url)
    for (const c of index.components) {
      const twin = `components/${c.name.toLowerCase()}/index.md`
      expect(Object.keys(files), c.name).toContain(twin)
      expect(urls).toContain(twin)
      expect(urls).not.toContain(`components/${c.name.toLowerCase()}/`)
      // The README, its links rewritten: it opens with the component's name as its H1.
      expect(files[twin].startsWith(`# ${c.name}\n`), twin).toBe(true)
    }
    for (const d of DOC_PAGES) {
      const twin = `${d.path.slice(1)}index.md`
      expect(Object.keys(files), d.id).toContain(twin)
      expect(urls).toContain(twin)
      expect(urls).not.toContain(d.path.slice(1))
    }
    // The pages with no markdown of their own are listed by their HTML route.
    for (const p of ['./', 'components/', 'docs/', 'changelog/']) expect(urls).toContain(p)
  })

  it("builds a component's twin from its README and a doc's from its markdown, links rewritten to twins", async () => {
    const { siteFiles } = await gen()
    const files = siteFiles(root)
    const readme = fs.readFileSync(path.join(root, 'src/Button/README.md'), 'utf8')
    const twin = files['components/button/index.md']
    expect(readme).toContain('](../../docs/PRINCIPLES.md)')
    expect(twin).not.toContain('](../../docs/PRINCIPLES.md)')
    expect(twin).toContain('](https://brickyard.munero.co.uk/docs/principles/index.md)')
    expect(twin).toBe(`${readme.replaceAll('](../../docs/PRINCIPLES.md)', '](https://brickyard.munero.co.uk/docs/principles/index.md)').trim()}\n`)
    // A doc: its links to other docs go to their twins, keeping the anchor; a link written inside code stays as written.
    const contributing = files['docs/contributing/index.md']
    expect(contributing).toContain('](https://brickyard.munero.co.uk/docs/theming/index.md#making-a-theme)')
    expect(contributing).toContain('`[theming](THEMING.md#making-a-theme)`')
    // The overview's twin is the whole doc, its link to the inventory rewritten to that doc's twin.
    const overview = files['docs/overview/index.md']
    expect(overview.startsWith('# How Brickyard is built\n')).toBe(true)
    expect(overview).toContain('## AI-native testability')
    expect(overview).toContain('](https://brickyard.munero.co.uk/docs/inventory/index.md)')
  })

  it('refuses a README link to a file the site does not publish, naming the file and the link', async () => {
    const { siteFiles } = await gen()
    const dir = fixture((file, text) => (file === 'src/Tag/README.md' ? `${text}\nSee [the notes](../../notes/secret.md).\n` : text))
    expect(() => siteFiles(dir)).toThrow(/src\/Tag\/README\.md: the link \.\.\/\.\.\/notes\/secret\.md goes to notes\/secret\.md/)
  })

  it('writes sitemap.xml with every route as an absolute URL, and robots.txt that blocks nothing and names the sitemap', async () => {
    const { siteFiles } = await gen()
    const files = siteFiles(root)
    const locs = [...files['sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, u]) => u)
    expect(files['sitemap.xml'].startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true)
    const base = 'https://brickyard.munero.co.uk/'
    for (const p of ['', 'start/', 'components/', 'docs/', 'changelog/', 'catalogue/']) expect(locs).toContain(`${base}${p}`)
    for (const c of index.components) expect(locs).toContain(`${base}components/${c.name.toLowerCase()}/`)
    for (const d of DOC_PAGES) expect(locs).toContain(`${base}${d.path.slice(1)}`)
    expect(new Set(locs).size).toBe(locs.length)
    for (const u of locs) expect(u.startsWith(base)).toBe(true)
    expect(files['sitemap.xml']).not.toMatch(/lastmod|priority|changefreq/)
    // Staging stays out of search by its X-Robots-Tag: noindex header, which a Disallow would hide from the crawler.
    expect(files['robots.txt']).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`)
    expect(files['robots.txt']).not.toMatch(/Disallow/)
  })
})

describe('--check --built: the built site\'s routes', () => {
  const check = (dir) => run('--root', dir, '--check', '--built')
  async function site() {
    const dir = fixture()
    expect(run('--root', dir).status).toBe(0)
    const dist = await builtSite(dir)
    const ok = check(dir)
    expect(ok.status, ok.stderr).toBe(0)
    return { dir, dist }
  }

  it('fails naming the route when a twin is missing or stale', async () => {
    const { dir, dist } = await site()
    fs.rmSync(path.join(dist, 'components/button/index.md'))
    const missing = check(dir)
    expect(missing.status).toBe(1)
    expect(missing.stderr).toContain('/components/button/: its markdown twin /components/button/index.md is missing from the build')
    writeFile(path.join(dist, 'components/button/index.md'), '# Button\nold\n')
    const stale = check(dir)
    expect(stale.status).toBe(1)
    expect(stale.stderr).toContain('/components/button/: its markdown twin /components/button/index.md is stale')
  })

  it('fails naming the route when a page does not link its twin or /llms.txt', async () => {
    const { dir, dist } = await site()
    writeFile(path.join(dist, 'docs/theming/index.html'), page('/docs/theming/', true, { alternate: false }))
    writeFile(path.join(dist, 'start/index.html'), page('/start/', false, { describedby: false }))
    const r = check(dir)
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('/docs/theming/: the page does not link its markdown twin')
    expect(r.stderr).toContain('/start/: the page does not link /llms.txt')
  })

  it('fails naming the route when a built page is in neither the sitemap nor llms.txt, or has no twin', async () => {
    const { dir, dist } = await site()
    writeFile(path.join(dist, 'extra/index.html'), page('/extra/', false))
    writeFile(path.join(dist, 'components/nothing/index.html'), page('/components/nothing/', false))
    const r = check(dir)
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('/extra/: not in sitemap.xml')
    expect(r.stderr).toContain('/extra/: not in llms.txt')
    expect(r.stderr).toContain('/components/nothing/: no markdown twin')
  })

  it('fails naming the route when a sitemap entry has no built page', async () => {
    const { dir, dist } = await site()
    fs.rmSync(path.join(dist, 'start'), { recursive: true })
    const r = check(dir)
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('/start/: in sitemap.xml but the build has no page there')
  })

  it('fails when search.json is missing, does not parse, leaves out a page or links one the build does not have', async () => {
    const { dir, dist } = await site()
    const file = path.join(dist, 'search.json')
    const search = JSON.parse(fs.readFileSync(file, 'utf8'))
    fs.rmSync(file)
    expect(check(dir).stderr).toContain('/search.json: missing from the build')
    writeFile(file, '{not json')
    expect(check(dir).stderr).toContain('/search.json: does not parse')
    writeFile(file, JSON.stringify([...search.filter((e) => e.href !== '/components/tag/'), { id: 'x', href: '/components/gone/' }]))
    const r = check(dir)
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('/components/tag/: not in /search.json')
    expect(r.stderr).toContain('/components/gone/: /search.json links it but the build has no page there')
  })
})
