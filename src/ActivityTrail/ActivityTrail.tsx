'use client'
// ActivityTrail: what people, agents and rules did, newest first as the app hands it over, and an Undo where the app says
// that one is possible.
//
// - Who acted always has a word for its kind.
// - Times are in one named zone, said once at the top. Days are cut in that zone, and each time has the zone's short name,
//   since a time comes twice on the night the clocks go back.
// - An undo that is asked for is not one that is done. The entry says Undone only when the app does, and a failed undo says
//   that the change is still in place. An entry is never taken away by its undo.
// - Filters and Load more are the app's own, in slots.
//
// It is a view. The server writes the record and decides whether an undo is still possible.
import { memo, type ReactNode, useCallback, useId, useMemo, useRef, useState } from 'react'
import { useLocale } from 'react-aria-components'
import { Button } from '../Button/Button'
import { FailureSlot } from '../internal/FailureSlot'
import { apart, fill, fillNodes } from '../internal/fill'
import { hasFailure } from '../internal/hasFailure'
import { AlertIcon, UndoIcon } from '../internal/icons'
import loading from '../internal/loading.module.css'
import { LoadingLines } from '../internal/LoadingLines'
import { ACTOR_WORDS, type Actor, type ActorWords } from '../internal/oversight'
import { ActorName } from '../internal/OversightParts'
import { useChoice } from '../internal/useChoice'
import { useKeptFocus } from '../internal/useKeptFocus'
import { instantInWords, plainZone, zoneInWords } from '../internal/zonedTime'
import { dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './ActivityTrail.module.css'

/** Whether an entry can be undone, from the server. */
export type ActivityUndo =
  | { readonly status: 'available' }
  /** It was asked for, and there is no answer yet. */
  | { readonly status: 'pending' }
  /** It was not undone, and why. `canRetry` leaves the button there. */
  | { readonly status: 'failed'; readonly reason: string; readonly canRetry?: boolean | undefined }

/** One thing that happened. */
export interface ActivityEvent {
  /** A stable id (data-key). */
  readonly id: string
  /** When, as an ISO instant: 2026-12-26T14:02:00Z. */
  readonly at: string
  /** Who did it. */
  readonly actor: Actor
  /** What was done: "Raised 12 prices". It names the Undo button. */
  readonly action: string
  /** What it was done to: "Spring price list". */
  readonly target: string
  /** More about it: what was there before and after, a link. */
  readonly details?: ReactNode
  /** The run or the import it was part of, for `groupBy="batch"`. */
  readonly batch?: { readonly id: string; readonly label: string } | undefined
  /** Leave it out when it cannot be undone. */
  readonly undo?: ActivityUndo | undefined
  /** Who undid it, and when. Keep the entry, and add another for the undo. */
  readonly undone?: { readonly by: Actor; readonly at: string } | undefined
}

/** The words ActivityTrail says itself. A word in braces stands for the value in its place. */
export interface ActivityTrailWords extends ActorWords {
  /** @default Times are in {zone}. */
  readonly zone: string
  /** @default Undo */
  readonly undo: string
  /** @default Undoing… */
  readonly undoing: string
  /** @default Undone by {name}, {time} */
  readonly undoneBy: string
  /** Before the reason. @default Not undone. */
  readonly notUndone: string
  /** After the reason. @default The change is still in place. */
  readonly stillInPlace: string
  /** Announced. @default Undone: {action} */
  readonly saidUndone: string
}

const WORDS: ActivityTrailWords = {
  ...ACTOR_WORDS,
  zone: 'Times are in {zone}.',
  undo: 'Undo',
  undoing: 'Undoing…',
  undoneBy: 'Undone by {name}, {time}',
  notUndone: 'Not undone.',
  stillInPlace: 'The change is still in place.',
  saidUndone: 'Undone: {action}',
}

export interface ActivityTrailProps extends TestIdProps {
  /** Its name: "Activity on the spring price list". Give this or `labelledBy`. */
  readonly label?: string
  /** The id of a visible heading that names it. */
  readonly labelledBy?: string
  /** What happened, in the order it is shown. */
  readonly events: readonly ActivityEvent[]
  /** The time zone of every time and every day, as an IANA name: Europe/London. */
  readonly timeZone: string
  /** Headings by day, by the run that entries next to each other were part of, or none. @default day */
  readonly groupBy?: 'day' | 'batch' | 'none'
  /** The level of the group headings, so the page's outline stays right. @default 3 */
  readonly headingLevel?: 2 | 3 | 4
  /** Called with an entry's id when its Undo is pressed. Held until the promise it returns ends or the entry's undo gets another status. Without a promise it is held for five seconds at most. */
  readonly onUndo?: (id: string) => void | Promise<unknown>
  /** Above the entries: the filters of the page. */
  readonly filters?: ReactNode
  /** Under the entries: a LoadMore. */
  readonly foot?: ReactNode
  /** Loading: aria-busy, data-state="loading". Entries on screen stay. @default false */
  readonly isBusy?: boolean
  /** What it says while it loads and has no entries. @default Loading… */
  readonly loadingText?: ReactNode
  /** The load failed: a `<LoadFailure>`. It takes the place of the entries, or stands over the ones on screen. */
  readonly error?: ReactNode
  /** With no entries. Say so when it is a filter that hides them. @default No activity to show. */
  readonly emptyText?: ReactNode
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<ActivityTrailWords>
}

interface Group {
  readonly key: string
  readonly heading: string | undefined
  readonly events: readonly ActivityEvent[]
}

/** Entries next to each other that `keyOf` gives one key, together. */
function grouped(events: readonly ActivityEvent[], of: (event: ActivityEvent) => { readonly key: string; readonly heading: string | undefined }): readonly Group[] {
  const groups: { key: string; heading: string | undefined; name: string; events: ActivityEvent[] }[] = []
  for (const event of events) {
    const { key, heading } = of(event)
    const last = groups.at(-1)
    if (last?.name === key) last.events.push(event)
    // The first entry's id: a day or a run can come twice in a list that is not in order.
    else groups.push({ key: event.id, name: key, heading, events: [event] })
  }
  return groups
}

const undoStatus = (event: ActivityEvent) => (event.undone ? 'undone' : event.undo?.status)

export function ActivityTrail({
  label,
  labelledBy,
  events,
  timeZone,
  groupBy = 'day',
  headingLevel = 3,
  onUndo,
  filters,
  foot,
  isBusy = false,
  loadingText = 'Loading…',
  error,
  emptyText = 'No activity to show.',
  words,
  testId,
}: ActivityTrailProps) {
  if ((label === undefined) === (labelledBy === undefined)) throw new Error('ActivityTrail: name it with a label or labelledBy, one of the two.')
  const say = useMemo(() => ({ ...WORDS, ...words }), [words])
  const { locale } = useLocale()
  const base = useId()

  const { groups, timeOf } = useMemo(() => {
    const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone })
    const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone, timeZoneName: 'short' })
    const full = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone, timeZoneName: 'short' })
    // A time that cannot be read is shown as it came, so that one bad entry does not take the page away.
    const written = (at: string, format: Intl.DateTimeFormat) => {
      const instant = new Date(at)
      return Number.isNaN(instant.getTime()) ? at : plainZone(format.format(instant))
    }
    return {
      groups: grouped(events, (event) => {
        if (groupBy === 'day') {
          const heading = written(event.at, day)
          return { key: heading, heading }
        }
        if (groupBy === 'batch' && event.batch) return { key: `batch ${event.batch.id}`, heading: event.batch.label }
        return { key: '', heading: undefined }
      }),
      timeOf: (at: string) => written(at, groupBy === 'day' ? time : full),
    }
  }, [events, groupBy, locale, timeZone])

  // ---------- what is announced: an undo that came true, and one that failed ----------
  const [before, setBefore] = useState(events)
  const [polite, setPolite] = useState({ text: '', n: 0 })
  const [urgent, setUrgent] = useState({ text: '', n: 0 })
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes").
  if (before !== events) {
    setBefore(events)
    const was = new Map(before.map((e) => [e.id, e]))
    const news = events.filter((e) => {
      const old = was.get(e.id)
      return old !== undefined && undoStatus(old) !== undoStatus(e)
    })
    const undone = news.filter((e) => e.undone)
    if (undone.length > 0) setPolite((last) => ({ text: undone.map((e) => fill(say.saidUndone, { action: apart(e.action) })).join('. '), n: last.n + 1 }))
    const failed = news.find((e) => undoStatus(e) === 'failed')?.undo
    if (failed?.status === 'failed') setUrgent((last) => ({ text: `${say.notUndone} ${failed.reason} ${say.stillInPlace}`, n: last.n + 1 }))
    else if (news.length > 0) setUrgent((last) => ({ text: '', n: last.n }))
  }

  // ---------- focus ----------
  const rootRef = useRef<HTMLDivElement>(null)
  const restRef = useRef<HTMLParagraphElement>(null)
  const rows = useRef(new Map<string, HTMLLIElement>())
  const ids = useMemo(() => events.map((e) => e.id), [events])
  const onHold = useKeptFocus({ rootRef, ids, find: (id) => rows.current.get(id), rest: () => restRef.current })
  const onRow = useCallback((id: string, node: HTMLLIElement | null) => {
    if (node) rows.current.set(id, node)
    else rows.current.delete(id)
  }, [])

  const hasFailed = hasFailure(error)
  const state = dataStateFrom({ isLoading: isBusy, isInvalid: hasFailed, isEmpty: events.length === 0 })
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4'
  return (
    <div ref={rootRef} role="group" aria-label={label} aria-labelledby={labelledBy} aria-busy={isBusy || undefined} className={styles.root} data-testid={tid(testId)} data-state={state}>
      {filters ? <div className={styles.filters}>{filters}</div> : null}
      {events.length === 0 ? (
        <>
          {hasFailed ? (
            <FailureSlot isBusy={isBusy} testId={testId}>
              {error}
            </FailureSlot>
          ) : (
            <p ref={restRef} tabIndex={-1} className={styles.words} data-testid={tid(testId, isBusy ? 'loading' : 'empty')}>
              {isBusy ? loadingText : emptyText}
            </p>
          )}
          {!hasFailed && isBusy ? <LoadingLines className={styles.lines} /> : null}
        </>
      ) : (
        <>
          {hasFailed ? (
            <FailureSlot isBusy={isBusy} testId={testId} over>
              {error}
            </FailureSlot>
          ) : null}
          <p ref={restRef} tabIndex={-1} className={styles.zone} data-testid={tid(testId, 'zone')}>
            {fill(say.zone, { zone: zoneInWords(timeZone) })}
          </p>
          <div className={loading.refreshable} data-refreshing={isBusy || undefined}>
            {groups.map((group) => (
              <div key={group.key} className={styles.group} data-testid={tid(testId, 'group')}>
                {group.heading === undefined ? null : (
                  <Heading id={`${base}-${group.key}`} className={styles.heading}>
                    <bdi>{group.heading}</bdi>
                  </Heading>
                )}
                <ul role="list" className={styles.list} {...(group.heading === undefined ? {} : { 'aria-labelledby': `${base}-${group.key}` })}>
                  {group.events.map((event) => (
                    <Entry key={event.id} event={event} time={timeOf(event.at)} timeZone={timeZone} locale={locale} say={say} onUndo={onUndo} onRow={onRow} onHold={onHold} testId={testId} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
      {foot ? (
        <div className={styles.foot} onFocus={() => onHold(null)}>
          {foot}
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

interface EntryProps extends TestIdProps {
  readonly event: ActivityEvent
  readonly time: string
  readonly timeZone: string
  readonly locale: string
  readonly say: ActivityTrailWords
  readonly onUndo: ((id: string) => void | Promise<unknown>) | undefined
  readonly onRow: (id: string, node: HTMLLIElement | null) => void
  readonly onHold: (id: string) => void
}

const Entry = memo(function Entry({ event, time, timeZone, locale, say, onUndo, onRow, onHold, testId }: EntryProps) {
  const { id, undo, undone } = event
  const base = useId()
  const failed = !undone && undo?.status === 'failed' ? undo : undefined
  const { pending, send } = useChoice<'undo'>({
    subject: id,
    status: undoStatus(event) ?? '',
    isOpen: !undone && undo !== undefined,
    pendingChoice: undo?.status === 'pending' ? 'undo' : undefined,
    error: failed?.reason,
  })
  const isPending = pending !== undefined
  const ref = useCallback((node: HTMLLIElement | null) => onRow(id, node), [id, onRow])
  const hasButton = onUndo !== undefined && undo !== undefined && !undone && (failed === undefined || failed.canRetry === true || isPending)
  const words = isPending ? say.undoing : say.undo
  const at = undone ? new Date(undone.at) : undefined
  return (
    <li
      ref={ref}
      // Focus comes here when its button goes.
      tabIndex={-1}
      className={styles.event}
      onFocus={() => onHold(id)}
      {...itemIds(testId, 'event', id)}
      data-actor={event.actor.kind}
      data-undo={isPending ? 'pending' : undoStatus(event)}
    >
      <div className={styles.what}>
        <p className={styles.action}>
          <bdi>{event.action}</bdi>
        </p>
        <p id={`${base}-target`} className={styles.target} data-testid={tid(testId, 'target')}>
          <bdi>{event.target}</bdi>
        </p>
        <p className={styles.by}>
          <ActorName actor={event.actor} words={say} testId={tid(testId, 'actor')} />
          <span className="by-visually-hidden">,</span>{' '}
          <time dir="auto" id={`${base}-time`} dateTime={event.at} className={styles.time} data-testid={tid(testId, 'time')}>
            {time}
          </time>
        </p>
        {event.details ? (
          <div className={styles.details} data-testid={tid(testId, 'details')}>
            {event.details}
          </div>
        ) : null}
        {undone ? (
          <p className={styles.undone} data-testid={tid(testId, 'undone')}>
            <UndoIcon size={16} />
            <span>
              {fillNodes(say.undoneBy, {
                name: <ActorName actor={undone.by} words={say} />,
                time: <time dir="auto" dateTime={undone.at}>{at && !Number.isNaN(at.getTime()) ? instantInWords(at, timeZone, locale) : undone.at}</time>,
              })}
            </span>
          </p>
        ) : null}
        {failed && !isPending ? (
          <p className={styles.failed} data-testid={tid(testId, 'undo-error')}>
            <AlertIcon size={16} />
            <span>
              {say.notUndone} <bdi>{failed.reason}</bdi> {say.stillInPlace}
            </span>
          </p>
        ) : null}
      </div>
      {hasButton ? (
        <Button
          size="sm"
          onPress={() => send('undo', () => onUndo(id))}
          isPending={isPending}
          aria-label={`${words}: ${apart(event.action)}`}
          aria-describedby={`${base}-target ${base}-time`}
          testId={tid(testId, 'undo')}
        >
          {words}
        </Button>
      ) : null}
    </li>
  )
})
