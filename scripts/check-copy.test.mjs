// check-copy.mjs: the AI-writing tells in the docs and the site copy (docs/PRINCIPLES.md 11.2, Copy). Each failing
// rule has a fixture that fails and a twin that passes; each warning rule warns and exits 0; the things that are not
// tells (an em dash alone, formal prose, a lone transition word, a temporal "just", ©, ™ and ↔, a component name, quoted
// text, a cited title, code) pass. The CLI is run against fixture roots, and every page of the site is rendered and checked.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import * as copy from './check-copy.mjs'

const root = path.resolve(import.meta.dirname, '..')
const script = path.join(import.meta.dirname, 'check-copy.mjs')

const NAMES = ['Card', 'Stack', 'Button', 'Link']
const md = (source) => copy.checkMarkdown(source, { file: 'doc.md', names: NAMES })
const html = (source, opts = {}) => copy.checkHtml(source, { file: 'page.html', names: NAMES, clientRendered: false, ...opts })
const fails = (findings) => findings.filter((f) => f.level === 'fail')
const warns = (findings) => findings.filter((f) => f.level === 'warn')
const rules = (findings) => [...new Set(findings.map((f) => f.rule))].sort()
const page = (body) => `<!doctype html><html lang="en"><head><title>Fixture</title></head><body><main>${body}</main></body></html>`

// [rule, failing fixture, passing twin]; md unless the fixture is a page.
const FAILING = [
  ['C1', 'Brickyard stands as a testament to careful design.', 'Brickyard is tested in three browsers.'],
  ['C1', 'Roles play a pivotal role in every test.', 'Roles come first in every test.'],
  ['C1', 'This underscores the importance of names.', 'Test IDs use kebab-case, never underscores in a name.'],
  ['C4', 'Brickyard is not just a library, but a way of working.', 'Brickyard is a component library.'],
  ['C27', 'There is no Tailwind or CSS-in-JS to add.', 'Import the stylesheet once.'],
  ['C27', 'Tailwind is not the base.', 'Styles are CSS Modules that read tokens.'],
  ['C6', 'Every control has a name, highlighting its commitment to access.', 'Every control has a name, so a test finds it.'],
  ['C7', 'Experts agree that roles come first.', 'The WAI-ARIA Authoring Practices put roles first.'],
  ['C8', 'A powerful, seamless way to build forms.', 'Build forms from labelled fields.'],
  ['C8', 'Rendering is blazing fast and robust.', 'Rendering takes 4 ms on a phone.'],
  ['C10', 'Simply wrap the form in a provider.', 'Wrap the form in a provider.'],
  ['C10', 'To add a row, just add an item to the list.', 'Focus returns just after Esc closes the dialog.'],
  ['C10', 'Theming is easy, and of course it is obviously quick.', 'Theming takes one attribute.'],
  ['C12', 'In summary, the button runs an action.', 'The button runs an action.'],
  ['C12', 'Overall, the bar holds the name.', 'The overall width follows the container.'],
  ['C13', 'Certainly! Here is the table you asked for.', 'The table lists every prop.'],
  ['C13', 'I hope this helps with your form.', 'The form keeps its input after an error.'],
  ['C17', '## 🚀 Install', '## Install'],
  ['C17', '- ✅ Accessible to WCAG 2.2 AAA', '- Accessible to WCAG 2.2 AAA'],
  ['C20', '## Overview', '## What the bar holds'],
  ['C20', '## Why use Brickyard?', '## When to use it'],
  ['C20', '## Key features', '## Install the package'],
  ['C23', 'See [Learn more](docs/THEMING.md) for themes.', 'See [the theming guide](docs/THEMING.md) for themes.'],
  ['C23', 'For themes, [click here](docs/THEMING.md).', 'For themes, read [Theming](docs/THEMING.md).'],
  ['C24', 'Contact [Your name] for access.', 'Contact the Brickyard lead for access.'],
  ['C24', 'Lorem ipsum dolor sit amet.', 'The catalogue shows every state.'],
  ['C24', 'The **bold ** marker shows as text.', 'The **bold** marker renders.'],
  ['V1', 'The ✨ button writes the summary.', 'The Summarise button writes the summary.'],
]

