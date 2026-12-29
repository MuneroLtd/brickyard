// @vitest-environment node
// What the npm package ships is professional reference copy: it is installed from npmjs.com by anyone. The test packs
// the package as npm would publish it (`npm pack --dry-run --json`, which lists the files the `files` field and npm's
// own rules select), reads every shipped text file, and fails on copy C26 refuses on the site (scripts/check-copy.mjs
// INTERNAL_FORMS: a sign-off, a tracker or plan id, a path into the plan, a private address, a decision date as
// attribution; and the internal words, where the environment gives the list). The package carries more than
// the site does (each component's source and tests, the themes, package.json), so the same forms are read there too.
// In code (.ts, .tsx, .js and the sources inside a source map) only comments, strings and JSX text are copy: an
// identifier is not. Nothing is exempt: package.json is
// read whole, so it names no registry and `files` lists what ships rather than
// excluding internal docs by name.
// The real pack holds `dist` only after `npm run build`; without it the source the build compiles is read instead.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'
import { INTERNAL_FORMS, checkInternal, formatFinding } from './check-copy.mjs'

const root = path.resolve(import.meta.dirname, '..')

/** Files that hold no text. */
const BINARY = new Set(['.woff2', '.woff', '.ttf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico'])
const CODE = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.jsx'])

/** The files `npm pack` would put in the tarball, as paths from the package root. */
function packedFiles(dir) {
  const r = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: dir, encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`npm pack --dry-run failed (exit ${r.status}): ${r.stderr}`)
  const [pack] = JSON.parse(r.stdout)
  return pack.files.map((f) => f.path.split(path.sep).join('/')).sort()
}

/**
 * The copy in a source file: comments, string and template text and JSX text, every other character blanked to a
 * space so line numbers hold.
 */
function codeCopy(text, file) {
  const kind = /\.[cm]?tsx?$/.test(file) ? (file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : ts.ScriptKind.JSX
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind)
  const keep = new Uint8Array(text.length)
  const mark = (pos, end) => keep.fill(1, pos, end)
  const comments = (pos) => {
    for (const c of [...(ts.getLeadingCommentRanges(text, pos) ?? []), ...(ts.getTrailingCommentRanges(text, pos) ?? [])]) mark(c.pos, c.end)
  }
  const visit = (node) => {
    comments(node.getFullStart())
    comments(node.getEnd())
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) mark(node.getStart(source), node.getEnd())
    ts.forEachChild(node, visit)
  }
  visit(source)
  comments(source.getEnd())
  return Array.from(text, (ch, i) => (keep[i] || ch === '\n' ? ch : ' ')).join('')
}

/** What C26 finds in one shipped file, read as a reader of that kind of file sees it. */
function fileFindings(text, file) {
  const ext = path.extname(file)
  if (CODE.has(ext)) return checkInternal(codeCopy(text, file), { file })
  if (ext === '.map') {
    const map = JSON.parse(text)
    return (map.sourcesContent ?? []).flatMap((content, i) => (content ? checkInternal(codeCopy(content, map.sources?.[i] ?? 'source.tsx'), { file: `${file} → ${map.sources?.[i] ?? i}` }) : []))
  }
  return checkInternal(text, { file })
}

/**
 * Each relative link in a shipped markdown file whose target the package does not ship: a reader of the package (on
 * npmjs.com or in node_modules) would follow it to nothing. Links inside fenced code and code spans are text, not links.
 */
