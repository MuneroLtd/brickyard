// The words that must not be published: people, private hosts, other products. The list is itself internal, so it lives
// outside the repository: INTERNAL_WORDS holds it, or INTERNAL_WORDS_FILE names a file that does. One entry a line,
//
//   what it is :: regular expression
//
// An expression that starts with (?i) ignores case. Blank lines and lines starting with # are skipped. An entry named `author` is matched against the author and committer
// of each commit, and nothing else. Readers: scripts/check-copy.mjs (published copy, when a list is given) and
// scripts/check-public.mjs (everything a push would publish; a missing list fails it).
import fs from 'node:fs'

/**
 * @typedef {readonly [what: string, pattern: RegExp]} Form
 * @param {string} text
 * @returns {{ words: Form[], authors: Form[] }}
 */
export function parseWords(text) {
  /** @type {Form[]} */
  const words = []
  /** @type {Form[]} */
  const authors = []
  text.split('\n').forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return
    const at = line.indexOf(' :: ')
    const what = line.slice(0, at).trim()
    const source = line.slice(at + 4).trim()
    if (at < 1 || !source) throw new Error(`the internal word list, line ${i + 1}: write "what it is :: regular expression"`)
    let pattern
    try {
      pattern = source.startsWith('(?i)') ? new RegExp(source.slice(4), 'gi') : new RegExp(source, 'g')
    } catch {
      throw new Error(`the internal word list, line ${i + 1}: not a regular expression`)
    }
    if (pattern.test('')) throw new Error(`the internal word list, line ${i + 1}: matches the empty text`)
    pattern.lastIndex = 0
    ;(what === 'author' ? authors : words).push([what, pattern])
  })
  return { words, authors }
}

/**
 * The list the environment gives, or null when it gives none. An unreadable or empty list is an error, never "no list".
 * @param {Record<string, string | undefined>} [env]
 */
export function internalWords(env = process.env) {
  const file = env.INTERNAL_WORDS_FILE
  if (env.INTERNAL_WORDS && file) throw new Error('set INTERNAL_WORDS or INTERNAL_WORDS_FILE, not both')
  const text = env.INTERNAL_WORDS || (file ? fs.readFileSync(file, 'utf8') : '')
  if (!text) {
    if (file) throw new Error('the internal word list is empty')
    return null
  }
  const list = parseWords(text)
  if (list.words.length === 0) throw new Error('the internal word list holds no words')
  return list
}

/** Addresses that only work inside a private network or on one machine (/home/node is the Node image's own). Generic, so they are no secret. */
export const PRIVATE_ADDRESS = /(?<![\d.])(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(?!\.?\d)|(?<![\w.])\/home\/(?!node\b)[a-z][\w-]*|(?<![\w.])\/opt\/workspaces\b|(?<![\w.])\/(?:root|Users)\/[\w.-]+|(?<![\d.])100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}(?!\.?\d)|\b[\w-]+\.(?:lan|internal)\b(?!\.?[\w(])/g
