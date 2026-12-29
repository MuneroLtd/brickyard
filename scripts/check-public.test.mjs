// @vitest-environment node
// scripts/check-public.mjs on a small repository: what a push would publish holds no secret and nothing internal. Each
// credential is put together here from parts, so this file holds none.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { problemsIn } from './check-public.mjs'
import { internalWords, parseWords } from './internal-words.mjs'

const script = path.resolve(import.meta.dirname, 'check-public.mjs')
const WORDS = '# people\na person :: \\bRobin\\b\n\nauthor :: @build-box\\b\n'
const temps = []
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

/** A repository with one clean commit, and what adds another. */
function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'by-check-public-'))
  temps.push(dir)
  const git = (...args) => {
    const r = spawnSync('git', ['-c', 'user.name=A Person', '-c', 'user.email=a@example.test', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, encoding: 'utf8' })
    if (r.status !== 0) throw new Error(r.stderr)
    return r.stdout.trim()
  }
  const commit = (files, message = 'A change', ...extra) => {
    for (const [name, text] of Object.entries(files)) {
      if (text === null) fs.rmSync(path.join(dir, name))
      else fs.writeFileSync(path.join(dir, name), text)
    }
    git('add', '-A')
    git('commit', '-q', '--allow-empty', '-m', message, ...extra)
    return git('rev-parse', 'HEAD')
  }
  git('init', '-q', '-b', 'main')
  const first = commit({ 'a.txt': 'Plain words.\n' }, 'First')
  const run = (args = [], env = { INTERNAL_WORDS: WORDS }) => {
    const r = spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, ...env } })
    return { status: r.status, out: r.stdout + r.stderr }
  }
  return { dir, commit, run, first, git }
}

describe('check-public', () => {
  it('passes a clean repository, and cannot run without a list', () => {
    const { run, dir } = repo()
    expect(run(['--all', '--branch', 'main'])).toMatchObject({ status: 0 })
    expect(run([], {})).toMatchObject({ status: 2, out: expect.stringContaining('no internal word list') })
    expect(run([], { INTERNAL_WORDS_FILE: path.join(dir, 'gone') }).status).toBe(2)
    expect(run([], { INTERNAL_WORDS: '# nothing\n' }).status).toBe(2)
  })

  it('finds a word in a file, a file name, a message and a branch name, saying where', () => {
    const { commit, run, first } = repo()
    commit({ 'b.txt': 'One.\nRobin asked.\n', 'Robin.txt': 'x\n' }, 'For Robin')
    const r = run(['--since', first, '--branch', 'Robin'])
    expect(r.status).toBe(1)
    for (const where of ['b.txt:2: a person', 'Robin.txt (its name)', 'message line 1: a person', "the branch's name: a person"]) expect(r.out).toContain(where)
  })

  it('finds text a later commit removed, and an author on the list', () => {
    const { commit, run, first } = repo()
    commit({ 'b.txt': 'At 10.1.2.3.\n' })
    commit({ 'b.txt': null }, 'Remove it', '--author', 'Bot <bot@build-box>')
    expect(run().status).toBe(0)
    const r = run(['--since', first])
    expect(r.status).toBe(1)
    expect(r.out).toContain('b.txt: a private address')
    expect(r.out).not.toContain('10.1.2.3')
    expect(r.out).toContain('author or committer: author')
  })

  it('reads a tag: its message, its tagger and a commit only the tag reaches', () => {
    const { commit, run, git } = repo()
    git('checkout', '-q', '-b', 'side')
    commit({ 'c.txt': 'Robin was here.\n' })
    git('tag', '-a', 'note', '-m', 'For Robin')
    git('checkout', '-q', 'main')
    git('branch', '-q', '-D', 'side')
    expect(run().status).toBe(0)
    expect(run(['--tag', 'note']).out).toContain('tag note, message line 1: a person')
    const all = run(['--all'])
    expect(all.status).toBe(1)
    expect(all.out).toMatch(/commit [0-9a-f]{10}, c\.txt: a person/)
  })

  it('finds what a later commit hid: a line that looks like a header, and a name that was changed', () => {
    const { commit, run, first } = repo()
    commit({ 'b.txt': '++ Robin\n', 'Robin.txt': 'x\n' })
    commit({ 'b.txt': 'x\n', 'Robin.txt': null, 'c.txt': 'x\n' })
    expect(run().status).toBe(0)
    const { out } = run(['--since', first])
    expect(out).toContain('b.txt: a person')
    expect(out).toContain("a file's name: a person")
  })

  it('refuses a file it cannot read as text, but not a font', () => {
    const { commit, run } = repo()
    commit({ 'a.woff2': 'x\0y' })
    expect(run().status).toBe(0)
    commit({ 'b.txt': 'x\0y' })
    expect(run()).toMatchObject({ status: 1, out: expect.stringContaining('b.txt: a file that is not plain text') })
  })

  it('cannot run on a list with no author, or on two lists', () => {
    const { run } = repo()
    expect(run([], { INTERNAL_WORDS: 'a person :: Robin\n' }).status).toBe(2)
    expect(run([], { INTERNAL_WORDS: WORDS, INTERNAL_WORDS_FILE: '/dev/null' }).status).toBe(2)
  })

  it('names the kind of a secret and never prints it', () => {
    const token = `ghp${'_'}${'a1'.repeat(18)}`
    const { commit, run } = repo()
    commit({ 'b.txt': `token ${token}\n` })
    const r = run()
    expect(r.status).toBe(1)
    expect(r.out).toContain('b.txt:1: a GitHub token')
    expect(r.out).not.toContain(token)
  })

  it.each([
    ['a private key', ['-----BEGIN OPENSSH', 'PRIVATE KEY-----'].join(' ')],
    ['an npm token', `npm${'_'}${'a'.repeat(36)}`],
    ['an AWS key', `AKIA${'A'.repeat(16)}`],
    ['a password in an address', ['https://user', 'word@example.test/'].join(':')],
    ['a private key', ['-----BEGIN PGP', 'PRIVATE KEY BLOCK-----'].join(' ')],
    ['a value named as a secret', ['FORGE_TOKEN', '0a1b2c3d4e'.repeat(4)].join('=')],
    ['a registry token', ['//example.test/:_authTok', 'en=', 'ab12'.repeat(8)].join('')],
    ['a private address', '/home/robin/x'],
    ['a private address', '/root/site/x'],
    ['a plan id', 'TASK-1.2'],
  ])('finds %s', (what, text) => {
    expect(problemsIn(text, { where: String, words: [] }).map((p) => p.what)).toEqual([what])
  })

  it('leaves ordinary text alone', () => {
    const plain = 'Version 10.0.1, https://example.test/a:b, SC 2.5.5, 1.10.1.2.3 and op: none.'
    expect(problemsIn(plain, { where: String, words: [] })).toEqual([])
  })
})

describe('the internal word list', () => {
  it('ignores case where an entry asks for it', () => {
    const { words } = parseWords('a host :: (?i)zebra\na name :: Robin\n')
    const found = (text) => problemsIn(text, { where: String, words }).map((p) => p.what)
    expect(found('ZEBRA robin')).toEqual(['a host'])
  })

  it('refuses a line it cannot read, naming the line and not its text', () => {
    for (const bad of ['Robin', 'a person :: (', 'a person :: x*']) {
      expect(() => parseWords(`# list\n${bad}\n`)).toThrow(/line 2/)
    }
    expect(internalWords({})).toBeNull()
  })
})