function brokenLinks(text, file, shipped) {
  const problems = []
  let fence = null
  text.split('\n').forEach((line, i) => {
    const f = /^\s*(`{3,}|~{3,})/.exec(line)
    if (f) {
      fence = fence === null ? f[1][0] : fence === f[1][0] ? null : fence
      return
    }
    if (fence !== null) return
    const prose = line.replace(/(`+)[^`]*?\1/g, '')
    const urls = [...prose.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g), ...prose.matchAll(/^ {0,3}\[[^\]]+\]:\s*(\S+)/g)].map((m) => m[1])
    for (const url of urls) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('#') || url.startsWith('/')) continue
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), url.replace(/[#?].*$/, '')))
      if (!shipped.has(target)) problems.push(`${file}:${i + 1}: links ${url}, and the package does not ship ${target}`)
    }
  })
  return problems
}

/**
 * Every problem in the package at dir: each C26 finding in a shipped text file, and each
 * link in a shipped markdown file to a file it does not ship.
 */
function packageProblems(dir) {
  const files = packedFiles(dir)
  const shipped = new Set(files)
  const text = files.filter((f) => !BINARY.has(path.extname(f))).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')])
  const copy = text.flatMap(([f, t]) => fileFindings(t, f)).map(formatFinding)
  const links = text.filter(([f]) => f.endsWith('.md')).flatMap(([f, t]) => brokenLinks(t, f, shipped))
  return [...copy, ...links]
}

describe('the shipped package', () => {
  const temps = []
  afterEach(() => {
    for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  })
  function fixture(files) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-package-contents-'))
    temps.push(dir)
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
      fs.writeFileSync(path.join(dir, rel), text)
    }
    return dir
  }
  const manifest = (extra = {}) => JSON.stringify({ name: '@example/pack', version: '1.0.0', license: 'MIT', files: ['src', 'docs', 'README.md'], ...extra }, null, 2)

  it('fails on an attribution, a tracker id and a private address, naming each', () => {
    const dir = fixture({
      'package.json': manifest(),
      'README.md': '# Pack\n\nThe bar is flat (Robin, 2026-11-27).\n',
      'src/Card/Card.module.css': '/* The card is flat (brickyard-74rv). */\n.card { border: 0 }\n',
      'src/Card/Card.tsx': "// Mirrors 10.1.2.3/brickyard\nexport const note = 'Asked for by an app lead'\n",
      'src/Card/meta.json': '{\n  "notes": ["Lives in /opt/workspaces/brickyard."]\n}\n',
    })
    const problems = packageProblems(dir)
    expect(problems.some((p) => p.startsWith('README.md:3 C26') && p.includes('(Robin, 2026-11-27)'))).toBe(true)
    expect(problems.some((p) => p.startsWith('src/Card/Card.module.css:1 C26') && p.includes('brickyard-74rv'))).toBe(true)
    expect(problems.some((p) => p.startsWith('src/Card/Card.tsx:1 C26') && p.includes('10.1.2.3'))).toBe(true)
    expect(problems.some((p) => p.startsWith('src/Card/Card.tsx:2 C26') && p.includes('"app lead"'))).toBe(true)
    expect(problems.some((p) => p.startsWith('src/Card/meta.json:2 C26') && p.includes('/opt/workspaces'))).toBe(true)
  }, 60_000)

  it('reads only the copy in code: identifiers pass, a comment naming a plan id fails', () => {
    const dir = fixture({
      'package.json': manifest(),
      'src/Plan/Plan.tsx': "const TASK = 3\nexport const left = TASK-1\n",
      'src/Tag/Tag.tsx': '// Asked for in TASK-1.1.\nexport const tag = 1\n',
    })
    expect(packageProblems(dir)).toEqual([expect.stringMatching(/^src\/Tag\/Tag\.tsx:1 C26 .*"TASK-1"/)])
  }, 60_000)

  it('fails on shipped text that links a file the package does not ship', () => {
    const dir = fixture({
      'package.json': manifest({ files: ['docs/GUIDE.md', 'src', 'README.md'] }),
      'README.md': '# Pack\n\nSee [the guide](docs/GUIDE.md), [the licence](LICENSE) and [notes](docs/NOTES.md#why).\n',
      'docs/GUIDE.md': '# Guide\n\nFindings: [the review](REVIEW.md). [Home](../README.md), `[kept](GONE.md)` in code.\n\n```\n[also kept](GONE.md)\n```\n',
      'docs/NOTES.md': '# Notes\n',
      LICENSE: 'MIT License\n',
    })
    const problems = packageProblems(dir)
    expect(problems).toContain('docs/GUIDE.md:3: links REVIEW.md, and the package does not ship docs/REVIEW.md')
    expect(problems).toContain('README.md:3: links docs/NOTES.md#why, and the package does not ship docs/NOTES.md')
    // LICENSE is shipped whatever `files` says (npm always packs it): a link to it stands; links inside code are text.
    expect(problems.filter((p) => p.includes(': links '))).toHaveLength(2)
  }, 60_000)

  it('reads package.json whole: a publishConfig naming the private registry fails', () => {
    const dir = fixture({ 'package.json': manifest({ publishConfig: { registry: 'https://10.1.2.3/api/packages/x/npm/' } }), 'README.md': '# Pack\n' })
    expect(packageProblems(dir)).toEqual([expect.stringMatching(/^package\.json:\d+ C26 .*10\.1\.2\.3/)])
  }, 60_000)

  it('ships the licence and the README, and every shipped text file passes', () => {
    const files = packedFiles(root)
    expect(files).toContain('LICENSE')
    expect(files).toContain('README.md')
    expect(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).license).toBe('MIT')
    expect(packageProblems(root)).toEqual([])
  }, 120_000)

  it('reads the forms check-copy holds, so the site and the package keep one list', () => {
    const names = INTERNAL_FORMS.map(([what]) => what)
    expect(names).toEqual(expect.arrayContaining(['a sign-off', 'a tracker id', 'a plan id', 'a private address']))
  })
})
