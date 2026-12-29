'use client'
// DiffView: what changed between two texts, line by line, in one column or, where there is room, in two.
//
// - Lines are drawn as text, whatever they hold, and never as HTML. None goes into an id or an attribute.
// - A changed line has a sign, + or −, and a word that a screen reader reads: "Added", "Removed". Colour only repeats it.
// - It works out the difference itself (diff.ts), so an app passes two texts and no library is needed for it.
// - Large texts stay usable: lines that did not change are folded, no more than 500 lines are drawn until asked for, and a
//   very long line is cut, with a button for the rest.
// - A character that nobody can see but that changes how a line reads is drawn as its code (WCAG 1.3.2, 1.4.1).
import { type CSSProperties, Fragment, memo, type ReactNode, type Ref, useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button as AriaButton, useLocale } from 'react-aria-components'
import { Cut } from '../internal/cutContent'
import { useContainerBreakpoint } from '../internal/layout'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import { compare, linesOf, partsOf, type Part } from './diff'
import styles from './DiffView.module.css'

/** The words DiffView says itself. A word in braces stands for the value in its place. */
export interface DiffViewWords {
  /** Said before an added line. @default Added */
  readonly added: string
  /** Said before a removed line. @default Removed */
  readonly removed: string
  /** @default {count} lines added */
  readonly linesAdded: string
  /** @default 1 line added */
  readonly lineAdded: string
  /** @default {count} lines removed */
  readonly linesRemoved: string
  /** @default 1 line removed */
  readonly lineRemoved: string
  /** The two texts are the same. @default No changes */
  readonly noChanges: string
  /** They differ only in how lines end. @default Only the line breaks differ */
  readonly lineBreaks: string
  /** The button that opens folded lines. @default Show {count} unchanged lines */
  readonly showUnchanged: string
  /** The same, where it opens some of them. @default Show {count} of {total} unchanged lines */
  readonly showSomeUnchanged: string
  /** The button at the end of a long difference. @default Show {count} more lines */
  readonly showMore: string
  /** The same, where it brings some of them. @default Show {count} of {total} more lines */
  readonly showSomeMore: string
  /** The button after the start of a very long line. @default Show {count} more characters */
  readonly showCharacters: string
  /** The same, where it brings some of them. @default Show {count} of {total} more characters */
  readonly showSomeCharacters: string
  /** The headers of the columns: the texts, side by side. @default Before */
  readonly before: string
  /** @default After */
  readonly after: string
  /** The headers read out only. @default Line before */
  readonly lineBefore: string
  /** @default Line after */
  readonly lineAfter: string
  /** @default Change */
  readonly change: string
  /** @default Text */
  readonly text: string
}

const WORDS: DiffViewWords = {
  added: 'Added',
  removed: 'Removed',
  linesAdded: '{count} lines added',
  lineAdded: '1 line added',
  linesRemoved: '{count} lines removed',
  lineRemoved: '1 line removed',
  noChanges: 'No changes',
  lineBreaks: 'Only the line breaks differ',
  showUnchanged: 'Show {count} unchanged lines',
  showSomeUnchanged: 'Show {count} of {total} unchanged lines',
  showMore: 'Show {count} more lines',
  showSomeMore: 'Show {count} of {total} more lines',
  showCharacters: 'Show {count} more characters',
  showSomeCharacters: 'Show {count} of {total} more characters',
  before: 'Before',
  after: 'After',
  lineBefore: 'Line before',
  lineAfter: 'Line after',
  change: 'Change',
  text: 'Text',
}

export type DiffViewLayout = 'unified' | 'split'

export interface DiffViewProps extends TestIdProps {
  /** Its name: "Changes to the welcome email". Give this or `labelledBy`. */
  readonly label?: string
  /** The id of a visible heading that names it. */
  readonly labelledBy?: string
  /** The text as it was. Empty for a new one. */
  readonly before: string
  /** The text as it is now. Empty for one that was deleted. */
  readonly after: string
  /** unified: one column, the removed lines above the added ones. split: side by side where its own space is 840 px wide or more, and one column under that. @default unified */
  readonly layout?: DiffViewLayout
  /** How many unchanged lines are shown round a change. @default 3 */
  readonly contextLines?: number
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<DiffViewWords>
}

