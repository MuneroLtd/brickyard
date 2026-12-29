// What a person has done with a set of changes, and what becomes of it when the app hands over a new list. Pure: ChangeSet
// holds one Review and moves it on with these.
//
// - A mark, and "opened", belong to one revision. A new revision takes both away.
// - A change that is open when its revision changes keeps the version that is being read, until the person asks for the
//   new one: text is never swapped under a reader.
// - Content is drawn from the first press on, and never before: a closed panel can be opened by find in page and by a
//   link to a text, and neither is a press.
import type { Mark } from './covered'
import { statusOf } from './covered'
import type { Change } from './ChangeSet'

export interface Review {
  /** The list this was last brought in line with. */
  readonly changes: readonly Change[]
  /** The changes that were opened: the version whose content is in the page. */
  readonly drawn: ReadonlyMap<string, Change>
  readonly expanded: ReadonlySet<string>
  readonly marks: ReadonlyMap<string, Mark>
  /** The changes that have a new revision since they were opened. */
  readonly outdated: ReadonlySet<string>
  /** The changes whose answer is awaited: the ones last sent, or tried again. */
  readonly asked: ReadonlySet<string>
  /** Goes up each time one of those gets another status. */
  readonly answers: number
}

export const startReview = (changes: readonly Change[]): Review => ({
  changes,
  drawn: new Map(),
  expanded: new Set(),
  marks: new Map(),
  outdated: new Set(),
  asked: new Set(),
  answers: 0,
})

/** What a new list brought, for what is announced. */
export interface News {
  readonly added: number
  /** Titles of changes that had been opened and have a new revision. */
  readonly changed: readonly string[]
  /** The title of the first change that has failed since the last list. */
  readonly failed: string | undefined
}

const without = <T>(set: ReadonlySet<T>, item: T): Set<T> => {
  const next = new Set(set)
  next.delete(item)
  return next
}

/** The review, in line with a new list, and what is new in it. */
export function follow(review: Review, changes: readonly Change[]): { readonly review: Review; readonly news: News } {
  const before = new Map(review.changes.map((c) => [c.id, c]))
  const drawn = new Map(review.drawn)
  const expanded = new Set(review.expanded)
  const marks = new Map(review.marks)
  const outdated = new Set(review.outdated)
  const changed: string[] = []
  let added = 0
  let failed: string | undefined
  let isAnswered = false
  const ids = new Set<string>()
  for (const change of changes) {
    const { id } = change
    ids.add(id)
    const was = before.get(id)
    if (!was) {
      added += 1
      continue
    }
    const isMoved = statusOf(was) !== statusOf(change)
    if (isMoved && change.status === 'failed') failed ??= change.title
    if (isMoved && review.asked.has(id)) isAnswered = true
    if (was.revision !== change.revision || statusOf(change) !== 'waiting') marks.delete(id)
    const seen = drawn.get(id)
    if (!seen) continue
    if (seen.revision === change.revision) {
      drawn.set(id, change)
      outdated.delete(id)
      continue
    }
    if (!outdated.has(id)) changed.push(seen.title)
    outdated.add(id)
    if (!expanded.has(id)) drawn.delete(id)
  }
  for (const id of before.keys()) {
    if (ids.has(id)) continue
    drawn.delete(id)
    expanded.delete(id)
    marks.delete(id)
    outdated.delete(id)
    if (review.asked.has(id)) isAnswered = true
  }
  return {
    review: { changes, drawn, expanded, marks, outdated, asked: review.asked, answers: review.answers + (isAnswered ? 1 : 0) },
    news: { added: review.changes.length === 0 ? 0 : added, changed, failed },
  }
}

/** Opened by a press, or shut. Opened, it is drawn as it is now. */
export function toggle(review: Review, change: Change, isExpanded: boolean): Review {
  const { id } = change
  if (!isExpanded) {
    // An old version that is shut is gone: the next press opens the new one.
    const isOld = review.outdated.has(id)
    const drawn = new Map(review.drawn)
    if (isOld) drawn.delete(id)
    return { ...review, expanded: without(review.expanded, id), drawn }
  }
  return { ...review, expanded: new Set(review.expanded).add(id), drawn: new Map(review.drawn).set(id, change), outdated: without(review.outdated, id) }
}

export function mark(review: Review, ids: Iterable<string>, choice: Mark | undefined): Review {
  const marks = new Map(review.marks)
  for (const id of ids) {
    if (choice === undefined) marks.delete(id)
    else marks.set(id, choice)
  }
  return { ...review, marks }
}
