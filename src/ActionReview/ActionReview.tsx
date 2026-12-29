'use client'
// ActionReview: a person approves or rejects one action before it runs (WCAG 3.3.6: checked, confirmed, or undone). It
// says what will be done, to what, with which effects and whether it can be undone, and none of these can be left out:
// a missing effect or an unknown is said in words. Whoever asked for the action is `requestedBy`; the component knows
// nothing more about them.
//
// - Every text is drawn as text and in full: nothing is cut short, since what is hidden cannot be approved.
// - No choice is made for the person: neither button takes focus by itself, no key approves, and nothing counts down
//   (2.2.3). An expiry the server sets is said in `statusDetail`.
// - Each button is described by the action and by whether it can be undone, so "Approve" is never read on its own.
// - One press is one call: from the press until the app answers, the choice counts as being sent.
// - Once decided the buttons go. Focus that was on one of them goes to the review itself, and the decision is announced
//   by a status region that was there before (4.1.3).
//
// The decision is only a request: the server decides who may approve, and checks that what runs is what was shown.
import { type ReactNode, useCallback, useId, useLayoutEffect, useRef } from 'react'
import { Button } from '../Button/Button'
import { AlertIcon, CheckIcon, CloseIcon, UndoIcon } from '../internal/icons'
import { Leaving } from '../internal/Leaving'
import { REVERSIBILITY_WORDS } from '../internal/oversight'
import { useChoice } from '../internal/useChoice'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './ActionReview.module.css'

export type ActionReviewReversibility = 'undoable' | 'permanent' | 'unknown'
export type ActionReviewStatus = 'waiting' | 'approved' | 'rejected' | 'expired'
export type ActionReviewChoice = 'approve' | 'reject'

/** The words ActionReview says itself. */
export interface ActionReviewWords {
  /** Before the target. @default Acts on */
  readonly target: string
  /** Before the effects. @default What it will do */
  readonly effects: string
  /** Before `requestedBy`. @default Asked for by */
  readonly requestedBy: string
  /** In place of the effects when the list is empty. @default No effects were given. */
  readonly noEffects: string
  /** @default Can be undone. */
  readonly undoable: string
  /** @default Cannot be undone. */
  readonly permanent: string
  /** @default Not known whether it can be undone. */
  readonly unknown: string
  /** On Approve while the choice is being sent. @default Approving… */
  readonly approving: string
  /** On Reject while the choice is being sent. @default Rejecting… */
  readonly rejecting: string
  /** @default Waiting for a decision */
  readonly waiting: string
  /** @default Approved */
  readonly approved: string
  /** @default Rejected */
  readonly rejected: string
  /** @default Expired */
  readonly expired: string
}

const WORDS: ActionReviewWords = {
  target: 'Acts on',
  effects: 'What it will do',
  requestedBy: 'Asked for by',
  noEffects: 'No effects were given.',
  ...REVERSIBILITY_WORDS,
  approving: 'Approving…',
  rejecting: 'Rejecting…',
  waiting: 'Waiting for a decision',
  approved: 'Approved',
  rejected: 'Rejected',
  expired: 'Expired',
}

export interface ActionReviewProps extends TestIdProps {
  /** What will be done, as the heading: "Delete 14 recordings". It names the review. */
  readonly action: string
  /** What it is done to: a name, a path, an address, in full. */
  readonly target: ReactNode
  /** What will be different afterwards, one line each. An empty list says that no effects were given. */
  readonly effects: readonly ReactNode[]
  /** Whether it can be undone. unknown is shown as plainly as permanent. */
  readonly reversibility: ActionReviewReversibility
  /** Who or what asks for it: a person, a service, an agent. */
  readonly requestedBy?: ReactNode
  /** The decision. The buttons show only while it is waiting. @default waiting */
  readonly status?: ActionReviewStatus
  /** A line under the decision: "By Mira Novak, 14:02", or an expiry the server set, as a time. */
  readonly statusDetail?: ReactNode
  /**
   * Called when Approve is pressed. Send the choice to the server, which decides. Neither button can be pressed again
   * until `pendingChoice` has come and gone, a new `error` or `status` comes, or the promise it returns ends. With no
   * promise and no `pendingChoice` that is five seconds at most.
   */
  readonly onApprove: () => void | Promise<unknown>
  /** Called when Reject is pressed, as `onApprove` is. */
  readonly onReject: () => void | Promise<unknown>
  /** The choice being sent: its button says so, and neither can be pressed. */
  readonly pendingChoice?: ActionReviewChoice | undefined
  /** Why the last choice was not taken. Announced; both buttons can be pressed again. */
  readonly error?: string | undefined
  /** What the approving button says. Name the act where you can: "Delete recordings". @default Approve */
  readonly approveLabel?: string
  /** What the rejecting button says. @default Reject */
  readonly rejectLabel?: string
  /** The heading's level, so the page's outline stays right. @default 3 */
  readonly headingLevel?: 2 | 3 | 4
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<ActionReviewWords>
}