/** How many unchanged lines stay round a change. */
const CONTEXT = 3
/** How many lines are drawn at first, and how many more each press adds. */
const LINES = 500
/** How many folded lines one press opens. */
const FOLDED = 200
/** The fewest lines worth folding, or worth another press. */
const FEW = 10
/** How much of a very long line is drawn at first, and how much more each press adds. */
const CHARACTERS = 2000
const MORE_CHARACTERS = 20_000

/** A row: the place of its line in each text, or of the two lines side by side. */
interface Line {
  readonly kind: 'same' | 'added' | 'removed' | 'pair'
  readonly a?: number
  readonly b?: number
  /** The line that took the place of this one, or whose place it took: its place in the other text. */
  readonly other?: number
}
interface Fold {
  readonly kind: 'fold'
  /** Which fold it is: where it starts in the text before. */
  readonly at: number
  /** The row its first line will be. */
  readonly next: string
  readonly size: number
}

/** What has been asked for, of two texts: how many lines of each fold are open, and how many lines are drawn. */
interface Asked {
  readonly before: string
  readonly after: string
  readonly open: Readonly<Record<number, number>>
  readonly limit: number
}
const NONE_OPEN: Asked['open'] = {}

const FOLD = 'fold-'
const keyOf = (row: Line | Fold): string => (row.kind === 'fold' ? FOLD + String(row.at) : row.b === undefined ? 'a' + String(row.a) : 'b' + String(row.b))
/** How many lines one press opens: not leaving only a few. */
const step = (left: number, by: number): number => (left <= by + FEW ? left : by)

/**
 * What nobody can see in a line and that can change how it reads: what Unicode says to draw as nothing (marks of direction,
 * fillers, joiners, tags), controls, line separators, annotation marks, and the few characters that are blank by design.
 */
const UNSEEN =
  // eslint-disable-next-line no-control-regex -- finding them is what it is for
  /[\p{Default_Ignorable_Code_Point}\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028\u2029\u2800\uFFF9-\uFFFC\u{1D159}]/u
/** Where a joiner or a variation selector does its work: in an emoji, a keycap, an ideograph, or a script that joins its letters. */
const NEEDED = [
  /\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})?(?:\u200D(?=\p{Extended_Pictographic}))?/u,
  /[#*0-9]\uFE0F(?=\u20E3)/u,
  /\p{Script=Han}[\uFE00-\uFE02\u{E0100}-\u{E01EF}]/u,
  /[\u1820-\u18AA][\u180B-\u180D\u180F]?[\u200C\u200D]?/u,
  /(?!\p{Default_Ignorable_Code_Point})[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}\p{Script=Tibetan}\p{Script=Myanmar}\p{Script=Khmer}](?:(?!\p{Default_Ignorable_Code_Point})\p{M})*[\u200C\u200D]/u,
]
const NEEDED_OR_UNSEEN = new RegExp(NEEDED.map((n) => n.source).join('|') + '|(' + UNSEEN.source + ')', 'gu')
/** The first letter of a text is one that is read right to left. */
const RIGHT_TO_LEFT = /^\P{L}*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/u

interface Mark {
  readonly at: number
  readonly character: string
}
const NO_MARKS: readonly Mark[] = []
/** The characters of a line that are drawn as their codes. Of the whole line, as what stands beside one decides. */
const marksOf = (line: string): readonly Mark[] =>
  UNSEEN.test(line) ? [...line.matchAll(NEEDED_OR_UNSEEN)].flatMap((m) => (m[1] === undefined ? [] : [{ at: m.index, character: m[1] }])) : NO_MARKS

