import { ACTOR_WORDS, type ActorWords, REVERSIBILITY_WORDS, type ReversibilityWords, RISK_WORDS, type RiskWords } from '../internal/oversight'

/** The words ChangeSet says itself. A word in braces stands for the value in its place. */
export interface ChangeSetWords extends ActorWords, RiskWords, ReversibilityWords {
  /** @default {count} changes */
  readonly changes: string
  /** @default 1 change */
  readonly change: string
  /** After the number of changes, while some have not been opened. @default {count} not opened */
  readonly notOpenedCount: string
  /** @default No changes to review. */
  readonly empty: string
  /** Before the target. @default Acts on */
  readonly target: string
  /** Before the effects. @default What it will do */
  readonly effects: string
  /** In place of the effects when the list is empty. @default No effects were given. */
  readonly noEffects: string
  /** Before who asks for it. @default Asked for by */
  readonly requestedBy: string
  /** Before the changes that must come first. @default Needs */
  readonly needs: string
  /** @default A change that is not in this list */
  readonly needsMissing: string
  /** The button that opens a change that another one needs. Its name goes on with the title. @default Open it */
  readonly openNeed: string
  /** On a change marked to approve whose need is not approved. @default Needs a change that is not approved */
  readonly needsUnmet: string
  /** Where a waiting change stands. @default Not opened */
  readonly notOpened: string
  /** @default Opened, not decided */
  readonly opened: string
  /** @default Changed since you opened it */
  readonly changedSince: string
  /** A mark that has not been sent. @default To approve */
  readonly toApprove: string
  /** A mark that has not been sent. @default To reject */
  readonly toReject: string
  /** @default Approved */
  readonly approved: string
  /** @default Rejected */
  readonly rejected: string
  /** @default Expired */
  readonly expired: string
  /** @default Out of date */
  readonly stale: string
  /** Under a change that is out of date. @default The target changed after this was proposed. It must be proposed again. */
  readonly staleReason: string
  /** @default Applying… */
  readonly applying: string
  /** @default Applied */
  readonly applied: string
  /** @default Failed */
  readonly failed: string
  /** @default Not run */
  readonly skipped: string
  /** The name of the three choices. @default Your decision */
  readonly decision: string
  /** @default Not decided */
  readonly undecided: string
  /** @default Approve */
  readonly approve: string
  /** @default Reject */
  readonly reject: string
  /** @default This changed after you opened it. You are reading the old version. */
  readonly oldVersion: string
  /** @default Show the new version */
  readonly showNew: string
  /** @default Only a part of this change is shown. */
  readonly partial: string
  /** @default Open next: {title} */
  readonly next: string
  /** @default Show {count} more */
  readonly showMore: string
  /** @default {count} of {total} shown */
  readonly shown: string
  /** @default Approve the {count} you have opened */
  readonly approveOpened: string
  /** The same button with nothing to cover. @default Approve what you have opened */
  readonly approveNone: string
  /** @default Nothing you have opened can be approved together. */
  readonly nothingToApprove: string
  /** @default Left out: {list}. */
  readonly leftOut: string
  /** @default {count} not opened */
  readonly leftUnopened: string
  /** @default {count} shown only in part */
  readonly leftPartial: string
  /** @default {count} high risk */
  readonly leftHigh: string
  /** @default {count} with a risk not known */
  readonly leftUnknownRisk: string
  /** @default {count} that cannot be undone */
  readonly leftPermanent: string
  /** @default {count} not known to be undoable */
  readonly leftUnknownUndo: string
  /** @default {count} waiting for another change */
  readonly leftNeeds: string
  /** @default Reject all {count} */
  readonly rejectAll: string
  /** @default Reject all {count}, {unopened} not opened */
  readonly rejectAllUnopened: string
  /** Once some are marked. @default Reject the other {count} */
  readonly rejectRest: string
  /** Once some are marked. @default Reject the other {count}, {unopened} not opened */
  readonly rejectRestUnopened: string
  /** @default Clear choices */
  readonly clear: string
  /** @default {approved} to approve, {rejected} to reject, {undecided} not decided */
  readonly tally: string
  /** Before the titles that will be approved. @default You are about to approve */
  readonly toSend: string
  /** @default If one fails, the rest are not run. */
  readonly ifStops: string
  /** @default If one fails, the others still run. */
  readonly ifContinues: string
  /** @default If one fails, all of them are undone. */
  readonly ifUndoesAll: string
  /** @default Not known what happens to the others if one fails. */
  readonly ifUnknown: string
  /** @default Send decisions */
  readonly send: string
  /** @default Sending… */
  readonly sending: string
  /** Why Send does nothing yet. @default Mark a change first. */
  readonly nothingMarked: string
  /** Why Send does nothing yet. @default “{title}” needs a change that is not approved. */
  readonly sendBlocked: string
  /** The parts of the result, in the order they are said. @default {count} applied */
  readonly countApplied: string
  /** @default {count} being applied */
  readonly countApplying: string
  /** @default {count} failed */
  readonly countFailed: string
  /** @default {count} not run */
  readonly countSkipped: string
  /** @default {count} approved */
  readonly countApproved: string
  /** @default {count} rejected */
  readonly countRejected: string
  /** @default {count} out of date */
  readonly countStale: string
  /** @default {count} expired */
  readonly countExpired: string
  /** @default Try again */
  readonly retry: string
  /** @default Trying again… */
  readonly retrying: string
  /** Announced after Approve all. @default {count} marked to approve, {left} left out. */
  readonly saidApproved: string
  /** Announced after Reject all. @default {count} marked to reject. */
  readonly saidRejected: string
  /** Announced after Clear choices. @default No choices are marked. */
  readonly saidCleared: string
  /** Announced. @default {count} changes were added. */
  readonly saidAdded: string
  /** Announced. @default 1 change was added. */
  readonly saidAddedOne: string
  /** Announced. @default {title} changed since you opened it. */
  readonly saidChanged: string
  /** Announced at once, for the first that fails. @default Failed: {title} */
  readonly saidFailed: string
}

