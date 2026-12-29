'use client'
// Which lines LogView draws: those in view and a screenful on each side, so a log of 100,000 lines is about 100
// elements. A line wraps, so its height is not known before it is drawn: it is estimated from its length, then measured.
// The line at the top of the view is the anchor. Whatever changes (new lines, a measured height, a search, the width),
// the view goes back to it, or to the end while it is pinned there.
import { type RefObject, useLayoutEffect, useRef, useState } from 'react'

export interface WindowLine {
  readonly id: string | number
  readonly text: string
}

/** The lines drawn, from `start` up to `end`, `top` px down a list `total` px high. Not measured yet: no `total`. */
export interface LogWindow {
  readonly start: number
  readonly end: number
  readonly top: number
  readonly total: number | undefined
}

/** Up to this many lines are all drawn, so the browser's own search and a screen reader have every one. */
const ALL = 500
/** How many are drawn before anything is measured, by a server too. */
const FIRST = 50
/** Taken where nothing is laid out (a test's DOM). */
const NO_LAYOUT = { view: 600, line: 20, columns: 80 }

interface Metrics {
  /** The height of one line of text. */
  readonly line: number
  /** The characters that fit across. */
  readonly columns: number
  /** What a row has besides its text. */
  readonly extra: number
}

/** Where each line starts, in px from the top. */
class Tops {
  private tops = new Float64Array(1024)
  count = 0

  get total(): number {
    return this.top(this.count)
  }

  top(index: number): number {
    return this.tops[index] ?? 0
  }

  clear() {
    this.count = 0
  }

  push(height: number) {
    if (this.count + 1 >= this.tops.length) {
      const more = new Float64Array(this.tops.length * 2)
      more.set(this.tops)
      this.tops = more
    }
    this.tops[this.count + 1] = this.total + height
    this.count += 1
  }

  /** Takes the measured heights of the lines from `start` on. */
  measure(start: number, heights: readonly number[]) {
    let moved = 0
    heights.forEach((height, i) => {
      const index = start + i
      const was = this.top(index + 1) - (this.top(index) - moved)
      if (height > 0 && Math.abs(height - was) > 0.01) moved += height - was
      this.tops[index + 1] = this.top(index + 1) + moved
    })
    if (moved !== 0) for (let i = start + heights.length + 1; i <= this.count; i += 1) this.tops[i] = this.top(i) + moved
  }

  /** The line at a place. */
  at(y: number): number {
    let low = 0
    let high = this.count - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (this.top(middle) <= y) low = middle
      else high = middle - 1
    }
    return low
  }
}

function heightOf(text: string, { line, columns, extra }: Metrics): number {
  let rows = 0
  let from = 0
  for (;;) {
    const to = text.indexOf('\n', from)
    rows += Math.max(1, Math.ceil(((to < 0 ? text.length : to) - from) / columns))
    if (to < 0) return rows * line + extra
    from = to + 1
  }
}

const isLonger = (before: readonly WindowLine[], after: readonly WindowLine[]): boolean =>
  before.length > 0 && after.length >= before.length && after[0]?.id === before[0]?.id && after[before.length - 1]?.id === before.at(-1)?.id

/** The place of a line in a list that has changed: its own, or that of the next one still there, or of the last one before. With none of them it is another log, which opens at its first line. */
function placeOf(index: number, before: readonly WindowLine[], after: readonly WindowLine[]): { readonly index: number; readonly isSame: boolean } {
  const id = before[index]?.id
  const same = after.findIndex((l) => l.id === id)
  if (same >= 0) return { index: same, isSame: true }
  const places = new Map(after.map((l, i) => [l.id, i]))
  const placeAt = (i: number) => places.get(before[i]?.id ?? '')
  for (let i = index + 1; i < before.length; i += 1) {
    const next = placeAt(i)
    if (next !== undefined) return { index: next, isSame: false }
  }
  for (let i = index - 1; i >= 0; i -= 1) {
    const last = placeAt(i)
    if (last !== undefined) return { index: last, isSame: false }
  }
  return { index: 0, isSame: false }
}

const firstWindow = (count: number, isPinned: boolean): LogWindow => {
  const drawn = count <= ALL ? count : FIRST
  return { start: isPinned ? count - drawn : 0, end: isPinned ? count : drawn, top: 0, total: undefined }
}

export interface LogWindowOptions {
  readonly lines: readonly WindowLine[]
  /** Kept at the end as lines come. */
  readonly isPinned: boolean
  /** The person scrolled away from the end, or back to it. */
  readonly onPinnedChange: (isPinned: boolean) => void
  readonly scroller: RefObject<HTMLElement | null>
  readonly list: RefObject<HTMLElement | null>
  /** An unseen box ten characters wide and one line high. */
  readonly ruler: RefObject<HTMLElement | null>
}