const FAILING_PAGES = [
  ['C23', '<p><a href="/themes/">Learn more</a></p>', '<p><a href="/themes/">The theming guide</a></p>'],
  ['C23', '<p><a href="/themes/" aria-label="Read more"><svg aria-hidden="true" viewBox="0 0 24 24"></svg></a></p>', '<p><a href="/themes/" aria-label="Theming guide">Learn more</a></p>'],
  ['C23', '<p><a href="/themes/"><img src="t.png" alt="Click here" width="20" height="20"></a></p>', '<p><a href="/themes/"><img src="t.png" alt="Theming guide" width="20" height="20"></a></p>'],
  ['C17', '<button type="button">🚀 Launch</button>', '<button type="button">Deploy the site</button>'],
  ['C17', '<a href="/x" data-variant="primary">✅ Get started</a>', '<a href="/x" data-variant="primary">Get started</a>'],
  ['V1', '<p>Summary <span data-name="sparkles"></span></p>', '<p>Summary <span data-name="arrow-right"></span></p>'],
  ['V1', '<p>Summary <svg class="icon magic-wand" viewBox="0 0 16 16"></svg></p>', '<p>Summary <svg class="icon start" viewBox="0 0 16 16"></svg></p>'],
  ['V2', '<img src="blob.png" alt="" width="600" height="400"><h1>Components</h1><h2>Install</h2>', '<h1>Components</h1><h2>Install</h2><img src="blob.png" alt="" width="600" height="400">'],
  ['V2', '<svg aria-hidden="true" viewBox="0 0 800 600"></svg><h1>Components</h1><h2>Install</h2>', '<svg aria-hidden="true" viewBox="0 0 32 32"></svg><h1>Components</h1><h2>Install</h2>'],
  ['V2', '<div aria-hidden="true"><img src="hero.png"></div><h1>Components</h1><h2>Install</h2>', '<img src="chart.png" alt="Bundle size by release"><h1>Components</h1><h2>Install</h2>'],
  ['V5', '<h1 style="background-clip: text; color: transparent">Components</h1>', '<h1 style="color: var(--ink)">Components</h1>'],
  ['V5', '<style>h1 { -webkit-background-clip: text }</style><h1>Components</h1>', '<style>h1 { color: red }</style><h1>Components</h1>'],
  ['V5', '<h2 style="text-shadow: 0 0 12px #f0f">Install</h2>', '<h2 style="text-shadow: none">Install</h2>'],
  ['V9', '<a href="components/" data-variant="primary">See every component</a><a href="components/" data-variant="primary">Start building</a>', '<a href="components/" data-variant="primary">See every component</a><a href="components/" data-variant="primary">See every component</a>'],
  ['C25', '<div role="alert">Your note did not save!</div>', '<div role="alert">Your note did not save.</div>'],
]

// [rule, fixture]: each warns and never fails.
const WARNING = [
  ['C2', 'The guide will delve into a tapestry of states.'],
  ['C3', 'The bar serves as the page header.'],
  ['C4', 'The bar wraps rather than truncates.'],
  ['C5', '# Roles, names and states'],
  ['C9', 'Brickyard is the fastest library for forms.'],
  ['C11', '## Forms\n\nWhen it comes to forms, label every field.'],
  ['C12', '# Bar\n\nThe bar holds the product name and the main links.\n\nThe bar holds the product name and the main links, in that order.'],
  ['C14', 'It is worth noting that the bar wraps on a phone.'],
  ['C15', '## Get Started With Theming'],
  ['C16', '- **Fast:** renders in one pass.'],
  // A density needs a page to measure: 20 sentences, 220 words, 40 spaced dashes.
  ['C18', Array(20).fill('The bar holds a name — and a link — at every width.').join(' ')],
  ['C21', 'The bar holds the product name, the main navigation links, the search field, the account menu, the theme switch and the help link, and it wraps onto a second row on a narrow phone screen.'],
  ['C21', 'One. Two. Three. Four. Five. Six.'],
  ['C22', "We're excited to introduce the new bar."],
  ['C25', 'Get started today! The guide is short.'],
]