/** A line from one place to another, as text, with its marks as codes. */
function written(line: string, marks: readonly Mark[], from: number, to: number): ReactNode {
  const own = marks.filter((m) => m.at >= from && m.at < to)
  if (own.length === 0) return line.slice(from, to)
  let done = from
  return [
    ...own.map(({ at, character }) => {
      const before = line.slice(done, at)
      done = at + character.length
      return (
        <Fragment key={at}>
          {before}
          {/* With a direction of its own, the code has no part in the line's. */}
          <span dir="ltr" className={styles.unseen}>
            {'U+' + character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}
          </span>
        </Fragment>
      )
    }),
    line.slice(done, to),
  ]
}

/** A cut that does not part the two halves of a character. */
const cut = (text: string, at: number): number => (at < text.length && /^[\uDC00-\uDFFF]/.test(text.charAt(at)) ? at - 1 : Math.min(at, text.length))

export function DiffView(props: DiffViewProps) {
  if ((props.label === undefined) === (props.labelledBy === undefined)) throw new Error('DiffView: name it with a label or labelledBy, one of the two.')
  // Two components: only one that can stand side by side measures its space.
  return props.layout === 'split' ? <WideDiffView {...props} /> : <Difference {...props} isSplit={false} />
}

function WideDiffView(props: DiffViewProps) {
  const ref = useRef<HTMLDivElement>(null)
  const size = useContainerBreakpoint(ref)
  return <Difference {...props} rootRef={ref} isSplit={size !== 'compact' && size !== 'medium'} />
}

