'use client'
// LogView: the lines of a log, as they come. It opens at the end of a stream and follows it; scrolling up pauses that,
// and new lines are counted in words. A search leaves the lines that have the words.
//
// - A line is drawn as text, never as HTML.
// - The lines are no live region (role="log" is one), so a screen reader is not read every line. What is announced:
//   following or paused, and how many lines a search found.
// - Only the lines in view are drawn (useLogWindow). React Aria's Virtualizer draws a ListBox, a GridList or a Table,
//   whose items are controls; these are words to read, select and copy.
import { memo, type ReactNode, type RefObject, useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../Button/Button'
import { FailureSlot } from '../internal/FailureSlot'
import { hasFailure } from '../internal/hasFailure'
import { LoadingLines } from '../internal/LoadingLines'
import loading from '../internal/loading.module.css'
import { useOverflows } from '../internal/useOverflows'
import { SearchField } from '../SearchField/SearchField'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './LogView.module.css'
import { useLogWindow } from './useLogWindow'

export type LogLevel = 'debug' | 'info' | 'warning' | 'error'

export interface LogLine {
  /** Its stable id, unique in the log: a sequence number will do. Not its place in the array, if old lines are dropped. */
  readonly id: string | number
  /** The line as it was written. Drawn as text; a line break in it is kept. */
  readonly text: string
  /** How serious it is, shown as a word. */
  readonly level?: LogLevel
  /** When it was written, as it should read: "09:41:07". */
  readonly time?: string
}

/** The words LogView says itself. */
export interface LogWords {
  /** The search box's label. @default Search this log */
  readonly search: string
  /** The name of the button that clears the search. @default Clear search */
  readonly clearSearch: string
  /** The button while it follows. @default Pause */
  readonly pause: string
  /** The button while it is paused. @default Follow */
  readonly follow: string
  /** Shown and announced when it follows. @default Following new lines */
  readonly following: string
  /** Shown and announced when it stops. @default Paused */
  readonly paused: string
  /** Before the count of lines that came since: "New lines: 12". @default New lines */
  readonly newLines: string
  /** Before the count of lines a search found: "Lines found: 12". @default Lines found */
  readonly found: string
  /** When a search finds none. @default No line has these words. */
  readonly notFound: string
  /** While busy with no lines yet. @default Loading… */
  readonly loading: string
  /** The word for each level. @default Debug */
  readonly debug: string
  /** @default Info */
  readonly info: string
  /** @default Warning */
  readonly warning: string
  /** @default Error */
  readonly error: string
}

const WORDS: LogWords = {
  search: 'Search this log',
  clearSearch: 'Clear search',
  pause: 'Pause',
  follow: 'Follow',
  following: 'Following new lines',
  paused: 'Paused',
  newLines: 'New lines',
  found: 'Lines found',
  notFound: 'No line has these words.',
  loading: 'Loading…',
  debug: 'Debug',
  info: 'Info',
  warning: 'Warning',
  error: 'Error',
}

export interface LogViewProps extends TestIdProps {
  /** The log's name: "Build log". Give this or `labelledBy`. */
  readonly label?: string
  /** The id of the element that names it: a heading above it. */
  readonly labelledBy?: string
  /** The lines, oldest first. Pass a new array when lines come, with the lines before unchanged. */
  readonly lines: readonly LogLine[]
  /** More lines are coming: it opens at the end, follows, and has a Pause button. @default false */
  readonly isStreaming?: boolean
  /** Whether it stays at the newest line (controlled). */
  readonly isFollowing?: boolean
  /** Whether it follows at first, when uncontrolled. @default true */
  readonly defaultFollowing?: boolean
  /** Called when it stops or starts following: by the button, or by a scroll away from the end or back to it. */
  readonly onFollowingChange?: (isFollowing: boolean) => void
  /** Your own controls beside the search: a CopyButton, a link to the file. */
  readonly actions?: ReactNode
  /** What a log with no lines says. @default No lines yet. */
  readonly emptyText?: ReactNode
  /** The lines are loading: data-state="loading". Lines on screen stay, under a striped bar. @default false */
  readonly isBusy?: boolean
  /** The load or the stream failed: a `<LoadFailure>` (from EmptyState), in place of the lines, or over them. */
  readonly error?: ReactNode
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<LogWords>
}

const escaped = (words: string) => words.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')

/** A text with the words searched for marked. */
function Marked({ text, query }: { readonly text: string; readonly query: string }) {
  if (query === '') return text
  // Split on a group, so every second piece is a match.
  return text.split(new RegExp(`(${escaped(query)})`, 'iu')).map((piece, i) => (i % 2 === 1 ? <mark key={i}>{piece}</mark> : piece))
}

interface RowProps {
  readonly line: LogLine
  readonly levelWord: string | undefined
  readonly query: string
  readonly place: number
  readonly count: number
  readonly testId: string | undefined
}

const Row = memo(function Row({ line, levelWord, query, place, count, testId }: RowProps) {
  return (
    <li className={cx(styles.line, line.level && styles[line.level])} aria-posinset={place} aria-setsize={count} data-testid={tid(testId, 'line')} data-key={line.id}>
      {line.time === undefined ? null : (
        <span className={styles.time}>
          <Marked text={line.time} query={query} />{' '}
        </span>
      )}
      {levelWord === undefined ? null : (
        <span className={styles.level}>
          <Marked text={levelWord} query={query} />{' '}
        </span>
      )}
      <span className={styles.text} dir="auto" data-part="text">
        <Marked text={line.text} query={query} />
      </span>
    </li>
  )
})

/** Pause and Follow, one button. It goes when the stream ends; if it had focus, the lines take it. */
function FollowButton({ lines, onPress, children, testId }: { readonly lines: RefObject<HTMLElement | null>; readonly onPress: () => void; readonly children: string; readonly testId: string | undefined }) {
  const wrap = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = wrap.current
    return () => {
      if (el?.contains(document.activeElement)) queueMicrotask(() => lines.current?.focus())
    }
  }, [lines])
  return (
    <span ref={wrap} className={styles.follow}>
      <Button onPress={onPress} testId={testId}>
        {children}
      </Button>
    </span>
  )
}

