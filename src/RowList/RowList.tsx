'use client'
// RowList + Row: a list of like things, one row each, 48 px minimum.
// A `ul` of `li`. What a row shows follows its props:
// - plain: just `children`;
// - named: `title`, a `meta` line of tags and figures, optional `actions`;
// - link: `href` makes the whole row one link (no other focusable inside: the HTML `a` content model), named by
//   everything it shows, title first (WCAG 2.5.3: a speech user says the words on screen);
// - note: `time` adds a mono time beside the text.
// Any kind may carry `start` (a mark before the title, such as an Avatar), `tone="danger"` (a row that failed: a danger
// edge on the inline start and a danger tint; the word stays in a Tag in `end` or in the row's text, never colour alone)
// and `isSelected` (a bar on the start edge and a tint; the outline is left to focus).
// A link row may hold its text to a few lines (`lineClamp`): the rest is cut with an ellipsis, while every word stays in
// the DOM, so the link's accessible name (from its content) keeps all of it and the link leads to the whole thing.
// Any kind may carry `end`: non-interactive content at the row's end (a status Tag, a count). On a link row it sits
// inside the link, so the row stays one target and its status is read with its name.
// The empty list says so in words, and a list loading with no rows yet says so too: one paragraph each, not a
// one-item list. A loading list is aria-busy. A refresh keeps the rows under a striped bar; a failed load (`error`)
// says what failed and offers Try again, in place of the rows or, when a refresh failed, over them.
import { Children, type ReactNode } from 'react'
import { Link as AriaLink } from 'react-aria-components'
import { FailureSlot } from '../internal/FailureSlot'
import { hasFailure } from '../internal/hasFailure'
import { LoadingLines } from '../internal/LoadingLines'
import loading from '../internal/loading.module.css'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './RowList.module.css'

export interface RowListProps extends TestIdProps {
  /** What the list is, for assistive tech when no visible heading names it. */
  readonly label?: string
  /** The id of a visible heading that names the list (a Card's `headingId`); use it instead of `label`. */
  readonly labelledBy?: string
  /** What an empty list says, in the words of the domain: "No notes on this preview yet." */
  readonly emptyText?: ReactNode
  /** Loading: aria-busy, data-state="loading". With no rows, loadingText over skeleton lines; rows on screen stay, under a striped bar. */
  readonly isBusy?: boolean
  /** What a list loading with no rows yet says, in words ("Loading orders…"). @default Loading… */
  readonly loadingText?: ReactNode
  /** The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it. */
  readonly error?: ReactNode
  /** The rows (Row elements). */
  readonly children?: ReactNode
}

export function RowList({ label, labelledBy, emptyText = 'Nothing here yet.', loadingText = 'Loading…', isBusy = false, error, testId, children }: RowListProps) {
  const count = Children.toArray(children).length
  const failed = hasFailure(error)
  const state = dataStateFrom({ isLoading: isBusy, isInvalid: failed, isEmpty: count === 0 })
  if (count === 0) {
    // No rows: one paragraph in words, never a list of one item that is not a thing in the list.
    return (
      <div className={styles.list} aria-busy={isBusy || undefined} data-testid={tid(testId)} data-state={state}>
        {failed ? (
          <FailureSlot isBusy={isBusy} testId={testId}>{error}</FailureSlot>
        ) : (
          <p className={styles.words} data-testid={tid(testId, isBusy ? 'loading' : 'empty')}>
            {isBusy ? loadingText : emptyText}
          </p>
        )}
        {!failed && isBusy ? <LoadingLines className={styles.lines} /> : null}
      </div>
    )
  }
  return (
    <>
      {failed ? <FailureSlot isBusy={isBusy} testId={testId} over>{error}</FailureSlot> : null}
      <ul
        className={cx(styles.list, loading.refreshable)}
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-busy={isBusy || undefined}
        data-testid={tid(testId)}
        data-state={state}
        data-refreshing={isBusy || undefined}
      >
        {children}
      </ul>
    </>
  )
}

/** A row's tone: `danger` marks a row that failed (data-state="error"); the word that says so goes in `end` or the text. */
export type RowTone = 'neutral' | 'danger'

