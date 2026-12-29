// StepList: the steps of one run in order (an import, a report, a set-up), each with its status in words, and a
// summary line above them that names the step the run is on, so a phone's first screen says it whatever the list's
// length. An `ol` of `li` (React Aria has no list base), the `ol` carrying role="list" because Safari drops the list
// role from a list drawn with no bullets. Read-only: nothing in it is focusable but the links an app puts in a step's
// meta, and it announces nothing (the app's StatusLine says what changed, WCAG 4.1.3).
// - status: done, current, next, failed or stopped (`data-status` on each step); a step that waits on a person is `current`,
//   the app's `stateText` ("Waiting for you") and the link in its meta its signal.
// - the state word is on screen on every step ("Done", "In progress", "Not started", "Failed", "Stopped", or
//   the step's own `stateText`), so the status never rests on the marker or the tint (WCAG 1.4.1).
// - aria-current="step" on at most one step: the current one; with none, the failed or stopped step the run ended on; with
//   neither (every step done, or none started), on none.
// - the root's data-state through dataStateFrom (P7's one precedence): pending while a step is current, loading
//   while busy, error with a failed step and none current, success when every step is done, empty with no steps.
// - with no steps the root holds the words, never an empty `ol`: the empty words, or while busy the loading words
//   for assistive tech over skeleton rows (as RowList).
import type { ReactNode } from 'react'
import { Icon } from '../Icon'
import { Skeleton } from '../Skeleton'
import { FailureSlot } from '../internal/FailureSlot'
import { hasFailure } from '../internal/hasFailure'
import loading from '../internal/loading.module.css'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './StepList.module.css'

/** Where a step is: finished, the one the run is on (running, or waiting on a person), not started, failed, or cut off
    because the run was stopped. */
export type StepStatus = 'done' | 'current' | 'next' | 'failed' | 'stopped'

/** One step of the run. */
export interface Step {
  /** The stable id of the step (data-key): "import", "render-pdf". Never an index. */
  readonly id: string
  /** What the step does, in words: "Import 2,480 orders". The summary line repeats it. */
  readonly name: string
  readonly status: StepStatus
  /** The step's state word, replacing the default for its status: "Running", "Waiting for you". Shown as written, in
      the step and in the summary (never re-cased). */
  readonly stateText?: string | undefined
  /** What else the step shows, under its word: times, counts, a Progress, a line saying why it failed. A step's
      action is the app's Link put straight in `meta` as its own line (not inside a paragraph): it gets a 44 px target. */
  readonly meta?: ReactNode
}

/** What a summary sentence is handed about a step. */
export interface StepListSummaryStep {
  /** Its place in the run, from 1. */
  readonly number: number
  readonly name: string
  /** Its state word as shown on the step (its `stateText`, or the default for its status). */
  readonly word: string
}

/** The summary line's sentences. Each is a function of the step it names and the run's size, so an app words or
    translates them; any left out keep the English default. */
export interface StepListSummaryText {
  /** A step is current: "Step 4 of 6: Import 2,480 orders, Running." */
  readonly current: (step: StepListSummaryStep, total: number) => string
  /** No step is current and the run ended on a failed or a stopped step: "Stopped at step 4 of 6: Import 2,480 orders,
      Failed." The default leaves out a word that would only say Stopped again. */
  readonly stopped: (step: StepListSummaryStep, total: number) => string
  /** Each other failed step, a sentence after the first: "Step 3 failed: Check the product images." */
  readonly failed: (step: StepListSummaryStep, total: number) => string
  /** Every step done: "All 6 steps done." */
  readonly allDone: (total: number) => string
  /** No step started: "6 steps, none started yet." */
  readonly notStarted: (total: number) => string
  /** No step current, the last one run done, some still to start: "3 of 6 steps done." */
  readonly partway: (done: number, total: number) => string
}

const steps = (n: number) => (n === 1 ? '1 step' : `${n} steps`)

/** The default state word for each status. */
export const STEP_STATUS_TEXT: Readonly<Record<StepStatus, string>> = {
  done: 'Done',
  current: 'In progress',
  next: 'Not started',
  failed: 'Failed',
  stopped: 'Stopped',
}

/** The English sentences, each ending with a full stop. */
export const STEP_LIST_SUMMARY_TEXT: StepListSummaryText = {
  current: (s, total) => `Step ${s.number} of ${total}: ${s.name}, ${s.word}.`,
  stopped: (s, total) => `Stopped at step ${s.number} of ${total}: ${s.name}${s.word === STEP_STATUS_TEXT.stopped ? '' : `, ${s.word}`}.`,
  failed: (s) => `Step ${s.number} failed: ${s.name}.`,
  allDone: (total) => (total === 1 ? 'The step is done.' : `All ${total} steps done.`),
  notStarted: (total) => `${steps(total)}, none started yet.`,
  partway: (done, total) => `${done} of ${steps(total)} done.`,
}

export interface StepListProps extends TestIdProps {
  /** The steps, in order. */
  readonly steps: readonly Step[]
  /** The list's accessible name: "Steps of the order import". @default Steps */
  readonly label?: string
  /** The steps are loading: aria-busy. With no steps yet, skeleton rows and the loading words; steps on screen stay, under a striped bar. */
  readonly isBusy?: boolean
  /** The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it. */
  readonly error?: ReactNode
  /** The summary line's sentences, any of them; the rest keep the English defaults (STEP_LIST_SUMMARY_TEXT). */
  readonly summaryText?: Partial<StepListSummaryText>
  /** What a run with no steps says. @default No steps yet. */
  readonly emptyText?: ReactNode
  /** What a run loading with no steps yet says to assistive tech. @default Loading the steps… */
  readonly loadingText?: ReactNode
}