/** How many lines came after the one with this id: all of them, if it has been dropped. */
function countAfter(lines: readonly LogLine[], id: LogLine['id'] | undefined): number {
  let count = 0
  while (count < lines.length && lines[lines.length - 1 - count]?.id !== id) count += 1
  return count
}

export function LogView({
  label,
  labelledBy,
  lines,
  isStreaming = false,
  isFollowing,
  defaultFollowing = true,
  onFollowingChange,
  actions,
  emptyText = 'No lines yet.',
  isBusy = false,
  error,
  words,
  testId,
}: LogViewProps) {
  if ((label === undefined) === (labelledBy === undefined)) throw new Error('LogView: name it with a label or labelledBy, one of the two.')
  const say = { ...WORDS, ...words }
  const { debug, info, warning, error: errorWord } = say
  const [ownFollowing, setOwnFollowing] = useState(defaultFollowing)
  const follows = isStreaming && (isFollowing ?? ownFollowing)
  const [typed, setTyped] = useState('')
  // A long log is searched after the letter typed is on screen.
  const query = useDeferredValue(typed.trim())
  const shown = useMemo(() => {
    if (query === '') return lines
    const has = new RegExp(escaped(query), 'iu')
    const levels = { debug: has.test(debug), info: has.test(info), warning: has.test(warning), error: has.test(errorWord) }
    return lines.filter((l) => has.test(l.text) || (l.level !== undefined && levels[l.level]) || (l.time !== undefined && has.test(l.time)))
  }, [lines, query, debug, info, warning, errorWord])

  // Announced once for each search, not again for every line that comes.
  const [found, setFound] = useState({ query: '', count: 0 })
  if (found.query !== query) setFound({ query, count: shown.length })
  // The newest line when it was paused: the ones after it are new.
  const [pausedAt, setPausedAt] = useState<{ readonly id: LogLine['id'] | undefined } | null>(null)
  const isPaused = isStreaming && !follows
  if (isPaused !== (pausedAt !== null)) setPausedAt(isPaused ? { id: lines.at(-1)?.id } : null)
  const newLines = pausedAt === null ? 0 : countAfter(lines, pausedAt.id)

  const setFollowing = (next: boolean) => {
    setOwnFollowing(next)
    onFollowingChange?.(next)
  }
  const scroller = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const ruler = useRef<HTMLSpanElement>(null)
  const { drawn, onScroll } = useLogWindow({
    lines: shown,
    isPinned: follows,
    onPinnedChange: (next) => {
      if (isStreaming) setFollowing(next)
    },
    scroller,
    list,
    ruler,
  })
  const scrolls = useOverflows(scroller, drawn.total)

  const failed = hasFailure(error)
  const isEmpty = lines.length === 0
  return (
    <div className={styles.root} data-testid={tid(testId)} data-state={dataStateFrom({ isLoading: isBusy, isInvalid: failed, isEmpty })}>
      <div className={styles.bar}>
        <div className={styles.search}>
          <SearchField variant="toolbar" label={say.search} clearLabel={say.clearSearch} value={typed} onChange={setTyped} testId={tid(testId, 'search')} />
        </div>
        {isStreaming ? (
          <FollowButton onPress={() => setFollowing(!follows)} lines={scroller} testId={tid(testId, 'follow')}>
            {follows ? say.pause : say.follow}
          </FollowButton>
        ) : null}
        {actions}
      </div>
      <p className={styles.notes}>
        <span role="status" data-testid={tid(testId, 'status')}>
          {isStreaming ? (follows ? say.following : say.paused) : null}
        </span>
        {newLines > 0 ? (
          <span className={styles.new} data-testid={tid(testId, 'new')}>
            {say.newLines}: {newLines}
          </span>
        ) : null}
        {query === '' ? null : (
          <span data-testid={tid(testId, 'found')}>
            {say.found}: {shown.length}
          </span>
        )}
        <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'found-status')}>
          {/* A new element for each search, so that the same count is announced again. */}
          {found.query === '' ? null : <span key={found.query}>{`${say.found}: ${found.count}`}</span>}
        </span>
      </p>
      {failed && !isEmpty ? (
        <FailureSlot isBusy={isBusy} testId={testId} over>
          {error}
        </FailureSlot>
      ) : null}
      <div
        ref={scroller}
        role="region"
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-busy={isBusy || undefined}
        tabIndex={scrolls ? 0 : -1}
        onScroll={onScroll}
        className={cx(styles.lines, loading.refreshable)}
        data-streaming={isStreaming || undefined}
        data-refreshing={(isBusy && !isEmpty) || undefined}
        data-testid={tid(testId, 'lines')}
      >
        <span ref={ruler} className={styles.ruler} aria-hidden="true" />
        {isEmpty ? (
          failed ? (
            <FailureSlot isBusy={isBusy} testId={testId}>
              {error}
            </FailureSlot>
          ) : (
            <div className={styles.empty} data-testid={tid(testId, isBusy ? 'loading' : 'empty')}>
              {isBusy ? say.loading : emptyText}
              {isBusy ? <LoadingLines className={styles.ghosts} /> : null}
            </div>
          )
        ) : shown.length === 0 ? (
          <div className={styles.empty} data-testid={tid(testId, 'none')}>
            {say.notFound}
          </div>
        ) : null}
        {/* role="list": Safari takes the role from a list drawn without its numbers. */}
        <ol ref={list} role="list" className={styles.list} hidden={shown.length === 0} style={{ blockSize: drawn.total, paddingBlockStart: drawn.top }}>
          {shown.slice(drawn.start, drawn.end).map((l, i) => (
            <Row key={l.id} line={l} levelWord={l.level && say[l.level]} query={query} place={drawn.start + i + 1} count={shown.length} testId={testId} />
          ))}
        </ol>
      </div>
    </div>
  )
}