describe('check-copy rules', () => {
  it.each(FAILING)('%s fails on its fixture and passes its twin (markdown)', (rule, bad, good) => {
    const found = fails(md(bad))
    expect(rules(found), bad).toContain(rule)
    expect(found.every((f) => f.file === 'doc.md' && Number.isInteger(f.line) && f.line >= 1)).toBe(true)
    expect(fails(md(good)), good).toEqual([])
  })

  it.each(FAILING_PAGES)('%s fails on its fixture and passes its twin (HTML)', (rule, bad, good) => {
    expect(rules(fails(html(page(bad)))), bad).toContain(rule)
    expect(fails(html(page(good))), good).toEqual([])
  })

  it.each(WARNING)('%s warns and does not fail', (rule, source) => {
    const found = md(source)
    expect(fails(found), source).toEqual([])
    expect(rules(warns(found)), source).toContain(rule)
  })

  it('C25 warns outside an alert in a page', () => {
    const found = html(page('<p>Get started today! The guide is short.</p>'))
    expect(fails(found)).toEqual([])
    expect(rules(warns(found))).toContain('C25')
  })

  it('V5 fails on a stylesheet with gradient text or glow, and passes text-shadow: none', () => {
    expect(rules(copy.checkCss('.title {\n  background-clip: text;\n}', { file: 'a.css' }))).toEqual(['V5'])
    const glow = copy.checkCss('a { color: red }\nh1 {\n  text-shadow: 0 0 8px #0ff;\n}', { file: 'a.css' })
    expect(glow.map((f) => `${f.file}:${f.line} ${f.rule}`)).toEqual(['a.css:3 V5'])
    expect(copy.checkCss('h1 { text-shadow: none }', { file: 'a.css' })).toEqual([])
  })

  it('names the line of the tell inside a paragraph that spans lines, and inside a table', () => {
    const found = md('# Title\n\nThe first line is plain.\nThe second line is plain.\nThe third line is a powerful one.\n\n| A | B |\n|---|---|\n| one | a seamless cell |\n')
    expect(fails(found).map((f) => `${f.file}:${f.line} ${f.rule}`)).toEqual(['doc.md:5 C8', 'doc.md:9 C8'])
  })

  it('formats a failure as file:line rule text, and a warning as file:line rule warning: text', () => {
    const [fail] = fails(md('A powerful bar.'))
    expect(copy.formatFinding(fail)).toMatch(/^doc\.md:1 C8 \S/)
    const [warn] = warns(md('The bar serves as the page header.'))
    expect(copy.formatFinding(warn)).toMatch(/^doc\.md:1 C3 warning: \S/)
  })
})

