'use client'
// ChapterList: the chapters of one timed medium (video chapters, podcast tracks, course lessons) as one horizontal strip,
// the current one marked; choosing one tells the app to go there. Read-only: it never edits chapters, never seeks a
// player itself and owns no playback.
//
// The pattern is the APG listbox (https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) on React Aria's ListBox,
// horizontal, with no selection and an action per option: arrows move focus only (reversed in right-to-left), Home and
// End jump, typing finds a label, and Enter or a press calls onSelect (the current chapter too: the app seeks to its
// start). The current chapter carries aria-current and says "current" in its name and on screen, so it never rests on
// colour or on a screen reader announcing aria-current on an option. React Aria passes neither aria-current on an
// option nor aria-busy on the list through its props, so both are set on the rendered elements here.
//
// followCurrent keeps the current chapter in view as the app moves it: the strip scrolls (only the strip, never the
// page), focus never moves, and it waits while the user's focus or pointer is in the strip, catching up when they
// leave. Under reduced motion (the system's, the provider's reduceMotion, or test mode) it jumps instead of gliding.
import { type ReactNode, useCallback, useEffect, useRef } from 'react'
import { ListBox, ListBoxItem } from 'react-aria-components'
import { useBrickyard } from '../BrickyardProvider'
import { Figure } from '../Figure/Figure'
import edgeFade from '../internal/edgeFade.module.css'
import { revealFocus } from '../internal/revealFocus'
import { scrollIntoRow } from '../internal/scrollIntoRow'
import { Skeleton } from '../Skeleton/Skeleton'
import { Tag, type TagTone } from '../Tag/Tag'
import { FailureSlot } from '../internal/FailureSlot'
import { hasFailure } from '../internal/hasFailure'
import loading from '../internal/loading.module.css'
import { useHiddenEnds } from '../internal/useHiddenEnds'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './ChapterList.module.css'

/** A marker on a chapter, shown as a Tag: a word the app gives ("retake", "approved"), in a tone. */
export interface ChapterMarker {
  /** The marker's words. Never blank (a Tag is never colour alone). */
  readonly label: string
  /** @default neutral */
  readonly tone?: TagTone
}

/** One chapter of the medium. */
export interface Chapter {
  /** Stable id (data-key), passed to onSelect: "shot-12", a track id. Never an index. */
  readonly id: string
  /** The chapter's name, on screen and first in its accessible name; typeahead matches it. */
  readonly label: string
  /** Where the chapter starts, in seconds from the start of the medium. */
  readonly start: number
  /** Where it ends, in seconds. */
  readonly end: number
  /** A still of the chapter (an image URL), shown as a Figure with empty alt: the label already names the chapter. */
  readonly thumbnail?: string
  /** Markers under the times, as Tags. */
  readonly markers?: readonly ChapterMarker[]
}

export interface ChapterListProps extends TestIdProps {
  /** The chapters, in order. Equal width each. */
  readonly chapters: readonly Chapter[]
  /** The id of the chapter playing now: aria-current, an accent edge and the word "current". */
  readonly currentId?: string
  /** Called with a chapter's id when the user chooses it (Enter or a press). Arrow keys never call it. */
  readonly onSelect?: (id: string) => void
  /** Keep the current chapter in view as currentId changes (the strip scrolls; focus never moves). @default false */
  readonly followCurrent?: boolean
  /** Loading: aria-busy on the list, data-state="loading"; with no chapters yet, skeleton chapters; chapters on screen stay, under a striped bar. @default false */
  readonly isBusy?: boolean
  /** The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it. */
  readonly error?: ReactNode
  /** The list's accessible name. @default Chapters */
  readonly label?: string
  /** What an empty list says. @default No chapters yet. */
  readonly emptyText?: string
  /** What a list loading with no chapters yet says to assistive tech. @default Loading chapters… */
  readonly loadingText?: string
  /** The word that marks the current chapter, on screen and in its name. @default current */
  readonly currentText?: string
  /** The word between a chapter's start and end in its name ("0:41 to 0:53"); the screen shows a dash. @default to */
  readonly toText?: string
  /** The word that introduces a chapter's markers in its name ("markers: retake"). @default markers */
  readonly markersText?: string
}