/** How many lines a link row's text may take before the rest is cut (Row `lineClamp`). */
export type RowLineClamp = 1 | 2 | 3 | 4

export interface RowProps extends TestIdProps {
  /** The stable id of the thing (data-key): an order id, a message id. Never an index. */
  readonly id: string
  /** A mark before the title and meta (an Avatar), centred against them. On a link row it sits inside the link: make
      it aria-hidden when it repeats the title. */
  readonly start?: ReactNode
  /** named/link: the row's name, bold. */
  readonly title?: ReactNode
  /** A line of Tags and figures under or beside the title. */
  readonly meta?: ReactNode
  /** Row actions at the end (quiet Buttons, IconButtons). Not allowed with href: put a status in `end` there. */
  readonly actions?: ReactNode
  /** Non-interactive content at the row's end: a status Tag, a count, a figure. Allowed on every kind, link rows
      included (it sits inside the link). Never a button or a link. */
  readonly end?: ReactNode
  /** Makes the whole row one link to the thing's page. */
  readonly href?: string
  /** note: a mono time (with its zone, e.g. "14:02 UTC"). */
  readonly time?: ReactNode
  /** The current or selected row: aria-current, a bar on its start edge and a tint. */
  readonly isSelected?: boolean
  /** `danger`: the row failed. A danger edge on the inline start, a danger tint and data-state="error". Put the word
      in a Tag in `end` ("failed") or in the row's text, so the colour has words beside it. @default neutral */
  readonly tone?: RowTone
  /** Link rows: hold the text under the meta line (`children`) to this many lines and cut the rest with an ellipsis.
      Every word stays in the link's accessible name, and the link leads to the whole text. Ignored on a row without
      `href`, where nothing would lead to the words that are cut. */
  readonly lineClamp?: RowLineClamp
  /** plain rows: free content. Otherwise extra text under the meta line. */
  readonly children?: ReactNode
}

export function Row({ id, start, title, meta, actions, end, href, time, isSelected = false, tone = 'neutral', lineClamp, testId, children }: RowProps) {
  const kind = href !== undefined ? 'link' : time !== undefined ? 'note' : title !== undefined ? 'named' : 'plain'
  const clamp = href !== undefined ? lineClamp : undefined
  const main = (
    <span className={styles.main}>
      {title !== undefined ? <span className={styles.title}>{title}</span> : null}
      {meta !== undefined ? <span className={styles.meta}>{meta}</span> : null}
      {children !== undefined ? (
        <span className={cx(styles.text, clamp !== undefined && styles.clamp)} data-line-clamp={clamp} data-testid={tid(testId, 'text')}>
          {children}
        </span>
      ) : null}
    </span>
  )
  const body = (
    <>
      {/* The start part and the text share one unwrapping box, so a narrow row wraps `end` below them but never puts
          the mark on a line of its own above the title. */}
      {start !== undefined ? (
        <span className={styles.lead}>
          <span className={styles.start} data-testid={tid(testId, 'start')}>
            {start}
          </span>
          {main}
        </span>
      ) : (
        main
      )}
      {time !== undefined ? <span className={styles.time}>{time}</span> : null}
      {end !== undefined ? (
        <span className={styles.end} data-testid={tid(testId, 'end')}>
          {end}
        </span>
      ) : null}
    </>
  )
  return (
    <li
      className={cx(styles.row, styles[kind], isSelected && styles.selected, tone === 'danger' && styles.danger)}
      data-testid={tid(testId)}
      data-key={id}
      data-state={dataStateFrom({ isInvalid: tone === 'danger' })}
      data-tone={tone}
      data-kind={kind}
      aria-current={isSelected && href === undefined ? 'true' : undefined}
    >
      {href !== undefined ? (
        <AriaLink href={href} className={styles.rowLink} aria-current={isSelected ? 'true' : undefined} data-testid={tid(testId, 'link')}>
          {body}
        </AriaLink>
      ) : (
        <>
          {body}
          {actions !== undefined ? (
            <span className={styles.actions} data-testid={tid(testId, 'actions')}>
              {actions}
            </span>
          ) : null}
        </>
      )}
    </li>
  )
}
