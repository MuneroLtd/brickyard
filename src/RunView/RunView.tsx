'use client'
// RunView: a piece of work that goes on by itself, and the controls a person has over it. A StepList, a LogView or anything
// else that shows the work is its content.
//
// - It never says Stopped because Stop was pressed, nor after a time. A press says that it asks; the run is Stopping when
//   the server has taken that, and Stopped when the server says that it has halted. Pause is the same.
// - Stop is there for as long as the run may do something, and no other control that is waiting for an answer holds it.
// - Pause and Resume are one button, so focus stays on it. When a control goes, focus goes to the run and never to Try
//   again, which starts something new.
// - Only the newest status is announced: no steps, no log lines, no time and no cost.
//
// It shows and asks. The server stops the work, keeps the cost limit, and is the only one to know that it has stopped.
import { type ReactNode, useId, useMemo, useRef, useState } from 'react'
import { useLocale } from 'react-aria-components'
import { Button } from '../Button/Button'
import { apart } from '../internal/fill'
import { AlertIcon } from '../internal/icons'
import { ACTOR_WORDS, type Actor, type ActorWords, type RunStatus } from '../internal/oversight'
import { ActorName, type Fact, Facts } from '../internal/OversightParts'
import { useChoice } from '../internal/useChoice'
import { useKeptFocus } from '../internal/useKeptFocus'
import { instantInWords } from '../internal/zonedTime'
import { Tag, type TagProps } from '../Tag/Tag'
import { dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './RunView.module.css'

export type RunViewChoice = 'pause' | 'resume' | 'stop' | 'retry'

/** The words RunView says itself. */
export interface RunViewWords extends ActorWords {
  /** @default Queued */
  readonly queued: string
  /** @default Running */
  readonly running: string
  /** @default Waiting for you */
  readonly waiting: string
  /** @default Pausing… */
  readonly pausing: string
  /** @default Paused */
  readonly paused: string
  /** @default Stopping… */
  readonly stopping: string
  /** @default Stopped */
  readonly stopped: string
  /** @default Done */
  readonly done: string
  /** @default Failed */
  readonly failed: string
  /** Under Stopping, when there is no `statusDetail`. @default Work in progress may still finish. */
  readonly stoppingDetail: string
  /** @default Pause */
  readonly pause: string
  /** On the button until the server has taken it. @default Asking it to pause… */
  readonly askingPause: string
  /** @default Resume */
  readonly resume: string
  /** @default Asking it to go on… */
  readonly askingResume: string
  /** @default Stop */
  readonly stop: string
  /** @default Asking it to stop… */
  readonly askingStop: string
  /** @default Try again */
  readonly retry: string
  /** @default Starting again… */
  readonly askingRetry: string
  /** Before the reason, when it was not taken. @default Not paused. */
  readonly notPaused: string
  /** @default Not resumed. */
  readonly notResumed: string
  /** @default Not stopped. */
  readonly notStopped: string
  /** @default Not started again. */
  readonly notRetried: string
  /** After Not stopped and Not paused, while it runs. @default It is still running. */
  readonly stillRunning: string
  /** @default Started by */
  readonly startedBy: string
  /** @default Started at */
  readonly startedAt: string
  /** @default Took */
  readonly took: string
  /** @default Cost so far */
  readonly costSoFar: string
  /** Once it has ended. @default Cost */
  readonly cost: string
  /** @default Limit */
  readonly costLimit: string
}

const WORDS: RunViewWords = {
  ...ACTOR_WORDS,
  queued: 'Queued',
  running: 'Running',
  waiting: 'Waiting for you',
  pausing: 'Pausing…',
  paused: 'Paused',
  stopping: 'Stopping…',
  stopped: 'Stopped',
  done: 'Done',
  failed: 'Failed',
  stoppingDetail: 'Work in progress may still finish.',
  pause: 'Pause',
  askingPause: 'Asking it to pause…',
  resume: 'Resume',
  askingResume: 'Asking it to go on…',
  stop: 'Stop',
  askingStop: 'Asking it to stop…',
  retry: 'Try again',
  askingRetry: 'Starting again…',
  notPaused: 'Not paused.',
  notResumed: 'Not resumed.',
  notStopped: 'Not stopped.',
  notRetried: 'Not started again.',
  stillRunning: 'It is still running.',
  startedBy: 'Started by',
  startedAt: 'Started at',
  took: 'Took',
  costSoFar: 'Cost so far',
  cost: 'Cost',
  costLimit: 'Limit',
}

export interface RunViewProps extends TestIdProps {
  /** What the run does: "Import the March orders". It names the run. */
  readonly name: string
  /** Where it stands, from the server. Set `stopped` only when the server says that the work has halted. */
  readonly status: RunStatus
  /** The time zone of its times, as an IANA name: Europe/London. */
  readonly timeZone: string
  /** A line under the status: what a stop leaves behind, why it failed, what it waits for. */
  readonly statusDetail?: ReactNode
  /** Who started it. */
  readonly startedBy?: Actor | undefined
  /** When it started, as an ISO instant: 2026-12-26T14:02:00Z. */
  readonly startedAt?: string | undefined
  /** When it ended, as an ISO instant. How long it took is said once it is there. */
  readonly endedAt?: string | undefined
  /** What it has cost, as you write it: "£0.42". Change it at each step, not each second. */
  readonly cost?: string | undefined
  /** The most it may cost, as you write it. Your server keeps it. */
  readonly costLimit?: string | undefined
  /** Without it there is no Pause. Return the request's promise: the button waits until it ends. Without a promise it is held for five seconds at most. */
  readonly onPause?: () => void | Promise<unknown>
  /** Without it there is no Resume. */
  readonly onResume?: () => void | Promise<unknown>
  /** Without it there is no Stop. It is there while the run is queued, running, waiting, pausing or paused. */
  readonly onStop?: () => void | Promise<unknown>
  /** Without it there is no Try again. It is there once the run has failed or stopped. */
  readonly onRetry?: () => void | Promise<unknown>
  /** The requests that are on their way, when your app keeps them itself. */
  readonly pending?: readonly RunViewChoice[] | undefined
  /** The request that was not taken, and why. Announced at once; its button can be pressed again. */
  readonly error?: { readonly choice: RunViewChoice; readonly reason: string } | undefined
  /** What shows the work: a StepList, a LogView. */
  readonly children?: ReactNode
  /** The level of the name's heading, so the page's outline stays right. @default 3 */
  readonly headingLevel?: 2 | 3 | 4
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<RunViewWords>
}

const LOOK: Record<RunStatus, Pick<TagProps, 'tone' | 'dot' | 'pulse'>> = {
  queued: { dot: 'hollow' },
  running: { pulse: true },
  waiting: { tone: 'warning' },
  pausing: {},
  paused: { dot: 'hollow' },
  stopping: {},
  stopped: { dot: 'hollow' },
  done: { tone: 'success' },
  failed: { tone: 'danger' },
}
const CAN_STOP: readonly RunStatus[] = ['queued', 'running', 'waiting', 'pausing', 'paused']
const HAS_ENDED: readonly RunStatus[] = ['stopped', 'done', 'failed']
/** What is announced: news a person can act on. Running is, only when it was paused. */
const NEWS: readonly RunStatus[] = ['waiting', 'paused', 'stopping', 'stopped', 'done']
const NOT_TAKEN = { pause: 'notPaused', resume: 'notResumed', stop: 'notStopped', retry: 'notRetried' } as const

/** "4 min 12 sec", in the reader's language. Only the two largest units: nobody needs the seconds of three hours. */
function lengthInWords(from: string | undefined, to: string | undefined, locale: string): string | undefined {
  const seconds = Math.round((new Date(to ?? '').getTime() - new Date(from ?? '').getTime()) / 1000)
  if (Number.isNaN(seconds) || seconds < 0) return undefined
  const parts = [
    ['day', Math.floor(seconds / 86_400)],
    ['hour', Math.floor(seconds / 3600) % 24],
    ['minute', Math.floor(seconds / 60) % 60],
    ['second', seconds % 60],
  ] as const
  const first = parts.findIndex(([, n]) => n > 0)
  const said = first === -1 ? parts.slice(-1) : parts.slice(first, first + 2).filter(([, n], i) => i === 0 || n > 0)
  return said.map(([unit, n]) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(n)).join(' ')
}

function instantOf(at: string, timeZone: string, locale: string): string {
  const instant = new Date(at)
  // One that cannot be read is shown as it came.
  return Number.isNaN(instant.getTime()) ? at : instantInWords(instant, timeZone, locale)
}

export function RunView({
  name,
  status,
  timeZone,
  statusDetail,
  startedBy,
  startedAt,
  endedAt,
  cost,
  costLimit,
  onPause,
  onResume,
  onStop,
  onRetry,
  pending = [],
  error,
  children,
  headingLevel = 3,
  words,
  testId,
}: RunViewProps) {
  const say = useMemo(() => ({ ...WORDS, ...words }), [words])
  const { locale } = useLocale()
  const base = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  // Stop has a hold of its own: a pause that never answers must not keep a person from stopping the run.
  const canStop = onStop !== undefined && CAN_STOP.includes(status)
  const stopping = useChoice<'stop'>({ subject: name, status, isOpen: canStop, pendingChoice: pending.includes('stop') ? 'stop' : undefined, error: error?.choice === 'stop' ? error.reason : undefined })
  const rest = useChoice<Exclude<RunViewChoice, 'stop'>>({
    subject: name,
    status,
    isOpen: !(status === 'pausing' || status === 'stopping'),
    pendingChoice: pending.find((choice) => choice !== 'stop'),
    error: error && error.choice !== 'stop' ? error.reason : undefined,
  })

  // ---------- what is announced ----------
  const [before, setBefore] = useState(status)
  const [polite, setPolite] = useState({ text: '', n: 0 })
  const [urgent, setUrgent] = useState({ text: '', n: 0 })
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes"). Only the newest is kept.
  if (before !== status) {
    setBefore(status)
    const text = `${apart(name)}: ${say[status]}${typeof statusDetail === 'string' ? ` (${statusDetail})` : ''}`
    const isNews = NEWS.includes(status) || (status === 'running' && (before === 'paused' || before === 'pausing'))
    setPolite((last) => ({ text: isNews ? text : '', n: last.n + 1 }))
    setUrgent((last) => ({ text: status === 'failed' ? text : '', n: last.n + 1 }))
  }

  const onHold = useKeptFocus({ rootRef, ids: [], find: () => null, rest: () => rootRef.current })

  // ---------- the controls ----------
  const hasPause = (onPause !== undefined && (status === 'running' || status === 'pausing')) || (onResume !== undefined && status === 'paused')
  const turn = status === 'paused' ? 'resume' : 'pause'
  const isTurning = status === 'pausing' || rest.pending === turn
  const turnWords = status === 'pausing' ? say.pausing : isTurning ? (turn === 'pause' ? say.askingPause : say.askingResume) : turn === 'pause' ? say.pause : say.resume
  const hasRetry = onRetry !== undefined && (status === 'failed' || status === 'stopped')
  const isAsking = stopping.pending !== undefined || rest.pending !== undefined
  const isErrorShown = error !== undefined && (error.choice === 'stop' ? stopping.pending === undefined : rest.pending === undefined)

  const ended = HAS_ENDED.includes(status)
  const took = ended ? lengthInWords(startedAt, endedAt, locale) : undefined
  const facts: readonly Fact[] = [
    ...(startedBy ? [{ id: 'by', label: say.startedBy, value: <ActorName actor={startedBy} words={say} /> }] : []),
    ...(startedAt ? [{ id: 'at', label: say.startedAt, value: <time dir="auto" dateTime={startedAt}>{instantOf(startedAt, timeZone, locale)}</time> }] : []),
    ...(took ? [{ id: 'took', label: say.took, value: took }] : []),
    ...(cost ? [{ id: 'cost', label: ended ? say.cost : say.costSoFar, value: cost }] : []),
    ...(costLimit ? [{ id: 'limit', label: say.costLimit, value: costLimit }] : []),
  ]
  const detail = statusDetail ?? (status === 'stopping' ? say.stoppingDetail : undefined)
  const state = dataStateFrom({
    isPending: isAsking || status === 'queued' || status === 'running' || status === 'pausing' || status === 'stopping',
    isInvalid: status === 'failed',
    isSuccess: status === 'done',
  })
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4'
  return (
    <div ref={rootRef} role="group" aria-labelledby={`${base}-name`} tabIndex={-1} className={styles.run} data-testid={tid(testId)} data-state={state} data-status={status}>
      <div className={styles.head}>
        <div className={styles.title}>
          <Heading id={`${base}-name`} className={styles.name} data-testid={tid(testId, 'name')}>
            <bdi>{name}</bdi>
          </Heading>
          <span data-testid={tid(testId, 'status')}>
            <Tag shape="pill" {...LOOK[status]}>
              {say[status]}
            </Tag>
          </span>
        </div>
        {detail ? (
          <div id={`${base}-detail`} className={styles.detail} data-testid={tid(testId, 'status-detail')}>
            {detail}
          </div>
        ) : null}
        {hasPause || canStop || hasRetry ? (
          <div className={styles.controls} onFocus={() => onHold(null)}>
            {hasPause ? (
              <Button
                key="turn"
                onPress={() => {
                  const handler = turn === 'pause' ? onPause : onResume
                  if (handler) rest.send(turn, handler)
                }}
                isPending={isTurning}
                testId={turn === 'pause' ? tid(testId, 'pause') : tid(testId, 'resume')}
              >
                {turnWords}
              </Button>
            ) : null}
            {canStop ? (
              <Button key="stop" onPress={() => stopping.send('stop', onStop)} isPending={stopping.pending !== undefined} {...(detail ? { 'aria-describedby': `${base}-detail` } : {})} testId={tid(testId, 'stop')}>
                {stopping.pending ? say.askingStop : say.stop}
              </Button>
            ) : null}
            {hasRetry ? (
              <Button key="retry" onPress={() => rest.send('retry', onRetry)} isPending={rest.pending === 'retry'} testId={tid(testId, 'retry')}>
                {rest.pending === 'retry' ? say.askingRetry : say.retry}
              </Button>
            ) : null}
          </div>
        ) : null}
        {/* Always there, so a failure is announced when it comes (4.1.3). */}
        <div role="alert" className={styles.error} data-testid={tid(testId, 'error')}>
          {isErrorShown ? (
            <>
              <AlertIcon size={16} />
              <span>
                {say[NOT_TAKEN[error.choice]]} {(error.choice === 'stop' || error.choice === 'pause') && status === 'running' ? `${say.stillRunning} ` : ''}
                <bdi>{error.reason}</bdi>
              </span>
            </>
          ) : null}
        </div>
      </div>
      {facts.length > 0 ? (
        <div className={styles.facts} data-testid={tid(testId, 'facts')}>
          <Facts facts={facts} />
        </div>
      ) : null}
      {children ? (
        <div className={styles.body} data-testid={tid(testId, 'body')}>
          {children}
        </div>
      ) : null}
      <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'announced')}>
        {polite.text ? <span key={polite.n}>{polite.text}</span> : null}
      </span>
      <span role="alert" className="by-visually-hidden" data-testid={tid(testId, 'announced-failure')}>
        {urgent.text ? <span key={urgent.n}>{urgent.text}</span> : null}
      </span>
    </div>
  )
}