/** Seconds as m:ss, or h:mm:ss from an hour. */
function formatChapterTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const h = Math.floor(whole / 3600)
  const m = Math.floor((whole % 3600) / 60)
  const s = String(whole % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** Hidden words for assistive tech, which the name reads between the visible parts. */
function Said({ children }: { readonly children: ReactNode }) {
  return <span className="by-visually-hidden">{children}</span>
}

/**
 * Rendered inside the current chapter: its effect runs once that chapter is in the document, which React Aria's
 * collection does a render after the list's own, so the first render is followed too. It runs again whenever follow
 * changes (a new current chapter, followCurrent or reduced motion switched).
 */
function FollowCurrent({ follow }: { readonly follow: () => void }) {
  useEffect(() => {
    follow()
  }, [follow])
  return null
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function ChapterList({
  chapters,
  currentId,
  onSelect,
  followCurrent = false,
  isBusy = false,
  error,
  label = 'Chapters',
  emptyText = 'No chapters yet.',
  loadingText = 'Loading chapters…',
  currentText = 'current',
  toText = 'to',
  markersText = 'markers',
  testId,
}: ChapterListProps) {
  const { reduceMotion } = useBrickyard()
  const scroller = useRef<HTMLDivElement | null>(null)
  // Where the user is: focus or the pointer in the strip holds followCurrent until both have left.
  const holding = useRef({ focus: false, pointer: false })
  const failed = hasFailure(error)
  const state = dataStateFrom({ isLoading: isBusy, isInvalid: failed, isEmpty: chapters.length === 0 })
  const ends = useHiddenEnds(scroller, '[role="option"]', chapters.length > 0)

  const follow = useCallback(() => {
    const box = scroller.current
    if (!followCurrent || box === null || currentId === undefined) return
    if (holding.current.focus || holding.current.pointer) return
    // By key, not by aria-current: the collection may render the new aria-current a commit after this effect runs.
    const current = box.querySelector<HTMLElement>(`[role="option"][data-key="${CSS.escape(currentId)}"]`)
    if (current === null) return
    // Centre the current chapter in the strip: the strip alone scrolls, and right-to-left holds.
    const instant = reduceMotion || prefersReducedMotion() || document.documentElement.hasAttribute('data-reduce-motion')
    scrollIntoRow(box, current, { align: 'centre', behavior: instant ? 'auto' : 'smooth' })
  }, [followCurrent, currentId, reduceMotion])

  const setScroller = useCallback((node: HTMLDivElement | null) => {
    scroller.current = node
    return revealFocus(node)
  }, [])

  const release = (what: 'focus' | 'pointer') => {
    if (!holding.current[what]) return
    holding.current = { ...holding.current, [what]: false }
    follow()
  }

  if (failed && chapters.length === 0) {
    // Not in the listbox, which may hold only options.
    return (
      <div className={styles.strip} aria-busy={isBusy || undefined} data-testid={tid(testId)} data-state={state}>
        <FailureSlot isBusy={isBusy} testId={testId}>{error}</FailureSlot>
      </div>
    )
  }

  return (
    <div className={cx(styles.strip, loading.refreshable)} data-testid={tid(testId)} data-state={state} data-refreshing={(isBusy && chapters.length > 0) || undefined}>
      {failed ? <FailureSlot isBusy={isBusy} testId={testId} over>{error}</FailureSlot> : null}
      <div
        ref={setScroller}
        // Firefox makes a scrolling box a tab stop of its own, with nothing to say; its chapters take the focus.
        tabIndex={-1}
        className={cx(styles.scroller, edgeFade.fade, failed && styles.afterFailure)}
        data-more-start={ends.start || undefined}
        data-more-end={ends.end || undefined}
        onFocus={() => {
          holding.current = { ...holding.current, focus: true }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) release('focus')
        }}
        onPointerEnter={() => {
          holding.current = { ...holding.current, pointer: true }
        }}
        onPointerLeave={() => release('pointer')}
      >
        <ListBox
          aria-label={label}
          orientation="horizontal"
          layout="stack"
          selectionMode="none"
          className={styles.list}
          items={chapters}
          // The options render from the items alone unless told what else they read.
          dependencies={[currentId, currentText, toText, markersText, testId, followCurrent, follow]}
          onAction={(key) => onSelect?.(String(key))}
          data-testid={tid(testId, 'list')}
          render={(domProps) => <div {...domProps} aria-busy={isBusy || undefined} />}
          renderEmptyState={() =>
            isBusy ? (
              <div className={styles.loading} data-testid={tid(testId, 'loading')}>
                <Said>{loadingText}</Said>
                {[0, 1, 2, 3].map((k) => (
                  <div className={styles.ghost} key={k} aria-hidden="true">
                    <Skeleton variant="block" height="6.5rem" />
                    <Skeleton variant="line" width="80%" />
                    <Skeleton variant="line" width="45%" />
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.empty} data-testid={tid(testId, 'empty')}>
                {emptyText}
              </div>
            )
          }
        >
          {(chapter) => {
            const isCurrent = chapter.id === currentId
            const markers = chapter.markers ?? []
            return (
              <ListBoxItem
                id={chapter.id}
                textValue={chapter.label}
                className={cx(styles.chapter, chapter.thumbnail === undefined && styles.textOnly)}
                {...itemIds(testId, 'chapter', chapter.id)}
                // A chapter is never a link (no href), so the option is always a div; the a branch only satisfies the type.
                render={(domProps) =>
                  'href' in domProps ? <a {...domProps} aria-current={isCurrent ? 'true' : undefined} /> : <div {...domProps} aria-current={isCurrent ? 'true' : undefined} />
                }
              >
                {isCurrent && followCurrent ? <FollowCurrent follow={follow} /> : null}
                {chapter.thumbnail !== undefined ? <Figure src={chapter.thumbnail} alt="" ratio="16/9" fit="cover" /> : null}
                {/* The hidden commas end the part before them: a browser puts a space between flex items, so a comma
                    that opened the next part would be read after a space. */}
                <span className={styles.label}>
                  {chapter.label}
                  <Said>,</Said>
                </span>
                <span className={styles.times}>
                  {isCurrent ? (
                    <span className={styles.now}>
                      {currentText}
                      <Said>,</Said>
                    </span>
                  ) : null}
                  <bdi dir="ltr">
                    {formatChapterTime(chapter.start)}
                    <span aria-hidden="true">–</span>
                    <Said> {toText} </Said>
                    {formatChapterTime(chapter.end)}
                    {markers.length > 0 ? <Said>,</Said> : null}
                  </bdi>
                </span>
                {markers.length > 0 ? (
                  <span className={styles.markers}>
                    <Said>{markersText}:</Said>
                    {markers.map((marker, k) => (
                      <span key={`${k}-${marker.label}`} className={styles.marker}>
                        <Tag tone={marker.tone ?? 'neutral'} testId={tid(testId, 'chapter.marker')}>
                          {marker.label}
                        </Tag>
                        {k < markers.length - 1 ? <Said>,</Said> : null}
                      </span>
                    ))}
                  </span>
                ) : null}
              </ListBoxItem>
            )
          }}
        </ListBox>
      </div>
    </div>
  )
}
