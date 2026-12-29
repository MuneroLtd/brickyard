// What "Approve all" covers, and which changes cannot go because of what they need. Both ask one question: which is the
// largest set in which every change has all that it needs, in the set or done already? It starts from every candidate and
// takes away the ones that lack a need, then the ones that needed those, by a queue, so a chain of a thousand costs a
// thousand steps. Two changes that need each other go together or not at all.
import type { ChangeStatus, Risk, Reversibility } from '../internal/oversight'

/** What the rules read of a change. */
export interface Judged {
  readonly id: string
  readonly revision: string
  readonly risk: Risk
  readonly reversibility: Reversibility
  readonly dependsOn?: readonly string[] | undefined
  readonly status?: ChangeStatus | undefined
}

export type Mark = 'approve' | 'reject'

/** What a person has done with the changes. Each map is by id. */
export interface Seen {
  /** The revision at which a change was opened. */
  readonly opened: ReadonlyMap<string, string>
  /** Changes of which a part was not drawn. */
  readonly partial: ReadonlySet<string>
  readonly marks: ReadonlyMap<string, Mark>
}

export const statusOf = (change: Pick<Judged, 'status'>): ChangeStatus => change.status ?? 'waiting'

/** Allowed or done already: a change that needs it can go. */
const isMet = (change: Judged): boolean => change.status === 'applied' || change.status === 'approved'

/** The largest part of `candidates` in which every change has all that it needs, in that part or met already. */
export function closed(changes: readonly Judged[], candidates: ReadonlySet<string>): Set<string> {
  const set = new Set(candidates)
  const met = new Set(changes.filter(isMet).map((c) => c.id))
  const neededBy = new Map<string, string[]>()
  const queue: string[] = []
  const drop = (id: string) => {
    if (set.delete(id)) queue.push(id)
  }
  for (const change of changes) {
    if (!candidates.has(change.id)) continue
    for (const need of change.dependsOn ?? []) {
      if (met.has(need)) continue
      if (!candidates.has(need)) {
        drop(change.id)
        break
      }
      const list = neededBy.get(need)
      if (list) list.push(change.id)
      else neededBy.set(need, [change.id])
    }
  }
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) neededBy.get(id)?.forEach(drop)
  return set
}

/** Why a waiting change with no mark is not covered. The first that holds is said. */
export type LeftOutReason = 'high' | 'unknown-risk' | 'permanent' | 'unknown-undo' | 'unopened' | 'partial' | 'needs'
export const LEFT_OUT_REASONS: readonly LeftOutReason[] = ['unopened', 'partial', 'high', 'unknown-risk', 'permanent', 'unknown-undo', 'needs']

function heldBack(change: Judged, seen: Seen): LeftOutReason | undefined {
  // Opening it would not help these, so they are said first.
  if (change.risk.level === 'high') return 'high'
  if (change.risk.level !== 'standard') return 'unknown-risk'
  if (change.reversibility === 'permanent') return 'permanent'
  if (change.reversibility !== 'undoable') return 'unknown-undo'
  if (seen.opened.get(change.id) !== change.revision) return 'unopened'
  if (seen.partial.has(change.id)) return 'partial'
  return undefined
}

export interface Coverage {
  /** The ids that "Approve all" marks. */
  readonly covered: ReadonlySet<string>
  /** How many waiting, undecided changes it leaves out, by reason. */
  readonly leftOut: ReadonlyMap<LeftOutReason, number>
}

/** What "Approve all" covers: waiting, not marked, opened whole at this revision, of standard risk, undoable, and with all it needs. */
export function coverage(changes: readonly Judged[], seen: Seen): Coverage {
  const eligible = new Set<string>()
  const candidates = new Set<string>()
  const reasons = new Map<string, LeftOutReason>()
  for (const change of changes) {
    if (statusOf(change) !== 'waiting') continue
    const mark = seen.marks.get(change.id)
    // One that the person approved counts for the ones that need it, as far as it can go itself.
    if (mark === 'approve') candidates.add(change.id)
    if (mark !== undefined) continue
    const reason = heldBack(change, seen)
    if (reason === undefined) {
      eligible.add(change.id)
      candidates.add(change.id)
    } else reasons.set(change.id, reason)
  }
  const ready = closed(changes, candidates)
  const covered = new Set<string>()
  for (const id of eligible) {
    if (ready.has(id)) covered.add(id)
    else reasons.set(id, 'needs')
  }
  const leftOut = new Map<LeftOutReason, number>()
  for (const reason of reasons.values()) leftOut.set(reason, (leftOut.get(reason) ?? 0) + 1)
  return { covered, leftOut }
}

/** The changes marked to approve that cannot go, because something that they need is not approved. In the order of the list. */
export function blocked(changes: readonly Judged[], marks: ReadonlyMap<string, Mark>): readonly string[] {
  const approved = new Set(changes.filter((c) => statusOf(c) === 'waiting' && marks.get(c.id) === 'approve').map((c) => c.id))
  const ready = closed(changes, approved)
  return changes.filter((c) => approved.has(c.id) && !ready.has(c.id)).map((c) => c.id)
}
