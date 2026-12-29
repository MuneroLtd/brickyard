'use client'
import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react'

/** Which ends of a sideways-scrolling row hide part of their end item. */
export interface HiddenEnds {
  /** The first item (on the right in right-to-left) is hidden by more than its own inline padding. */
  readonly start: boolean
  /** The last item is. */
  readonly end: boolean
}

export interface HiddenEndsMeasure extends HiddenEnds {
  /** Read the row again now: after the component scrolled it itself, so the marks never lag a frame behind. */
  readonly remeasure: () => void
}

const NONE: HiddenEnds = { start: false, end: false }

/** Whether an item lies outside its row, on whichever side it overflows, by more than that side's own inline padding. */
function hiddenBeyondPadding(row: DOMRect, item: HTMLElement): boolean {
  const p = item.getBoundingClientRect()
  const style = getComputedStyle(item)
  const left = row.left - p.left - (parseFloat(style.paddingLeft) || 0)
  const right = p.right - row.right - (parseFloat(style.paddingRight) || 0)
  return Math.max(left, right) > 0.5
}

/**
 * Whether a scrolling row's first and last items (those matching `items`) are cut off, for an edge fade on each end
 * that hides something (Chrome's scroll-affordance guidance: each edge on its own). An end counts only while its item
 * is hidden by more than its own inline padding, so a row scrolled a few pixels never dims a wholly readable first item.
 * Measured from the boxes, so it holds in right-to-left with no sign arithmetic on scrollLeft. Re-read on every scroll,
 * whenever the row or its content changes size (a resize, text zoom, webfonts loading, a hidden row shown again) and
 * when items come or go. A row with no width (hidden) keeps what it last showed.
 */
export function useHiddenEnds(ref: RefObject<HTMLElement | null>, items: string, enabled: boolean): HiddenEndsMeasure {
  const [ends, setEnds] = useState<HiddenEnds>(NONE)
  const measureNow = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    const row = ref.current
    if (!enabled || !row) return undefined
    const measure = () => {
      if (row.clientWidth === 0) return
      const all = row.querySelectorAll<HTMLElement>(items)
      const first = all[0]
      const last = all[all.length - 1]
      const box = row.getBoundingClientRect()
      const start = first !== undefined && hiddenBeyondPadding(box, first)
      const end = last !== undefined && hiddenBeyondPadding(box, last)
      setEnds((was) => (was.start === start && was.end === end ? was : { start, end }))
    }
    measureNow.current = measure
    row.addEventListener('scroll', measure, { passive: true })
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    const watch = () => {
      if (resize) {
        resize.disconnect()
        resize.observe(row)
        for (const child of Array.from(row.children)) resize.observe(child)
      }
      measure()
    }
    const mutation = new MutationObserver(watch)
    mutation.observe(row, { childList: true, subtree: true })
    watch()
    return () => {
      measureNow.current = null
      row.removeEventListener('scroll', measure)
      resize?.disconnect()
      mutation.disconnect()
    }
  }, [ref, items, enabled])
  const remeasure = useCallback(() => measureNow.current?.(), [])
  const shown = enabled ? ends : NONE
  return { start: shown.start, end: shown.end, remeasure }
}
