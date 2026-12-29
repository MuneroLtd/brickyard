'use client'
// JsonView: JSON data to read, folded and opened by press or by keys. It is a tree (React Aria's Tree, with Tree's rows
// and keys), so level and place are announced.
//
// - Names and values are drawn as text, whatever they hold, and never as HTML. None goes into an id or an attribute: a
//   row's id is its place ("0.3"), and its name for a screen reader is what it shows.
// - Large data stays usable: only what is open is read and drawn. A list or an object of more than a hundred entries is
//   folded into ranges ("0 to 49"), and ranges into ranges, twenty at most, so any entry of 10,000 is three steps and
//   about eighty rows away. React Aria draws every row again on each move of the focus, so rows are what a key press
//   costs. Long text is folded too, and opens in pieces.
// - The kind of a value is told by how it is written, as in JSON: text in quotes, a list in brackets. Never by colour.
import { type ReactNode, useState } from 'react'
import { Tree as AriaTree, useLocale } from 'react-aria-components'
import { treeRow } from '../internal/treeRow'
import { type TestIdProps, tid } from '../utils'
import styles from './JsonView.module.css'

/** The words JsonView says itself. A word in braces stands for the value in its place. */
export interface JsonViewWords {
  /** How much a closed list holds. @default {count} items */
  readonly items: string
  /** @default 1 item */
  readonly item: string
  /** How much a closed object holds. @default {count} fields */
  readonly fields: string
  /** @default 1 field */
  readonly field: string
  /** How long a folded text is. @default {count} characters */
  readonly characters: string
  /** A range of a long list, object or text. @default {from} to {to} */
  readonly range: string
}

const WORDS: JsonViewWords = {
  items: '{count} items',
  item: '1 item',
  fields: '{count} fields',
  field: '1 field',
  characters: '{count} characters',
  range: '{from} to {to}',
}

export interface JsonViewProps extends TestIdProps {
  /** Its name: "Response". Give this or `labelledBy`. */
  readonly label?: string
  /** The id of a visible heading that names it. */
  readonly labelledBy?: string
  /** The data, parsed: what `JSON.parse` returns. */
  readonly value: unknown
  /** How many levels are open at first. 0: every list and object is folded. @default 1 */
  readonly defaultOpenLevels?: number
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<JsonViewWords>
}

/** Up to this many entries are drawn as they are. */
const WHOLE = 100
/** The shortest range; the others are 10, 100... times as long. */
const RANGE = 50
/** The most ranges drawn at once. */
const RANGES = 20
/** Text longer than this is folded. */
const LONG_TEXT = 200
/** The length of one piece of a long text. */
const PIECE = 1000
/** Levels stop opening by themselves once this many rows are drawn. */
const FIRST_ROWS = 100

/** What can be opened: a list, an object or a long text, or a range of one. */
interface Folder {
  readonly kind: 'list' | 'object' | 'text'
  /** Where it starts in the whole: not 0 only for a range. */
  readonly from: number
  readonly size: number
  /** How much the whole holds: entries, or characters of a text. */
  readonly total: number
  /** The entry at an index of the whole. */
  readonly at: (index: number) => { readonly name?: string; readonly value: unknown }
}

/** A cut in a text: at the space before it, if there is one close by, and never between the two halves of a character. */
function cut(text: string, at: number): number {
  if (at <= 0) return 0
  if (at >= text.length) return text.length
  const space = text.slice(Math.max(0, at - 40), at).search(/\s\S*$/)
  if (at > 40 && space >= 0) return at - 40 + space + 1
  return /^[\uDC00-\uDFFF]/.test(text.charAt(at)) ? at - 1 : at
}

/** The ranges of a folder with more entries than are drawn at once. Undefined for one that is drawn as it is. */
function rangesOf(folder: Folder): readonly Folder[] | undefined {
  if (folder.size <= WHOLE) return undefined
  let step = RANGE
  while (folder.size / step > RANGES) step *= 10
  return Array.from({ length: Math.ceil(folder.size / step) }, (_, i) => ({ ...folder, from: folder.from + i * step, size: Math.min(step, folder.size - i * step) }))
}

/** What a value opens as. Undefined for one that is drawn whole. */
function folderOf(value: unknown): Folder | undefined {
  if (typeof value === 'string') {
    if (value.length <= LONG_TEXT) return undefined
    return { kind: 'text', from: 0, size: Math.ceil(value.length / PIECE), total: value.length, at: (i) => ({ value: value.slice(cut(value, i * PIECE), cut(value, (i + 1) * PIECE)) }) }
  }
  if (typeof value !== 'object' || value === null || value instanceof Date) return undefined
  if (Array.isArray(value)) return { kind: 'list', from: 0, size: value.length, total: value.length, at: (i) => ({ name: String(i), value: value[i] as unknown }) }
  const names = Object.keys(value)
  return { kind: 'object', from: 0, size: names.length, total: names.length, at: (i) => ({ name: names[i] ?? '', value: (value as Readonly<Record<string, unknown>>)[names[i] ?? ''] }) }
}

/** A value as JSON writes it. Not `String` for text: a line break in it is drawn as \n, on one line. */
function written(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value)
  if (value instanceof Date) return JSON.stringify(value) ?? 'null'
  return String(value)
}