describe('what is not a tell', () => {
  const NOT_TELLS = [
    ['an em dash on its own', 'The bar holds the name — and nothing else — at every width.'],
    ['perfect grammar and formal prose', 'The component exposes its state through an attribute, which a test reads before it acts. Consequently, no test waits on a timer.'],
    ['a lone transition word', 'Additionally, the bar wraps. Moreover, it keeps its order. Furthermore, it stays readable.'],
    ['a mixed register', "The dialog closes on Esc. That's handy, and it's what people expect."],
    ['a temporal "just"', 'Enter pressed just after Esc cannot press the action. The user just asked for these results.'],
    ['©, ™ and ↔', '© 2026 Munero Limited. Brickyard™ draws ↔ for a two-way link.'],
    ['a component name from index.json', '## Put a Card in a Stack'],
    ['quoted text', 'Never write "simply add" or “a powerful, seamless way” in a guide, and never \'Learn more\' as a link.'],
    ['a cited source’s title', 'GOV.UK says so ([Simply the best: a powerful study](https://example.org/study)).'],
    ['code in a fence', '```tsx\n// simply add a powerful, seamless provider\n<Provider />\n```'],
    ['an indented code block', 'Run:\n\n    simply add the robust, seamless config\n'],
    ['a code span', 'Set `just add powerful seamless` on the root.'],
    ['a superlative backed by a number', 'The most common width is 390 px.'],
  ]

  it.each(NOT_TELLS)('%s passes with no finding', (_what, source) => {
    expect(md(source), source).toEqual([])
  })

  it('component names are exempt only because index.json names them', () => {
    expect(rules(copy.checkMarkdown('## Put a Card in a Stack', { file: 'doc.md', names: [] }))).toEqual(['C15'])
    const names = copy.componentNames(root)
    expect(names.length).toBeGreaterThan(20)
    expect(names).toEqual(expect.arrayContaining(['Card', 'Stack', 'Button']))
  })

  it('a page skips script, style, template, pre, code, kbd and aria-hidden text', () => {
    const body = '<p>Plain text.</p><script>const s = "a powerful seamless thing"</script><template><p>robust</p></template><pre>simply add it</pre><p><code>powerful</code> and <kbd>Simply</kbd> keys.</p><div aria-hidden="true">seamless robust</div>'
    expect(html(page(body))).toEqual([])
  })
})

describe('empty #root and the client-rendered list', () => {
  const shell = '<!doctype html><html><head><title>Shell</title></head><body><div id="root"></div></body></html>'
  const filled = '<!doctype html><html><head><title>Page</title></head><body><div id="root"><main><h1>Components</h1><p>Every state.</p></main></div></body></html>'

  it('fails an empty #root outside the list, and passes it on the list', () => {
    expect(rules(fails(html(shell)))).toEqual(['ROOT'])
    expect(fails(html(shell, { clientRendered: true }))).toEqual([])
  })

  it('fails a listed page that now has content, so the list empties itself', () => {
    expect(fails(html(filled))).toEqual([])
    const listed = fails(html(filled, { clientRendered: true }))
    expect(rules(listed)).toEqual(['ROOT'])
    expect(listed[0].text).toMatch(/CLIENT_RENDERED/)
  })

  it('lists today’s one client-rendered shell, the catalogue', () => {
    expect(copy.CLIENT_RENDERED).toEqual(['apps/catalog/dist/index.html'])
  })
})

describe('the site, pre-rendered', () => {
  it('passes the HTML pass with zero failures on every page the build writes', async () => {
    const { prerender } = await import('../apps/site/src/render.tsx')
    const template = '<!doctype html><html lang="en-GB"><head><!--app-head--></head><body><div id="root"><!--app-html--></div></body></html>'
    const pages = await prerender(template)
    // The renders are the pages, not empty shells: the walk has something to judge.
    expect(pages.length).toBeGreaterThan(50)
    const landing = pages.find((p) => p.file === 'index.html')?.html ?? ''
    expect(landing).toMatch(/<h1[\s>]/)
    expect(landing).toMatch(/data-variant="primary"/)
    const names = copy.componentNames(root)
    const found = pages.flatMap((p) => copy.checkHtml(p.html, { file: `apps/site/dist/${p.file} (rendered)`, names, clientRendered: false }))
    expect(fails(found).map(copy.formatFinding)).toEqual([])
    // Every page pre-rendered and checked: past 120 s on a 2-CPU host; same checks, a budget that holds there.
  }, 300_000)
})