function Difference({ label, labelledBy, before, after, contextLines = CONTEXT, words, testId, isSplit, rootRef }: DiffViewProps & { readonly isSplit: boolean; readonly rootRef?: Ref<HTMLDivElement> }) {
  const say = { ...WORDS, ...words }
  const id = useId()
  const { locale } = useLocale()
  const fill = useMemo(() => {
    const number = new Intl.NumberFormat(locale)
    return (text: string, count: number, total = 0) => text.replaceAll('{count}', number.format(count)).replaceAll('{total}', number.format(total))
  }, [locale])

  const { a, b, runs, added, removed } = useMemo(() => {
    const a = linesOf(before)
    const b = linesOf(after)
    const runs = compare(a, b)
    const changed = runs.filter((r) => !r.same)
    return { a, b, runs, added: changed.reduce((n, r) => n + r.bEnd - r.b, 0), removed: changed.reduce((n, r) => n + r.aEnd - r.a, 0) }
  }, [before, after])

  // It belongs to these two texts: other texts start folded.
  const [asked, setAsked] = useState<Asked>({ before, after, open: NONE_OPEN, limit: LINES })
  const { open, limit }: Pick<Asked, 'open' | 'limit'> = asked.before === before && asked.after === after ? asked : { open: NONE_OPEN, limit: LINES }

  const rows = useMemo(() => {
    const context = Number.isNaN(contextLines) ? CONTEXT : Math.max(0, Math.floor(contextLines))
    const rows: (Line | Fold)[] = []
    runs.forEach((run, n) => {
      if (run.same) {
        const same = (from: number, to: number) => {
          for (let i = from; i < to; i += 1) rows.push({ kind: 'same', a: run.a + i, b: run.b + i })
        }
        const size = run.aEnd - run.a
        const head = n === 0 ? 0 : context
        const tail = n === runs.length - 1 ? 0 : context
        const folded = size - head - tail
        const opened = Math.min(folded, open[run.a] ?? 0)
        if (folded < FEW) same(0, size)
        else {
          same(0, head + opened)
          if (opened < folded) rows.push({ kind: 'fold', at: run.a, next: 'b' + String(run.b + head + opened), size: folded - opened })
          same(size - tail, size)
        }
        return
      }
      const gone = run.aEnd - run.a
      const come = run.bEnd - run.b
      if (isSplit) {
        for (let i = 0; i < Math.max(gone, come); i += 1) rows.push({ kind: 'pair', ...(i < gone ? { a: run.a + i } : {}), ...(i < come ? { b: run.b + i } : {}) })
      } else {
        for (let i = 0; i < gone; i += 1) rows.push({ kind: 'removed', a: run.a + i, ...(i < come ? { other: run.b + i } : {}) })
        for (let i = 0; i < come; i += 1) rows.push({ kind: 'added', b: run.b + i, ...(i < gone ? { other: run.a + i } : {}) })
      }
    })
    return rows
  }, [runs, open, contextLines, isSplit])
  // The limit is of lines: a fold is a button, not one of them.
  const { drawn, left } = useMemo(() => {
    const total = rows.reduce((n, row) => n + (row.kind === 'fold' ? 0 : 1), 0)
    if (total <= limit + FEW) return { drawn: rows, left: 0 }
    let count = 0
    const end = rows.findIndex((row) => row.kind !== 'fold' && (count += 1) === limit)
    return { drawn: rows.slice(0, end + 1), left: total - limit }
  }, [rows, limit])
  /** What differs inside a pair of lines: worked out once for both, and only when they are drawn. */
  const wordsOf = useMemo(() => {
    const known = new Map<number, ReturnType<typeof partsOf>>()
    return (i: number, j: number) => {
      if (!known.has(i)) known.set(i, partsOf(a[i]!, b[j]!))
      return known.get(i)
    }
  }, [a, b])

  // A press takes focus to the first line it brings, or to the button of a fold, so that reading goes on from there: its button may be gone.
  const body = useRef<HTMLTableSectionElement>(null)
  const goTo = useRef<string>(undefined)
  useLayoutEffect(() => {
    const key = goTo.current
    if (key === undefined) return
    goTo.current = undefined
    for (const row of body.current?.rows ?? []) {
      if (row.dataset['key'] !== key) continue
      ;(key.startsWith(FOLD) ? row.querySelector('button') : row)?.focus()
      return
    }
  })
  const unfold = (fold: Fold) => {
    const more = step(fold.size, FOLDED)
    goTo.current = fold.next
    setAsked({ before, after, open: { ...open, [fold.at]: (open[fold.at] ?? 0) + more }, limit: limit + more })
  }
  const drawMore = () => {
    const next = rows[drawn.length]
    if (next) goTo.current = keyOf(next)
    setAsked({ before, after, open, limit: limit + step(left, LINES) })
  }

  const summary =
    added + removed === 0
      ? [before === after ? say.noChanges : say.lineBreaks]
      : [added === 0 ? '' : added === 1 ? say.lineAdded : fill(say.linesAdded, added), removed === 0 ? '' : removed === 1 ? say.lineRemoved : fill(say.linesRemoved, removed)].filter(Boolean)
  const isRightToLeft = useMemo(() => RIGHT_TO_LEFT.test(after === '' ? before : after), [before, after])
  const columns = isSplit ? 6 : 4
  const hidden = (text: string) => <span className="by-visually-hidden">{text}</span>
  /** A button's words: all of what is left, or some of it. */
  const show = (all: string, some: string, left: number, by: number) => fill(step(left, by) === left ? all : some, step(left, by), left)
  // The same function while the words are the same, so that the rows that are drawn are not drawn again.
  const { showCharacters, showSomeCharacters } = say
  const moreCharacters = useCallback(
    (left: number) => fill(step(left, MORE_CHARACTERS) === left ? showCharacters : showSomeCharacters, step(left, MORE_CHARACTERS), left),
    [fill, showCharacters, showSomeCharacters],
  )

  return (
    <div
      ref={rootRef}
      className={styles.root}
      {...(added + removed === 0 ? { role: 'group', 'aria-label': label, 'aria-labelledby': labelledBy } : {})}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isEmpty: added + removed === 0 })}
      data-layout={isSplit ? 'split' : 'unified'}
    >
      <p id={id} className={styles.summary} data-testid={tid(testId, 'summary')}>
        <bdi>{summary.join(', ')}</bdi>
      </p>
      {added + removed === 0 ? null : (
        <table
          dir={isRightToLeft ? 'rtl' : 'ltr'}
          className={cx(styles.table, isSplit && styles.split)}
          style={{ '--digits': String(Math.max(a.length, b.length)).length } as CSSProperties}
          aria-label={label}
          aria-labelledby={labelledBy}
          aria-describedby={id}
          data-testid={tid(testId, 'table')}
        >
          <colgroup>
            <col className={styles.number} />
            {isSplit ? null : <col className={styles.number} />}
            <col className={styles.sign} />
            <col />
            {isSplit ? (
              <>
                <col className={styles.number} />
                <col className={styles.sign} />
                <col />
              </>
            ) : null}
          </colgroup>
          <thead>
            {isSplit ? (
              <tr>
                <th scope="col">{hidden(say.lineBefore)}</th>
                <th scope="col">{hidden(say.change)}</th>
                <th scope="col" className={styles.side}>
                  <bdi>{say.before}</bdi>
                </th>
                <th scope="col">{hidden(say.lineAfter)}</th>
                <th scope="col">{hidden(say.change)}</th>
                <th scope="col" className={styles.side}>
                  <bdi>{say.after}</bdi>
                </th>
              </tr>
            ) : (
              <tr>
                {[say.lineBefore, say.lineAfter, say.change, say.text].map((word, i) => (
                  <th key={i} scope="col">
                    {hidden(word)}
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody ref={body}>
            {drawn.map((row) => {
              if (row.kind !== 'fold') {
                const { kind, a: i, b: j } = row
                const from = kind === 'added' ? row.other : i
                const to = kind === 'removed' ? row.other : j
                const words = kind === 'same' || from === undefined || to === undefined ? undefined : wordsOf(from, to)
                return (
                  <LineRow
                    key={keyOf(row)}
                    id={keyOf(row)}
                    kind={kind}
                    a={i}
                    b={j}
                    textA={i === undefined ? undefined : a[i]}
                    textB={j === undefined ? undefined : b[j]}
                    words={words}
                    isSplit={isSplit}
                    added={say.added}
                    removed={say.removed}
                    more={moreCharacters}
                    testId={testId}
                  />
                )
              }
              return (
                <tr key={keyOf(row)} data-key={keyOf(row)}>
                  <td colSpan={columns} className={styles.wide}>
                    <AriaButton className={styles.more} onPress={() => unfold(row)} data-testid={tid(testId, 'fold')} data-key={row.at}>
                      <bdi>{show(say.showUnchanged, say.showSomeUnchanged, row.size, FOLDED)}</bdi>
                    </AriaButton>
                  </td>
                </tr>
              )
            })}
            {left > 0 ? (
              <tr>
                <td colSpan={columns} className={styles.wide}>
                  <AriaButton className={styles.more} onPress={drawMore} data-testid={tid(testId, 'more')}>
                    <bdi>{show(say.showMore, say.showSomeMore, left, LINES)}</bdi>
                  </AriaButton>
                  <Cut />
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      )}
    </div>
  )
}

interface LineRowProps extends TestIdProps {
  readonly id: string
  readonly kind: Line['kind']
  readonly a: number | undefined
  readonly b: number | undefined
  readonly textA: string | undefined
  readonly textB: string | undefined
  readonly words: ReturnType<typeof partsOf>
  readonly isSplit: boolean
  readonly added: string
  readonly removed: string
  readonly more: (left: number) => string
}

/** One row. Drawn again only when what it shows changes, so opening more of a long difference costs only the new rows. */
const LineRow = memo(
  function LineRow({ id, kind, a, b, textA, textB, words, isSplit, added, removed, more, testId }: LineRowProps) {
    const place = (n: number | undefined) => (n === undefined ? null : n + 1)
    const sign = (change: 'added' | 'removed' | undefined) =>
      change === undefined ? null : (
        <>
          <span aria-hidden="true">{change === 'added' ? '+' : '−'}</span>
          <span className="by-visually-hidden">{change === 'added' ? added : removed}</span>
        </>
      )
    const text = (line: string | undefined, change?: 'added' | 'removed') =>
      line === undefined ? null : <LineText line={line} change={change} parts={change === 'removed' ? words?.before : change && words?.after} more={more} testId={testId} />
    const row = { tabIndex: -1, className: styles.line, 'data-key': id, 'data-testid': tid(testId, 'line') }
    if (!isSplit) {
      const change = kind === 'added' || kind === 'removed' ? kind : undefined
      return (
        <tr {...row} data-change={change}>
          <td className={styles.place}>{place(a)}</td>
          <td className={styles.place}>{place(b)}</td>
          <td className={styles.mark}>{sign(change)}</td>
          <td className={styles.text}>{text(textB ?? textA, change)}</td>
        </tr>
      )
    }
    const isPair = kind === 'pair'
    const from = isPair && a !== undefined ? 'removed' : undefined
    const to = isPair && b !== undefined ? 'added' : undefined
    return (
      <tr {...row} data-change={from && to ? 'changed' : (from ?? to)}>
        <td className={styles.place} data-side={from}>{place(a)}</td>
        <td className={styles.mark} data-side={from}>{sign(from)}</td>
        <td className={styles.text} data-side={from}>{text(textA, from)}</td>
        <td className={styles.place} data-side={to}>{place(b)}</td>
        <td className={styles.mark} data-side={to}>{sign(to)}</td>
        <td className={styles.text} data-side={to}>{text(textB, to)}</td>
      </tr>
    )
  },
)

interface LineTextProps extends TestIdProps {
  readonly line: string
  readonly change: 'added' | 'removed' | undefined
  readonly parts: readonly Part[] | undefined
  readonly more: (left: number) => string
}

function LineText({ line, change, parts, more, testId }: LineTextProps) {
  // It belongs to this line: another in its place is cut again. `from` is where the last press went on.
  const [asked, setAsked] = useState<{ readonly line: string; readonly shown: number; readonly from?: number }>({ line, shown: CHARACTERS })
  const { shown, from }: Omit<typeof asked, 'line'> = asked.line === line ? asked : { shown: CHARACTERS }
  const end = cut(line, shown)
  const left = line.length - end
  // One more, so that what joins the last character is seen.
  const marks = useMemo(() => marksOf(line.slice(0, end + 2)), [line, end])

  // A press takes focus to the first of what it brings, not to the start of the line again.
  const brought = useRef<HTMLSpanElement>(null)
  const isPressed = useRef(false)
  useLayoutEffect(() => {
    if (!isPressed.current) return
    isPressed.current = false
    brought.current?.focus()
  })

  const Changed = change === 'removed' ? 'del' : 'ins'
  let at = 0
  return (
    <>
      <span dir="auto" className={styles.words}>
        {parts ? (
          parts.map((part) => {
            const start = at
            at += part.text.length
            const text = written(line, marks, start, at)
            return part.changed ? (
              <Changed key={start} className={styles.changed}>
                {text}
              </Changed>
            ) : (
              <Fragment key={start}>{text}</Fragment>
            )
          })
        ) : from === undefined ? (
          written(line, marks, 0, end)
        ) : (
          <>
            {written(line, marks, 0, from)}
            <span ref={brought} tabIndex={-1} className={styles.brought}>
              {written(line, marks, from, end)}
            </span>
          </>
        )}
      </span>
      {left > 0 ? (
        <>
          <AriaButton
            className={styles.more}
            onPress={() => {
              isPressed.current = true
              setAsked({ line, shown: end + step(left, MORE_CHARACTERS), from: end })
            }}
            data-testid={tid(testId, 'more-characters')}
          >
            <bdi>{more(left)}</bdi>
          </AriaButton>
          <Cut />
        </>
      ) : null}
    </>
  )
}