export const WORDS: ChangeSetWords = {
  ...ACTOR_WORDS,
  ...RISK_WORDS,
  ...REVERSIBILITY_WORDS,
  changes: '{count} changes',
  change: '1 change',
  notOpenedCount: '{count} not opened',
  empty: 'No changes to review.',
  target: 'Acts on',
  effects: 'What it will do',
  noEffects: 'No effects were given.',
  requestedBy: 'Asked for by',
  needs: 'Needs',
  needsMissing: 'A change that is not in this list',
  openNeed: 'Open it',
  needsUnmet: 'Needs a change that is not approved',
  notOpened: 'Not opened',
  opened: 'Opened, not decided',
  changedSince: 'Changed since you opened it',
  toApprove: 'To approve',
  toReject: 'To reject',
  approved: 'Approved',
  rejected: 'Rejected',
  expired: 'Expired',
  stale: 'Out of date',
  staleReason: 'The target changed after this was proposed. It must be proposed again.',
  applying: 'Applying…',
  applied: 'Applied',
  failed: 'Failed',
  skipped: 'Not run',
  decision: 'Your decision',
  undecided: 'Not decided',
  approve: 'Approve',
  reject: 'Reject',
  oldVersion: 'This changed after you opened it. You are reading the old version.',
  showNew: 'Show the new version',
  partial: 'Only a part of this change is shown.',
  next: 'Open next: {title}',
  showMore: 'Show {count} more',
  shown: '{count} of {total} shown',
  approveOpened: 'Approve the {count} you have opened',
  approveNone: 'Approve what you have opened',
  nothingToApprove: 'Nothing you have opened can be approved together.',
  leftOut: 'Left out: {list}.',
  leftUnopened: '{count} not opened',
  leftPartial: '{count} shown only in part',
  leftHigh: '{count} high risk',
  leftUnknownRisk: '{count} with a risk not known',
  leftPermanent: '{count} that cannot be undone',
  leftUnknownUndo: '{count} not known to be undoable',
  leftNeeds: '{count} waiting for another change',
  rejectAll: 'Reject all {count}',
  rejectAllUnopened: 'Reject all {count}, {unopened} not opened',
  rejectRest: 'Reject the other {count}',
  rejectRestUnopened: 'Reject the other {count}, {unopened} not opened',
  clear: 'Clear choices',
  tally: '{approved} to approve, {rejected} to reject, {undecided} not decided',
  toSend: 'You are about to approve',
  ifStops: 'If one fails, the rest are not run.',
  ifContinues: 'If one fails, the others still run.',
  ifUndoesAll: 'If one fails, all of them are undone.',
  ifUnknown: 'Not known what happens to the others if one fails.',
  send: 'Send decisions',
  sending: 'Sending…',
  nothingMarked: 'Mark a change first.',
  sendBlocked: '“{title}” needs a change that is not approved.',
  countApplied: '{count} applied',
  countApplying: '{count} being applied',
  countFailed: '{count} failed',
  countSkipped: '{count} not run',
  countApproved: '{count} approved',
  countRejected: '{count} rejected',
  countStale: '{count} out of date',
  countExpired: '{count} expired',
  retry: 'Try again',
  retrying: 'Trying again…',
  saidApproved: '{count} marked to approve, {left} left out.',
  saidRejected: '{count} marked to reject.',
  saidCleared: 'No choices are marked.',
  saidAdded: '{count} changes were added.',
  saidAddedOne: '1 change was added.',
  saidChanged: '{title} changed since you opened it.',
  saidFailed: 'Failed: {title}',
}
