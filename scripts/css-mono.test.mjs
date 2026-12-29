// The part of `npm run css:check` that keeps the mono face from joining signs (scripts/css-mono.mjs).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { joinedSigns, monoTokens } from './css-mono.mjs'

const root = path.resolve(import.meta.dirname, '..')
const TOKENS = monoTokens(['--font-mono: "Mono", monospace; --type-data: 400 1rem/1.4 var(--font-mono); --type-body: 400 1rem/1.5 var(--font-body);'])
const wrong = (css) => joinedSigns(css, TOKENS).map((w) => w.selector)

describe('a rule that sets the mono face', () => {
  it('knows the type tokens that carry it, from the themes', () => {
    expect([...TOKENS]).toEqual(['--font-mono', '--type-data'])
  })

  it.each([
    ['the family alone', '.a { font-family: var(--font-mono); }'],
    ['the shorthand', '.a { font: 400 1rem/1.5 var(--font-mono); }'],
    ['a type token', '.a { font: var(--type-data); }'],
    ['with a fallback', '.a { font-family: var(--font-mono, monospace) }'],
    ['said before the shorthand, which puts it back', '.a { font-variant-ligatures: no-contextual; font: var(--type-data); }'],
    ['said only in a comment', '.a { font: var(--type-data); /* font-variant-ligatures: no-contextual; */ }'],
    ['said in a rule inside it only', '.a { font: var(--type-data); &:hover { font-variant-ligatures: no-contextual; } }'],
  ])('fails without it: %s', (_, css) => {
    expect(wrong(css)).toEqual(['.a'])
  })

  it.each([
    ['said after', '.a { font: var(--type-data); font-variant-ligatures: no-contextual; }'],
    ['another face', '.a { font: var(--type-body); }'],
    ['a face set again to another', '.a { font: var(--type-data); font: var(--type-body); }'],
    ['the token itself', ':root { --type-data: 400 1rem var(--font-mono); --x: var(--type-data); }'],
  ])('passes: %s', (_, css) => {
    expect(wrong(css)).toEqual([])
  })

  it('is found inside a layer and a condition, at its own line', () => {
    expect(joinedSigns('@layer x {\n  /* two\n  lines */\n  @media print {\n    .b,\n    .c {\n      color: red;\n      font: var(--type-data);\n    }\n  }\n}', TOKENS)).toEqual([{ selector: '.b, .c', line: 5 }])
  })
})

describe('npm run css:check', () => {
  let folder
  afterEach(() => {
    if (folder) fs.rmSync(folder, { recursive: true, force: true })
  })

  it('fails on such a rule, naming its file and line', () => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'css-mono-'))
    for (const p of ['scripts/check-css-tokens.mjs', 'scripts/css-mono.mjs']) {
      fs.mkdirSync(path.dirname(path.join(folder, p)), { recursive: true })
      fs.copyFileSync(path.join(root, p), path.join(folder, p))
    }
    const write = (p, css) => {
      fs.mkdirSync(path.dirname(path.join(folder, p)), { recursive: true })
      fs.writeFileSync(path.join(folder, p), css)
    }
    write('src/styles/theme-one.css', ':root { --type-data: 400 1rem var(--font-mono); }')
    write('src/Code/Code.module.css', '.code {\n  font: var(--type-data);\n}\n')
    write('apps/site/src/page.css', '.block { font-family: var(--font-mono); }')
    let said = ''
    try {
      execFileSync(process.execPath, ['scripts/check-css-tokens.mjs'], { cwd: folder, stdio: 'pipe' })
    } catch (e) {
      said = String(e.stderr)
    }
    expect(said).toContain('src/Code/Code.module.css:1: .code')
    expect(said).toContain('apps/site/src/page.css:1: .block')
  })
})
