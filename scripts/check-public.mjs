// check-public.mjs: everything a push to a public repository would publish holds no secret and nothing internal.
//
//   node scripts/check-public.mjs                      the tracked files of HEAD
//   node scripts/check-public.mjs --since <ref>        and each commit after <ref>: its message, its author and committer,
//                                                      and every line it adds, so text removed again later is still found
//   node scripts/check-public.mjs --all                and every commit a branch or a tag reaches, and each tag's message:
//                                                      a mirror sends every tag, with the commits behind it
//   node scripts/check-public.mjs --branch <name>      and a branch's name
//   node scripts/check-public.mjs --tag <name>         and a tag's name and message
//
// The internal words come from the environment (scripts/internal-words.mjs). A missing list exits 2: a check that could
// not run is never a pass. A finding prints where it is and what kind it is, never the text: a CI log is no place for it. Exit 1 on a finding.
// Only Node's own modules, so it runs before npm ci.
import { spawnSync } from 'node:child_process'
import { internalWords, PRIVATE_ADDRESS } from './internal-words.mjs'
import { isMain } from './is-main.mjs'

/** @typedef {{ where: string, what: string }} Problem */

/** Credentials by their published formats. */
export const SECRETS = [
  ['a private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----/g],
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b/g],
  ['an npm token', /\bnpm_[A-Za-z0-9]{36}\b/g],
  ['an AWS key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
  ['a Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/g],
  ['an API key', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}/g],
  ['a GitLab token', /\bglpat-[A-Za-z0-9_-]{20,}/g],
  ['a 1Password token', /\bops_[A-Za-z0-9_-]{40,}/g],
  ['a Stripe key', /\b[rs]k_live_[A-Za-z0-9]{16,}/g],
  ['a Google key', /\bAIza[A-Za-z0-9_-]{35}/g],
  ['a signed token', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g],
  ['a registry token', /_authToken=(?!\$)[A-Za-z0-9+/=_-]{16,}/g],
  // A long value given to a name that says it is secret. A 40-character hex token has no other mark of its own.
  ['a value named as a secret', /(?<!_auth)(?:token|secret|passw(?:or)?d|api_?key)["']?\s*[:=]\s*["']?(?=[A-Za-z_+/=-]*\d)[A-Za-z0-9_+/=-]{24,}/gi],
  ['a password in an address', /\bhttps?:\/\/[^\s/:@'"`$<{]+:[^\s/@'"`$<{]+@/g],
]

const INTERNAL = [
  ['a private address', PRIVATE_ADDRESS],
  ['a plan id', /\b(?:TASK|TC)-\d+[a-z]?\.\d/g],
  ['a password manager path', /\bop:\/\/[A-Za-z]/g],
]

/** The kinds of file that hold no readable text. Any other file with a NUL byte is a finding, since nobody can read it here. */
const BINARY = /\.(?:woff2|png|jpe?g|webp|avif|gif|ico)$/i

/** The tests of the checkers name plan ids and private addresses on purpose. Secrets and the word list hold there too. */
const FIXTURES = new Set(['scripts/check-copy.test.mjs', 'scripts/check-public.test.mjs', 'scripts/package-contents.test.mjs', 'scripts/remote-work.test.mjs'])

/**
 * @param {string} text
 * @param {{ where: (line: number) => string, words: readonly (readonly [string, RegExp])[], file?: string }} options
 * @returns {Problem[]}
 */
export function problemsIn(text, { where, words, file }) {
  /** @type {Problem[]} */
  const found = []
  const shown = FIXTURES.has(file ?? '') ? words : [...words, ...INTERNAL]
  text.split('\n').forEach((line, i) => {
    for (const [what, pattern] of SECRETS) for (const _ of line.matchAll(pattern)) found.push({ where: where(i + 1), what })
    for (const [what, pattern] of shown) for (const _ of line.matchAll(pattern)) found.push({ where: where(i + 1), what })
  })
  return found
}

/** Every problem in the repository at root. */
export function publicProblems({ root, list, commits = null, branch = null, tags = [] }) {
  const git = (args) => {
    const r = spawnSync('git', args, { cwd: root, maxBuffer: 1 << 30 })
    if (r.status !== 0) throw new Error(`git ${args[0]} failed: ${r.stderr}`)
    return r.stdout
  }
  /** @type {Problem[]} */
  const found = []
  const files = git(['ls-tree', '-r', '-z', '--name-only', 'HEAD']).toString('utf8').split('\0').filter(Boolean)
  for (const file of files) {
    found.push(...problemsIn(file, { where: () => `${file} (its name)`, words: list.words }))
    const bytes = git(['cat-file', 'blob', `HEAD:${file}`])
    if (BINARY.test(file)) continue
    if (bytes.includes(0)) found.push({ where: file, what: 'a file that is not plain text' })
    else found.push(...problemsIn(bytes.toString('utf8'), { where: (n) => `${file}:${n}`, words: list.words, file }))
  }
  if (branch !== null) found.push(...problemsIn(branch, { where: () => "the branch's name", words: list.words }))
  for (const tag of tags) {
    found.push(...problemsIn(tag, { where: () => 'a tag, its name', words: list.words }))
    // An annotated tag is an object of its own: its tagger, then its message.
    if (git(['cat-file', '-t', `refs/tags/${tag}`]).toString('utf8').trim() !== 'tag') continue
    const [head, ...body] = git(['cat-file', 'tag', `refs/tags/${tag}`]).toString('utf8').split('\n\n')
    found.push(...problemsIn(body.join('\n\n'), { where: (n) => `tag ${tag}, message line ${n}`, words: list.words }))
    found.push(...problemsIn(head, { where: () => `tag ${tag}, tagger`, words: list.authors }))
  }
  if (commits !== null) {
    for (const sha of git(['rev-list', ...commits]).toString('utf8').split('\n').filter(Boolean)) {
      const at = `commit ${sha.slice(0, 10)}`
      found.push(...problemsIn(git(['log', '-1', '--format=%B', sha]).toString('utf8'), { where: (n) => `${at}, message line ${n}`, words: list.words }))
      const people = git(['log', '-1', '--format=%an <%ae>%n%cn <%ce>', sha]).toString('utf8')
      found.push(...problemsIn(people, { where: () => `${at}, author or committer`, words: list.authors }))
      let file = ''
      let header = true
      for (const line of git(['show', '--format=', '--unified=0', '--no-color', '--no-ext-diff', '--no-renames', '--src-prefix=a/', '--dst-prefix=b/', '-m', sha]).toString('utf8').split('\n')) {
        if (line.startsWith('diff --git ')) {
          header = true
          file = line.replace(/^.* "?b\//, '').replace(/"$/, '')
          found.push(...problemsIn(file, { where: () => `${at}, a file's name`, words: list.words }))
        } else if (line.startsWith('@@')) header = false
        else if (header && line.startsWith('Binary files ') && !BINARY.test(file)) found.push({ where: `${at}, ${file}`, what: 'a file that is not plain text' })
        else if (!header && line.startsWith('+')) found.push(...problemsIn(line.slice(1), { where: () => `${at}, ${file}`, words: list.words, file }))
      }
    }
  }
  return found
}

function main(argv) {
  const value = (name) => {
    const at = argv.indexOf(name)
    if (at === -1) return null
    if (!argv[at + 1]) throw new Error(`${name} needs a value`)
    return argv[at + 1]
  }
  const list = internalWords()
  if (list === null) throw new Error('no internal word list: set INTERNAL_WORDS or INTERNAL_WORDS_FILE')
  if (list.authors.length === 0) throw new Error('the internal word list has no "author" entry')
  const since = value('--since')
  const all = argv.includes('--all')
  const commits = all ? ['HEAD', '--branches', '--tags'] : since === null ? null : ['HEAD', `^${since}`]
  const named = value('--tag')
  const every = () => spawnSync('git', ['tag', '--list'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
  const found = publicProblems({ root: process.cwd(), list, commits, branch: value('--branch'), tags: all ? every() : named === null ? [] : [named] })
  for (const p of found.slice(0, 200)) console.error(`${p.where}: ${p.what}`)
  if (found.length > 200) console.error(`and ${found.length - 200} more`)
  console.log(found.length === 0 ? 'check-public: nothing internal and no secret' : `check-public: ${found.length} problem(s)`)
  return found.length === 0 ? 0 : 1
}

if (isMain(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (error) {
    console.error(`check-public could not run: ${error instanceof Error ? error.message : error}`)
    process.exitCode = 2
  }
}