const STATUS_ICON = { waiting: null, approved: CheckIcon, rejected: CloseIcon, expired: AlertIcon } as const

export function ActionReview({
  action,
  target,
  effects,
  reversibility,
  requestedBy,
  status = 'waiting',
  statusDetail,
  onApprove,
  onReject,
  pendingChoice,
  error,
  approveLabel = 'Approve',
  rejectLabel = 'Reject',
  headingLevel = 3,
  words,
  testId,
}: ActionReviewProps) {
  const H = `h${headingLevel}` as const
  const say = { ...WORDS, ...words }
  const id = useId()
  const headingId = `${id}-action`
  const undoId = `${id}-undo`
  const rootRef = useRef<HTMLDivElement>(null)
  const focusWasInChoices = useRef(false)
  const removed = useCallback((hadFocus: boolean) => {
    focusWasInChoices.current = hadFocus
  }, [])
  const waiting = status === 'waiting'
  useLayoutEffect(() => {
    if (waiting || !focusWasInChoices.current) return
    focusWasInChoices.current = false
    rootRef.current?.focus({ preventScroll: true })
  }, [waiting])
  const StatusIcon = STATUS_ICON[status]
  const UndoableIcon = reversibility === 'undoable' ? UndoIcon : AlertIcon
  const { pending, room, send } = useChoice<ActionReviewChoice>({ subject: action, status, isOpen: waiting, pendingChoice, error })
  const describedBy = `${headingId} ${undoId}`
  return (
    <div
      ref={rootRef}
      role="group"
      aria-labelledby={headingId}
      tabIndex={waiting ? undefined : -1}
      className={styles.review}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isPending: pending !== undefined, isDisabled: !waiting, isInvalid: Boolean(error) })}
      data-status={status}
    >
      <H id={headingId} className={styles.action} data-testid={tid(testId, 'action')}>
        {action}
      </H>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>{say.target}</dt>
          <dd data-testid={tid(testId, 'target')}>{target}</dd>
        </div>
        <div className={styles.fact}>
          <dt>{say.effects}</dt>
          <dd data-testid={tid(testId, 'effects')}>
            {effects.length === 0 ? (
              say.noEffects
            ) : (
              <ul className={styles.effects}>
                {effects.map((effect, i) => (
                  // Keyed by position: lines of text with no state of their own.
                  <li key={i}>{effect}</li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        {requestedBy ? (
          <div className={styles.fact}>
            <dt>{say.requestedBy}</dt>
            <dd data-testid={tid(testId, 'requested-by')}>{requestedBy}</dd>
          </div>
        ) : null}
      </dl>
      <p id={undoId} className={cx(styles.undo, reversibility !== 'undoable' && styles.heed)} data-reversibility={reversibility} data-testid={tid(testId, 'reversibility')}>
        <UndoableIcon size={18} />
        <span>{say[reversibility]}</span>
      </p>
      {/* Always there, so a failure is announced when it comes (4.1.3). Empty while a choice is sent, so the same words are
          announced again; their room stays, so the buttons do not move under a pointer. */}
      <div role="alert" className={styles.error} data-testid={tid(testId, 'error')}>
        {waiting && error && pending === undefined ? (
          <>
            <AlertIcon size={16} />
            <span>{error}</span>
          </>
        ) : null}
      </div>
      {room ? (
        <div aria-hidden="true" className={cx(styles.error, styles.room)}>
          <AlertIcon size={16} />
          <span>{room}</span>
        </div>
      ) : null}
      <div className={styles.foot}>
        <div className={styles.decision}>
          <div role="status" className={styles.status} data-testid={tid(testId, 'status')}>
            {StatusIcon ? <StatusIcon size={18} /> : null}
            <span>{say[status]}</span>
          </div>
          {statusDetail ? (
            <div className={styles.detail} data-testid={tid(testId, 'status-detail')}>
              {statusDetail}
            </div>
          ) : null}
        </div>
        {waiting ? (
          <Leaving onRemoved={removed} className={styles.choices}>
            <Button onPress={() => send('reject', onReject)} isPending={pending === 'reject'} isDisabled={pending === 'approve'} aria-describedby={describedBy} testId={tid(testId, 'reject')}>
              {pending === 'reject' ? say.rejecting : rejectLabel}
            </Button>
            <Button
              variant={reversibility === 'undoable' ? 'primary' : 'danger'}
              onPress={() => send('approve', onApprove)}
              isPending={pending === 'approve'}
              isDisabled={pending === 'reject'}
              aria-describedby={describedBy}
              testId={tid(testId, 'approve')}
            >
              {pending === 'approve' ? say.approving : approveLabel}
            </Button>
          </Leaving>
        ) : null}
      </div>
    </div>
  )
}
