// ChangeSet: many proposed changes, reviewed together. A person opens each one, marks it to approve or to reject, and then
// sends the marks. Nothing leaves the page before that, so a wrong press costs nothing (WCAG 3.3.6: checked before it is
// sent).
//
// - A change counts as opened when the person pressed the button named by its title and all of it was then in the page, at
//   the revision it has now. The press is the same event for a mouse, a finger, a key, a switch and a screen reader; no
//   scrolling, focus or time is asked of anyone. It never says "read" or "reviewed": nobody can know that.
// - "Approve all" says how many it covers, and covers only waiting changes that were opened whole, of standard risk, that
//   can be undone and have all they need (covered.ts). There is no button that opens everything.
// - A change with a new revision loses its mark. If it is being read, the old text stays until the new one is asked for.
// - One control that goes takes no focus with it: focus goes to the change it was in, the next one, or the result.
// - Every text is drawn as text and in full.
//
// It displays and collects decisions. The server decides who may approve, checks each revision, and runs its own copy.
import type { ReactNode } from 'react'
import type { Actor, ChangeStatus, Reversibility, Risk } from '../internal/oversight'
import type { TestIdProps } from '../utils'
import { ChangeSetView } from './ChangeSetView'
import type { Mark } from './covered'
import type { ChangeSetWords } from './words'

export type { ChangeSetWords } from './words'

/** One proposed change. */
export interface Change {
  /** A stable id (data-key). */
  readonly id: string
  /**
   * The version of the change. Give it a new one whenever anything a person reads in it is different: the marks and
   * "opened" belong to a revision.
   */
  readonly revision: string
  /** What will be done: "Raise the price of 12 products". It names the change and its buttons. */
  readonly title: string
  /** What it is done to: a name, a path, an address, in full. */
  readonly target: string
  /** What will be different afterwards, one line each. An empty list says that no effects were given. */
  readonly effects: readonly string[]
  /** Whether it can be undone. */
  readonly reversibility: Reversibility
  /** How risky it is, from what your system knows. A high risk needs its reason. */
  readonly risk: Risk
  /** Who asks for it. */
  readonly requestedBy?: Actor | undefined
  /** The change itself: a DiffView, a table, a picture. It is put in the page when the change is first opened. */
  readonly details?: ReactNode
  /** `details` leaves a part out, so the change does not count as opened. A DiffView says this by itself. @default false */
  readonly isDetailsPartial?: boolean | undefined
  /** The ids of the changes that must come first. */
  readonly dependsOn?: readonly string[] | undefined
  /** Where it stands, from the server. Only a waiting change can be marked. @default waiting */
  readonly status?: ChangeStatus | undefined
  /** A line under the change: why it failed, who applied it and when. */
  readonly statusDetail?: ReactNode
}

/** What is sent for one change. The revision lets the server check what the person saw. */
export interface ChangeDecision {
  readonly id: string
  readonly revision: string
  readonly choice: Mark
}

export type ChangeSetIfOneFails = 'stops' | 'continues' | 'undoes-all' | 'unknown'

export interface ChangeSetProps extends TestIdProps {
  /** Its name: "Changes to the spring price list". Give this or `labelledBy`. */
  readonly label?: string
  /** The id of a visible heading that names it. */
  readonly labelledBy?: string
  /** The changes, in order. The first 50 are drawn, and 50 more at each press. */
  readonly changes: readonly Change[]
  /** How many there are, when `changes` holds only the ones loaded so far. */
  readonly total?: number
  /** What your server does with the rest when one fails. Said before the decisions are sent. */
  readonly ifOneFails: ChangeSetIfOneFails
  /**
   * Called with the marks when Send is pressed. Send can not be pressed again until the promise it returns ends,
   * `isSending` has come and gone, a new `error` comes, or one of the changes gets another status.
   * Without a promise it is held for five seconds at most.
   */
  readonly onSend: (decisions: readonly ChangeDecision[]) => void | Promise<unknown>
  /** Called with the id of a failed change whose Try again is pressed. Without it there is no such button. */
  readonly onRetry?: (ids: readonly string[]) => void | Promise<unknown>
  /** The decisions are being sent. @default false */
  readonly isSending?: boolean
  /** Why the last send was not taken. Announced; the marks are kept. */
  readonly error?: string | undefined
  /** Under the list: a LoadMore, when more changes can be loaded. */
  readonly foot?: ReactNode
  /** The level of the changes' headings, so the page's outline stays right. @default 3 */
  readonly headingLevel?: 2 | 3 | 4
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<ChangeSetWords>
}

export function ChangeSet(props: ChangeSetProps) {
  return <ChangeSetView {...props} start={undefined} />
}