/** A name as it is, or in quotes, as JSON writes it, where it would be hard to see: empty, or with a space or a quote. */
const writtenName = (name: string): string => (/^[^\s"\\]+$/.test(name) ? name : JSON.stringify(name))

/** The places open at first: level by level, until there are rows enough. */
function firstOpen(value: unknown, levels: number): ReadonlySet<string> {
  const open = new Set<string>()
  let rows = 0
  let level: readonly { readonly place: string; readonly value: unknown }[] = [{ place: '', value }]
  for (let depth = 0; depth <= levels && level.length > 0; depth += 1) {
    const next: { place: string; value: unknown }[] = []
    for (const { place, value: at } of level) {
      const folder = folderOf(at)
      if (!folder || folder.kind === 'text' || rows >= FIRST_ROWS) continue
      open.add(place)
      const ranges = rangesOf(folder)
      rows += ranges?.length ?? folder.size
      // Ranges stay folded.
      for (let i = 0; !ranges && i < folder.size; i += 1) next.push({ place: under(place, i), value: folder.at(i).value })
    }
    level = next
  }
  return open
}

const under = (place: string, index: number): string => (place === '' ? '' : place + '.') + String(index)

export function JsonView({ label, labelledBy, value, defaultOpenLevels = 1, words, testId }: JsonViewProps) {
  if ((label === undefined) === (labelledBy === undefined)) throw new Error('JsonView: name it with a label or labelledBy, one of the two.')
  const say = { ...WORDS, ...words }
  const { locale } = useLocale()
  const number = new Intl.NumberFormat(locale)
  // The whole value is the place ''. It has no row, so it is always open.
  const [open, setOpen] = useState<ReadonlySet<string>>(() => firstOpen(value, defaultOpenLevels))
  // Data often comes after the first drawing. Its first levels open then, as they would have; later data keeps what is open.
  const folder = folderOf(value)
  const holds = folder !== undefined && folder.kind !== 'text' && folder.size > 0
  const [held, setHeld] = useState(holds)
  if (holds !== held) {
    setHeld(holds)
    if (holds) setOpen(firstOpen(value, defaultOpenLevels))
  }

  const summary = (folder: Folder, text: string): ReactNode => {
    if (folder.kind === 'text') {
      return (
        <>
          <span className={styles.value}>{written(text.slice(0, cut(text, LONG_TEXT))).slice(0, -1)}…</span> <span className={styles.size}>{say.characters.replaceAll('{count}', number.format(text.length))}</span>
        </>
      )
    }
    const list = folder.kind === 'list'
    if (folder.size === 0) return <span className={styles.value}>{list ? '[]' : '{}'}</span>
    const size = folder.size === 1 ? (list ? say.item : say.field) : (list ? say.items : say.fields).replaceAll('{count}', number.format(folder.size))
    return (
      <>
        <span className={styles.value}>{list ? '[…]' : '{…}'}</span> <span className={styles.size}>{size}</span>
      </>
    )
  }

  const row = (place: string, name: string | undefined, at: unknown): ReactNode => {
    const folder = folderOf(at)
    const opens = folder !== undefined && folder.size > 0
    return treeRow({
      id: place,
      textValue: name ?? place,
      isNamedByContent: true,
      isBranch: opens,
      testId,
      part: 'entry',
      content: (
        <span className={styles.entry}>
          {name === undefined ? null : (
            <>
              <span className={styles.name}>{writtenName(name)}</span>
              <span className={styles.colon}>:</span>{' '}
            </>
          )}
          {folder ? summary(folder, typeof at === 'string' ? at : '') : <span className={styles.value}>{written(at)}</span>}
        </span>
      ),
      rows: opens ? (open.has(place) ? entries(place, folder) : [piece(under(place, 0), '')]) : null,
    })
  }

  /** What an open place holds: its entries, or the ranges they are folded into. */
  const entries = (place: string, folder: Folder): ReactNode[] => {
    const ranges = rangesOf(folder)
    if (ranges) return ranges.map((r, i) => range(under(place, i), r))
    return Array.from({ length: folder.size }, (_, i) => {
      const { name, value: at } = folder.at(folder.from + i)
      return folder.kind === 'text' ? piece(under(place, i), String(at)) : row(under(place, i), name, at)
    })
  }

  /** A list counts from 0, as its entries do. Fields and characters count from 1. */
  const range = (place: string, folder: Folder): ReactNode => {
    const unit = folder.kind === 'text' ? PIECE : 1
    const first = folder.kind === 'list' ? 0 : 1
    const from = number.format(folder.from * unit + first)
    const to = number.format(Math.min((folder.from + folder.size) * unit, folder.total) - 1 + first)
    return treeRow({
      id: place,
      textValue: from,
      isNamedByContent: true,
      isBranch: true,
      testId,
      part: 'range',
      content: (
        <span className={styles.range}>
          <bdi>{say.range.replaceAll('{from}', from).replaceAll('{to}', to)}</bdi>
        </span>
      ),
      rows: open.has(place) ? entries(place, folder) : [piece(under(place, 0), '')],
    })
  }

  const piece = (place: string, text: string): ReactNode =>
    treeRow({ id: place, textValue: place, isNamedByContent: true, isBranch: false, testId, part: 'text', content: <span className={styles.text}>{text}</span> })

  const whole = folderOf(value)
  return (
    <div className={styles.root}>
      <AriaTree
        aria-label={label}
        aria-labelledby={labelledBy}
        className={styles.tree}
        expandedKeys={open}
        onExpandedChange={(keys) => setOpen(new Set(['', ...[...keys].map(String)]))}
        data-testid={tid(testId)}
        data-state="idle"
      >
        {whole && whole.kind !== 'text' && whole.size > 0 ? entries('', whole) : row('0', undefined, value)}
      </AriaTree>
    </div>
  )
}