const wordOf = (s: Step) => s.stateText ?? STEP_STATUS_TEXT[s.status]

/** Which step carries aria-current="step" (-1: none), and the summary's sentences. */
function readRun(list: readonly Step[], text: StepListSummaryText): { readonly currentIndex: number; readonly sentences: readonly string[]; readonly failed: boolean } {
  const total = list.length
  const said = (i: number): StepListSummaryStep => {
    const s = list[i] as Step
    return { number: i + 1, name: s.name, word: wordOf(s) }
  }
  const failedAt = list.flatMap((s, i) => (s.status === 'failed' ? [i] : []))
  const others = (except: number) => failedAt.filter((i) => i !== except).map((i) => text.failed(said(i), total))
  const current = list.findIndex((s) => s.status === 'current')
  if (current >= 0) return { currentIndex: current, sentences: [text.current(said(current), total), ...others(-1)], failed: failedAt.length > 0 }
  // No step current: the run ended on the last step that ran (the last one not `next`).
  const last = list.findLastIndex((s) => s.status !== 'next')
  const ending = list[last]?.status
  if (ending === 'failed' || ending === 'stopped') return { currentIndex: last, sentences: [text.stopped(said(last), total), ...others(last)], failed: failedAt.length > 0 }
  const done = list.filter((s) => s.status === 'done').length
  const first = done === total ? text.allDone(total) : last < 0 ? text.notStarted(total) : text.partway(done, total)
  return { currentIndex: -1, sentences: [first, ...others(-1)], failed: failedAt.length > 0 }
}

const MARKS: Partial<Record<StepStatus, 'check' | 'alert'>> = { done: 'check', failed: 'alert' }

export function StepList({ steps: list, label = 'Steps', isBusy = false, error, summaryText, emptyText = 'No steps yet.', loadingText = 'Loading the steps…', testId }: StepListProps) {
  const failed = hasFailure(error)
  const state = dataStateFrom({
    isPending: list.some((s) => s.status === 'current'),
    isLoading: isBusy,
    isInvalid: failed || list.some((s) => s.status === 'failed'),
    isSuccess: list.length > 0 && list.every((s) => s.status === 'done'),
    isEmpty: list.length === 0,
  })
  const busy = isBusy || undefined

  if (list.length === 0) {
    // No steps: the words, never an empty list. While busy, skeleton rows hold the list's shape for the eye.
    return (
      <div className={styles.root} aria-busy={busy} data-testid={tid(testId)} data-state={state}>
        {failed ? (
          <FailureSlot isBusy={isBusy} testId={testId}>{error}</FailureSlot>
        ) : isBusy ? (
          <>
            <p className="by-visually-hidden" data-testid={tid(testId, 'loading')}>
              {loadingText}
            </p>
            <ul className={styles.list} aria-hidden="true">
              {['70%', '55%', '80%', '45%'].map((width) => (
                <li key={width} className={styles.skeleton}>
                  <span className={styles.skeletonMark} />
                  <Skeleton width={width} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className={styles.words} data-testid={tid(testId, 'empty')}>
            {emptyText}
          </p>
        )}
      </div>
    )
  }

  const run = readRun(list, { ...STEP_LIST_SUMMARY_TEXT, ...summaryText })
  const [first, ...more] = run.sentences
  return (
    <div className={cx(styles.root, loading.refreshable)} aria-busy={busy} data-testid={tid(testId)} data-state={state} data-refreshing={busy}>
      {failed ? <FailureSlot isBusy={isBusy} testId={testId} over>{error}</FailureSlot> : null}
      <p className={styles.summary} data-testid={tid(testId, 'summary')} data-failed={run.failed ? '' : undefined}>
        {first}
        {more.map((sentence, i) => (
          <span key={`${String(i)}:${sentence}`} className={styles.more}>
            {' '}
            {sentence}
          </span>
        ))}
      </p>
      <ol role="list" className={styles.list} aria-label={label}>
        {list.map((s, i) => {
          const mark = MARKS[s.status]
          const hasMeta = s.meta !== undefined && s.meta !== null
          return (
            <li key={s.id} className={styles.step} data-testid={tid(testId, 'step')} data-key={s.id} data-status={s.status} aria-current={i === run.currentIndex ? 'step' : undefined}>
              <span className={styles.marker} aria-hidden="true">
                {mark !== undefined ? <Icon name={mark} size="xs" /> : null}
              </span>
              <div className={styles.main}>
                <div className={styles.head}>
                  <span className={styles.name}>{s.name}</span>
                  <span className="by-visually-hidden">, </span>
                  <span className={styles.state} data-testid={tid(testId, 'step.state')}>
                    {wordOf(s)}
                  </span>
                  {hasMeta ? <span className="by-visually-hidden">, </span> : null}
                </div>
                {hasMeta ? (
                  <div className={styles.meta} data-testid={tid(testId, 'step.meta')}>
                    {s.meta}
                  </div>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
