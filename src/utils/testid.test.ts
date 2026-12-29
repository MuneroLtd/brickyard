// The key mapping keyedTid applies (testIdKey): every id a widget registry or a page layout accepts becomes a test-ID
// part, one to one, and an id already on the scheme stays itself. A generated corpus (seeded, so a failure repeats)
// and every short id over the characters that matter check the properties; a fixed list checks the ids in use today.
import { describe, expect, it } from 'vitest'
import { fromTestIdKey, TEST_ID_PART_PATTERN, testIdKey } from './testid'

/** What a widget registry's type id or a layout's instance id may be (page-layout.schema.json, registry.ts). */
const REGISTRY_ID = /^[a-z0-9][a-z0-9.-]{0,60}$/

/** mulberry32: a small seeded generator, so the corpus is the same on every run. */
function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const DIGITS = '0123456789'
/** Weighted towards what the mapping must handle: the escape letter q, the marker k0, digits first, dots and hyphens. */
const FIRST = [...LETTERS, ...DIGITS, 'q', 'q', 'k', 'k', '2', '0']
const REST = [...LETTERS, ...DIGITS, '.', '.', '.', '-', '-', '-', 'q', 'q', 'k', '0']

function generated(count: number, seed: number): string[] {
  const random = seeded(seed)
  const pick = (from: readonly string[]): string => from[Math.floor(random() * from.length)] ?? 'a'
  const ids: string[] = []
  for (let n = 0; n < count; n++) {
    const length = 1 + Math.floor(random() ** 2 * 61)
    let id = pick(FIRST)
    while (id.length < length) id += pick(REST)
    if (random() < 0.1) id = `k0${id}`.slice(0, 61)
    ids.push(id)
  }
  return ids
}

/** Every id of up to three characters over a small alphabet that holds each case: letters, q, k, 0, a digit, . and -. */
function exhaustive(): string[] {
  const first = ['a', 'q', 'k', '0', '2']
  const rest = [...first, '.', '-']
  const ids: string[] = [...first]
  for (const a of first) for (const b of rest) ids.push(a + b)
  for (const a of first) for (const b of rest) for (const c of rest) ids.push(a + b + c)
  return ids
}

const corpus = [...new Set([...generated(12_000, 20261130), ...exhaustive()])]

describe('testIdKey: the mapping from a registry or layout id to a test-ID part', () => {
  it('covers a corpus of more than 10 000 distinct registry-valid ids', () => {
    expect(corpus.length).toBeGreaterThan(10_000)
    expect(corpus.every((id) => REGISTRY_ID.test(id))).toBe(true)
  })

  it('gives every id a part on the scheme', () => {
    expect(corpus.filter((id) => !TEST_ID_PART_PATTERN.test(testIdKey(id)))).toEqual([])
  })

  it('is one to one: no two ids give the same part', () => {
    const parts = new Map<string, string>()
    const collisions: string[] = []
    for (const id of corpus) {
      const part = testIdKey(id)
      const earlier = parts.get(part)
      if (earlier !== undefined && earlier !== id) collisions.push(`${earlier} and ${id} -> ${part}`)
      parts.set(part, id)
    }
    expect(collisions).toEqual([])
  })

  it('reads back: fromTestIdKey(testIdKey(id)) is the id', () => {
    expect(corpus.filter((id) => fromTestIdKey(testIdKey(id)) !== id)).toEqual([])
  })

  it('leaves an id on the scheme that does not start with k0 as it is', () => {
    const plain = corpus.filter((id) => TEST_ID_PART_PATTERN.test(id) && !id.startsWith('k0'))
    expect(plain.length).toBeGreaterThan(1000)
    expect(plain.filter((id) => testIdKey(id) !== id)).toEqual([])
  })

  it("escapes the rest behind k0: q as qq, '.' as qd, '-' as qh", () => {
    expect(testIdKey('2fa.status')).toBe('k02faqdstatus')
    expect(testIdKey('sales.24h')).toBe('k0salesqd24h')
    expect(testIdKey('a..b')).toBe('k0aqdqdb')
    expect(testIdKey('row-')).toBe('k0rowqh')
    expect(testIdKey('quiz.2')).toBe('k0qquizqd2')
    expect(testIdKey('k0rating')).toBe('k0k0rating')
    expect(testIdKey('a.b')).toBe('a.b')
  })
})

describe('plain widget ids stay as they are', () => {
  // Changing how one of these is written would change the test IDs an app already renders.
  const INSTANCE_IDS = ['waiting', 'next', 'recent', 'top-items']
  const TYPE_IDS = ['shop.waiting', 'shop.next', 'shop.recent', 'shop.top-items']

  it.each([...INSTANCE_IDS, ...TYPE_IDS])('%s is unchanged', (id) => {
    expect(testIdKey(id)).toBe(id)
  })
})