// C26: published copy reads as reference documentation, not as a record of who asked for what.
// [failing line, passing twin]: each banned form, and the lookalike that is ordinary copy.
const INTERNAL = [
  ['The only exception is a criterion Robin has agreed.', 'The only exception is a criterion recorded in the README.'],
  ['## Accessibility: WCAG 2.2 AAA (Robin, 2026-11-27)', '## Accessibility: WCAG 2.2 AAA'],
  ['Card gains a footer (design signed off by the owner).', 'The Split demo has a "Send for sign-off" button.'],
  ['Exceptions only with the lead’s sign-off.', 'Send for sign-off when the draft is ready.'],
  ['Card: a footer of actions (gate brickyard-1abc).', 'Install `@munero/brickyard` from the registry.'],
  ['PageHeader narrowTitle (TASK-12.9).', 'Uses SC 2.5.5 and 1.4.10.'],
  ['The result is in TC-10.38.', 'Targets are 44 x 44 px (2.5.5).'],
  ['The research is in `.claude/notes/research.md`.', 'Each theme is in `themes/munero.tokens.json`.'],
  ['The build is in plan/phase-8-orders.md.', 'See [the guide](https://example.com/plan/guide).'],
  ['Equal widths in this version (app lead, 2026-11-30).', 'Equal widths in this version.'],
  ['Researched 2026-11-28, before the first release.', 'Released in 0.9.0.'],
  ['The palette was approved by the owner.', 'Markers: approved, needs work.'],
  ['Motion values, approved 2026-11-09.', 'Shot 12 against the approved storyboard.'],
  ['The sticker falls straight down (29/11/26).', 'Thumb sizes 16/3/16 px, icons 20/24/32.'],
  ['Found testing the Orchard on 0.5.1.', 'Checkbox, RadioGroup and Switch geometry.'],
  ['The rest of Orchard’s first batch.', 'The APG Radio Group pattern, a radio button, and RAC `Radio` (segmented).'],
  ['Inputs fill the target (brickyard-2de, op#12).', 'The token is `--radio-dot-inset`.'],
  ['Deployed from 10.1.2.3 to forge.example.test.', 'Deployed to the site at each release.'],
  ['<p>Found in Orchard’s review.</p>', '<p>RAC <code class="by-Code-code">Radio</code> (segmented).</p>'],
  ['Built in /opt/workspaces/brickyard.', 'Built in a clean checkout of the release tag.'],
  ['Measured in /home/robin/brickyard-x.', 'Measured on a 2-CPU build host.'],
  ['Pinned on build-box.lan.', 'Pinned to an exact version in the app.'],
  ['The UI kit Orchard builds on.', 'A framework-free UI kit an app builds on.'],
]

// The words a list outside the repository gives (scripts/internal-words.mjs): a person, a product and a host.
const WORDS = "a person :: \\bRobin\\b\nan app :: \\bOrchard\\b\na host :: forge\\.example\\.test"

describe('C26: no owner, tracker or internal process in published copy', () => {
  const forms = copy.allForms({ INTERNAL_WORDS: WORDS })
  it.each(INTERNAL)('fails on %j and passes its twin', (bad, good) => {
    const found = copy.checkInternal(`# Title\n\n${bad}\n`, { file: 'doc.md', forms })
    expect(found.length, bad).toBeGreaterThan(0)
    expect(found.every((f) => f.rule === 'C26' && f.level === 'fail' && f.file === 'doc.md' && f.line === 3)).toBe(true)
    expect(copy.checkInternal(`# Title\n\n${good}\n`, { file: 'doc.md', forms }), good).toEqual([])
  })

  it('reads quotes and code as the reader sees them, since a quoted ruling is still on the page', () => {
    expect(copy.checkInternal('He said "Robin wants it".', { file: 'a.md', forms })).toHaveLength(1)
    expect(copy.checkInternal('```\nTASK-1.1\n```', { file: 'a.md' })).toHaveLength(1)
  })

  it("leaves out a page's own scripts, and still reads the words after them on the right line", () => {
    const page = '<head><script>\nread("brickyard-site.look")\n</script></head>\n<p>See brickyard-ab12.</p>'
    expect(copy.checkInternal(page, { file: 'index.html' }).map((f) => f.line)).toEqual([4])
  })

  it('formats a finding as file:line C26 with what it found', () => {
    const [f] = copy.checkInternal('one\nThe bar (TASK-12.9).', { file: 'CHANGELOG.md' })
    expect(copy.formatFinding(f)).toMatch(/^CHANGELOG\.md:2 C26 .*a plan id, "TASK-1"/)
  })

  it('reads every source the site publishes, and only those', () => {
    const files = copy.publishedFiles(root).map((p) => path.relative(root, p.file).split(path.sep).join('/'))
    for (const f of ['README.md', 'CHANGELOG.md', 'docs/OVERVIEW.md', 'docs/PRINCIPLES.md', 'docs/THEMING.md', 'docs/INVENTORY.md', 'docs/CONTRIBUTING.md', 'llms.txt', 'index.json', 'src/Card/README.md', 'src/Card/meta.json']) {
      expect(files).toContain(f)
    }
    expect(files.filter((f) => f.startsWith('plan/') || f.startsWith('.claude/'))).toEqual([])
    // Each file by its path from the root: the checkout itself may sit under a folder named src, and src/<Name>/README.md is not the root README.
    expect(copy.publishedFiles(root).filter((p) => path.relative(root, p.file) === 'README.md')).toHaveLength(1)
  })

  it('passes every published source in the repository', () => {
    const found = copy.publishedFiles(root).flatMap(({ file }) => copy.checkInternal(fs.readFileSync(file, 'utf8'), { file: path.relative(root, file) }))
    expect(found.map(copy.formatFinding)).toEqual([])
  })
})