export function useLogWindow({ lines, isPinned, onPinnedChange, scroller, list, ruler }: LogWindowOptions): { readonly drawn: LogWindow; readonly onScroll: () => void } {
  const [drawn, setDrawn] = useState(() => firstWindow(lines.length, isPinned))
  const [size, setSize] = useState('')
  const known = useRef<{ lines: readonly WindowLine[]; size: string; tops: Tops } | null>(null)
  const anchor = useRef({ index: 0, offset: 0 })
  const lastTop = useRef(0)

  const windowAt = (el: HTMLElement, tops: Tops, y: number): LogWindow => {
    if (tops.count <= ALL) return { start: 0, end: tops.count, top: 0, total: tops.total }
    const view = el.clientHeight || NO_LAYOUT.view
    const start = tops.at(Math.max(0, y - view))
    const end = Math.min(tops.count, tops.at(y + 2 * view) + 1)
    return { start, end, top: tops.top(start), total: tops.total }
  }

  /** Draws another window, if it is another. */
  const draw = (next: LogWindow): boolean => {
    if (next.start === drawn.start && next.end === drawn.end && next.top === drawn.top && next.total === drawn.total) return false
    setDrawn(next)
    return true
  }

  // The width, the height, the font and the density all change what fits: the ruler follows the last two.
  useLayoutEffect(() => {
    const el = scroller.current
    const rule = ruler.current
    if (!el || !rule || typeof ResizeObserver === 'undefined') return undefined
    const read = () => setSize([el.clientWidth, el.clientHeight, rule.offsetWidth, rule.offsetHeight].join(' '))
    const observer = new ResizeObserver(read)
    observer.observe(el)
    observer.observe(rule)
    return () => observer.disconnect()
  }, [scroller, ruler])

  useLayoutEffect(() => {
    const el = scroller.current
    const rows = list.current
    if (!el || !rows) return
    const before = known.current
    const tops = before?.tops ?? new Tops()
    if (before === null || before.lines !== lines || before.size !== size) {
      const goesOn = before !== null && before.size === size && isLonger(before.lines, lines)
      if (!goesOn) {
        tops.clear()
        if (!isPinned && before !== null && before.lines !== lines && before.lines.length > 0) {
          const place = placeOf(anchor.current.index, before.lines, lines)
          anchor.current = { index: place.index, offset: place.isSame ? anchor.current.offset : 0 }
        }
      }
      const metrics = metricsOf(rows, ruler.current)
      for (let i = tops.count; i < lines.length; i += 1) tops.push(heightOf(lines[i]?.text ?? '', metrics))
      known.current = { lines, size, tops }
    }
    tops.measure(
      Math.min(drawn.start, lines.length),
      Array.from(rows.children, (row) => row.getBoundingClientRect().height),
    )
    const furthest = Math.max(0, tops.total - el.clientHeight)
    const top = isPinned ? furthest : Math.min(furthest, tops.top(anchor.current.index) + anchor.current.offset)
    // Drawn first, at its new height; this runs again before the browser paints.
    if (draw(windowAt(el, tops, top))) return
    if (Math.abs(el.scrollTop - top) >= 1) el.scrollTop = top
    lastTop.current = el.scrollTop
    if (isPinned) {
      const index = tops.at(top)
      anchor.current = { index, offset: top - tops.top(index) }
    }
  })

  const onScroll = () => {
    const el = scroller.current
    const tops = known.current?.tops
    if (!el || !tops) return
    const top = el.scrollTop
    // This hook's own move. The browser rounds it: taken as the person's, the place would drift with every new line.
    if (top === lastTop.current) return
    const isAtEnd = el.scrollHeight - el.clientHeight - top <= 2
    const wentUp = top < lastTop.current - 1
    const wentDown = top > lastTop.current + 1
    lastTop.current = top
    const index = tops.at(top)
    anchor.current = { index, offset: top - tops.top(index) }
    if (isPinned && wentUp && !isAtEnd) onPinnedChange(false)
    if (!isPinned && wentDown && isAtEnd) onPinnedChange(true)
    draw(windowAt(el, tops, top))
  }

  return { drawn: { ...drawn, start: Math.min(drawn.start, lines.length), end: Math.min(drawn.end, lines.length) }, onScroll }
}

function metricsOf(rows: HTMLElement, ruler: HTMLElement | null): Metrics {
  const row = rows.firstElementChild
  const text = row?.querySelector('[data-part="text"]')
  const rule = ruler?.getBoundingClientRect()
  if (!row || !text || !rule || rule.width === 0) return { line: NO_LAYOUT.line, columns: NO_LAYOUT.columns, extra: 0 }
  const place = text.getBoundingClientRect()
  return {
    line: rule.height,
    columns: Math.max(1, Math.floor((place.width / rule.width) * 10)),
    extra: Math.max(0, row.getBoundingClientRect().height - place.height),
  }
}
