import { describe, expect, it } from 'vitest'
import { blocked, coverage, type Judged, type Mark, type Seen } from './covered'

const change = (id: string, over: Partial<Judged> = {}): Judged => ({ id, revision: '1', risk: { level: 'standard' }, reversibility: 'undoable', ...over })

/** Everything opened at its own revision, but for what a case says. */
const seen = (changes: readonly Judged[], over: { readonly unopened?: readonly string[]; readonly partial?: readonly string[]; readonly marks?: Readonly<Record<string, Mark>> } = {}): Seen => ({
  opened: new Map(changes.filter((c) => !over.unopened?.includes(c.id)).map((c) => [c.id, c.revision])),
  partial: new Set(over.partial ?? []),
  marks: new Map(Object.entries(over.marks ?? {})),
})
const cover = (changes: readonly Judged[], over: Parameters<typeof seen>[1] = {}) => {
  const { covered, leftOut } = coverage(changes, seen(changes, over))
  return { covered: [...covered], leftOut: Object.fromEntries(leftOut) }
}

describe('what "Approve all" covers', () => {
  it('nothing, of no changes', () => {
    expect(cover([])).toEqual({ covered: [], leftOut: {} })
  })

  it('only what was opened, whole, and at the revision it has now', () => {
    const changes = [change('a'), change('b'), change('c'), change('d', { revision: '2' })]
    const opened = new Map([['a', '1'], ['c', '1'], ['d', '1']])
    const { covered, leftOut } = coverage(changes, { opened, partial: new Set(['c']), marks: new Map() })
    expect([...covered]).toEqual(['a'])
    expect(Object.fromEntries(leftOut)).toEqual({ unopened: 2, partial: 1 })
  })

  it('never a high or unknown risk, nor what cannot be undone or may not be', () => {
    const changes = [
      change('a'),
      change('b', { risk: { level: 'high', reason: 'Money leaves the account.' } }),
      change('c', { risk: { level: 'unknown' } }),
      change('d', { reversibility: 'permanent' }),
      change('e', { reversibility: 'unknown' }),
    ]
    expect(cover(changes)).toEqual({ covered: ['a'], leftOut: { high: 1, 'unknown-risk': 1, permanent: 1, 'unknown-undo': 1 } })
  })

  it('a value the types do not allow is held back, not let through', () => {
    const odd = JSON.parse('{"id":"a","revision":"1","risk":{"level":"Low"},"reversibility":"yes"}') as Judged
    expect(cover([odd])).toEqual({ covered: [], leftOut: { 'unknown-risk': 1 } })
  })

  it.each(['approved', 'rejected', 'expired', 'stale', 'applying', 'applied', 'failed', 'skipped'] as const)('not one that is %s, and does not say it was left out', (status) => {
    expect(cover([change('a', { status }), change('b')])).toEqual({ covered: ['b'], leftOut: {} })
  })

  it('not one that is marked already', () => {
    expect(cover([change('a'), change('b'), change('c')], { marks: { a: 'reject', b: 'approve' } })).toEqual({ covered: ['c'], leftOut: {} })
  })

  it('a change whose need is unopened, rejected, risky, failed or not in the list is left out', () => {
    const needs = (need: string, ...rest: readonly Judged[]) => [change('b', { dependsOn: [need] }), ...rest]
    expect(cover(needs('a', change('a')), { unopened: ['a'] })).toEqual({ covered: [], leftOut: { unopened: 1, needs: 1 } })
    expect(cover(needs('a', change('a')), { marks: { a: 'reject' } })).toEqual({ covered: [], leftOut: { needs: 1 } })
    expect(cover(needs('a', change('a', { risk: { level: 'unknown' } })))).toEqual({ covered: [], leftOut: { 'unknown-risk': 1, needs: 1 } })
    expect(cover(needs('a', change('a', { status: 'failed' })))).toEqual({ covered: [], leftOut: { needs: 1 } })
    expect(cover(needs('gone'))).toEqual({ covered: [], leftOut: { needs: 1 } })
  })

  it('a need that is covered too, approved by hand, approved or applied is met', () => {
    const b = change('b', { dependsOn: ['a'] })
    expect(cover([b, change('a')]).covered).toEqual(['b', 'a'])
    expect(cover([b, change('a', { risk: { level: 'unknown' } })], { marks: { a: 'approve' } }).covered).toEqual(['b'])
    expect(cover([b, change('a', { status: 'approved' })]).covered).toEqual(['b'])
    expect(cover([b, change('a', { status: 'applied' })]).covered).toEqual(['b'])
  })

  it('a need approved by hand that cannot go itself is not met', () => {
    const changes = [change('c', { dependsOn: ['b'] }), change('b', { dependsOn: ['a'] }), change('a')]
    expect(cover(changes, { unopened: ['a'], marks: { b: 'approve' } })).toEqual({ covered: [], leftOut: { unopened: 1, needs: 1 } })
  })

  it('a broken chain falls as far as it was held up; the rest stays', () => {
    const changes = [change('a'), change('b', { dependsOn: ['a'], risk: { level: 'high', reason: 'It is public.' } }), change('c', { dependsOn: ['b'] }), change('d', { dependsOn: ['c'] }), change('e', { dependsOn: ['a'] })]
    expect(cover(changes)).toEqual({ covered: ['a', 'e'], leftOut: { high: 1, needs: 2 } })
  })

  it('changes that need each other go together or not at all; one that needs itself is no riddle', () => {
    const changes = [change('a', { dependsOn: ['b'] }), change('b', { dependsOn: ['a'] }), change('c', { dependsOn: ['c'] })]
    expect(cover(changes).covered).toEqual(['a', 'b', 'c'])
    expect(cover(changes, { unopened: ['b'] })).toEqual({ covered: ['c'], leftOut: { unopened: 1, needs: 1 } })
  })

  it('every waiting change with no mark is either covered or counted as left out', () => {
    const changes = Array.from({ length: 200 }, (_, i) =>
      change(`c${i}`, {
        risk: i % 7 === 0 ? { level: 'high', reason: 'x' } : { level: 'standard' },
        reversibility: i % 11 === 0 ? 'permanent' : 'undoable',
        dependsOn: i % 3 === 0 ? [`c${(i * 5) % 200}`, `c${(i * 13) % 200}`] : [],
      }),
    )
    const { covered, leftOut } = cover(changes, { unopened: changes.filter((_, i) => i % 5 === 0).map((c) => c.id) })
    expect(covered.length + Object.values(leftOut).reduce((n, k) => n + k, 0)).toBe(200)
    expect(covered.length).toBeGreaterThan(20)
  })

  it('a chain of 20,000 whose last need is missing costs one pass, not one for each', () => {
    const changes = Array.from({ length: 20_000 }, (_, i) => change(`c${i}`, { dependsOn: [`c${i + 1}`] }))
    const start = performance.now()
    expect(cover(changes)).toEqual({ covered: [], leftOut: { needs: 20_000 } })
    // The simple rule took 114 ms on 1,000: on 20,000 that is 45 s.
    expect(performance.now() - start).toBeLessThan(2000)
  })
})

describe('what cannot be sent', () => {
  const chain = [change('a'), change('b', { dependsOn: ['a'] }), change('c', { dependsOn: ['b'] })]
  const stuck = (changes: readonly Judged[], marks: Readonly<Record<string, Mark>>) => blocked(changes, new Map(Object.entries(marks)))

  it('a change marked to approve while its need is not, and all that need it', () => {
    expect(stuck(chain, { b: 'approve', c: 'approve' })).toEqual(['b', 'c'])
    expect(stuck(chain, { a: 'reject', b: 'approve' })).toEqual(['b'])
    expect(stuck(chain, { a: 'approve', b: 'approve', c: 'approve' })).toEqual([])
  })

  it('nothing that is rejected, undecided or decided before', () => {
    expect(stuck(chain, { b: 'reject' })).toEqual([])
    expect(stuck([change('a', { status: 'applied' }), change('b', { dependsOn: ['a'] })], { b: 'approve' })).toEqual([])
    expect(stuck([change('b', { dependsOn: ['a'], status: 'failed' })], { b: 'approve' })).toEqual([])
  })
})