describe('check-copy CLI', () => {
  const temps = []
  afterEach(() => {
    for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  })
  /** A fixture root: index.json naming two components, and the given files. */
  function fixture(files) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-check-copy-'))
    temps.push(dir)
    const all = { 'index.json': JSON.stringify({ components: [{ name: 'Card' }, { name: 'Stack' }] }), ...files }
    for (const [rel, text] of Object.entries(all)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
      fs.writeFileSync(path.join(dir, rel), text)
    }
    return dir
  }
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
  // Each case starts the CLI once per run() call, and each start costs about 2.5-3 s here (alone and beside four
  // other script test files at 2 workers). On a busy CI runner the two-start case below took 20.7 s, past the 15 s default: about 10.4 s a start. The budget is about three times that, per start.
  const cliTimeout = (starts) => starts * 31_000

  it('fails naming the file, the line and C23 for a "Learn more" link in a component README', () => {
    const dir = fixture({ 'README.md': '# Brickyard\n\nComponents.\n', 'src/Card/README.md': '# Card\n\nGroups one thing.\n\n[Learn more](../../docs/THEMING.md)\n', 'docs/THEMING.md': '# Theming\n\nOne attribute.\n', 'CHANGELOG.md': '# Changelog\n' })
    const r = run('--root', dir)
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('src/Card/README.md:5 C23')
  }, cliTimeout(1))

  it('passes clean docs with exit 0, printing warnings, and reads docs/** at any depth', () => {
    const dir = fixture({ 'README.md': '# Brickyard\n\nThe bar serves as a header.\n', 'docs/deep/er/NOTE.md': '# Note\n\nA plain note.\n' })
    const r = run('--root', dir)
    expect(r.status, r.stderr).toBe(0)
    expect(r.stdout).toContain('README.md:3 C3 warning:')
    // The two docs, and index.json, which C26 reads as published (it is served at /components/index.json).
    expect(r.stdout).toMatch(/3 files/)
    const nested = fixture({ 'README.md': '# Brickyard\n\nPlain.\n', 'docs/deep/er/NOTE.md': '# Note\n\nA robust note.\n' })
    expect(run('--root', nested).stderr).toContain('docs/deep/er/NOTE.md:3 C8')
  }, cliTimeout(2))

  it('never reads plan/ or .claude/', () => {
    const dir = fixture({ 'README.md': '# Brickyard\n\nPlain.\n', 'plan/phase.md': 'A robust plan.\n', '.claude/x.md': 'A robust note.\n' })
    expect(run('--root', dir).status).toBe(0)
  }, cliTimeout(1))

  it('fails C26 on the README, a published doc, a component README or meta.json, and passes docs the site leaves out', () => {
    const readme = '# Brickyard\n\nPlain.\n\n## Install\n\nAs agreed (Robin, 2026-11-28).\n'
    const dir = fixture({ 'README.md': readme, 'docs/OVERVIEW.md': '# Overview\n\nThe bar is flat (gate brickyard-lfdf).\n', 'docs/NOTES.md': '# Notes\n\nTASK-1.1 is in plan/phase-1.md.\n', 'src/Card/README.md': '# Card\n\nGroups one thing (brickyard-1abc).\n', 'src/Card/meta.json': '{\n  "name": "Card",\n  "notes": ["Signed off at TASK-12.9."]\n}\n' })
    const r = run('--root', dir)
    expect(r.status).toBe(1)
    expect(r.stderr).toMatch(/(^|\n)README\.md:7 C26/)
    expect(r.stderr).toContain('docs/OVERVIEW.md:3 C26')
    expect(r.stderr).toContain('src/Card/README.md:3 C26')
    expect(r.stderr).toContain('src/Card/meta.json:3 C26')
    expect(r.stderr).not.toContain('docs/NOTES.md')
  }, cliTimeout(1))

  it('--built fails C26 on a page, a markdown twin, llms.txt or search.json, and never reads the scripts', () => {
    const filled = '<!doctype html><html><head><title>Home</title></head><body><div id="root"><main><h1>Brickyard</h1><p>Components for apps.</p></main></div></body></html>'
    const base = { 'apps/site/dist/index.html': filled, 'apps/site/dist/assets/a.js': 'const k = "brickyard-site.look"' }
    expect(run('--root', fixture(base), '--built').status).toBe(0)
    const leaky = fixture({ ...base, 'apps/site/dist/docs/x/index.md': '# X\n\nApproved by Robin.\n', 'apps/site/dist/llms.txt': '# Brickyard\n\nSee TASK-10.32.\n', 'apps/site/dist/search.json': '[{"text":"signed off at gate"}]' })
    const r = run('--root', leaky, '--built')
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('apps/site/dist/docs/x/index.md:3 C26')
    expect(r.stderr).toContain('apps/site/dist/llms.txt:3 C26')
    expect(r.stderr).toContain('apps/site/dist/search.json:1 C26')
    expect(r.stderr).not.toContain('assets/a.js')
  }, cliTimeout(2))

  it('fails when it finds no file to read, rather than passing on nothing', () => {
    const dir = fixture({})
    const r = run('--root', dir)
    expect(r.status).toBe(1)
    expect(r.stderr).toMatch(/no markdown/i)
    const built = run('--root', dir, '--built')
    expect(built.status).toBe(1)
    expect(built.stderr).toMatch(/no built HTML/i)
  }, cliTimeout(2))

  it('--built checks every built page and stylesheet, and holds the client-rendered list', () => {
    const shell = '<!doctype html><html><head><title>Shell</title></head><body><div id="root"></div></body></html>'
    const filled = '<!doctype html><html><head><title>Home</title></head><body><div id="root"><main><h1>Brickyard</h1><p>Components for apps.</p></main></div></body></html>'
    const good = fixture({ 'apps/site/dist/index.html': filled, 'apps/catalog/dist/index.html': shell, 'apps/site/dist/assets/a.css': 'h1{color:red}' })
    expect(run('--root', good, '--built').status).toBe(0)
    const orphan = fixture({ 'apps/site/dist/index.html': shell, 'apps/site/dist/start/index.html': shell })
    const r = run('--root', orphan, '--built')
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('apps/site/dist/start/index.html:1 ROOT')
    const glow = fixture({ 'apps/site/dist/index.html': shell, 'apps/catalog/dist/assets/x.css': 'h1 {\n  text-shadow: 0 0 4px red;\n}\n' })
    expect(run('--root', glow, '--built').stderr).toContain('apps/catalog/dist/assets/x.css:2 V5')
  }, cliTimeout(3))
})
