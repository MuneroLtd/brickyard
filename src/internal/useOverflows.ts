'use client'
import { type RefObject, useLayoutEffect, useState } from 'react'

const isBigger = (el: HTMLElement): boolean => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1

/**
 * True while an element's content is bigger than its box. A scrolling region whose content holds nothing focusable
 * must take focus itself, or keyboard users cannot scroll it (WCAG 2.1.1; axe rule scrollable-region-focusable,
 * https://dequeuniversity.com/rules/axe/4.10/scrollable-region-focusable). Only while it overflows, so a short body
 * adds no extra tab stop.
 */
export function useOverflows(ref: RefObject<HTMLElement | null>, height?: number): boolean {
  const [overflows, setOverflows] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const check = () => setOverflows(isBigger(el))
    const resize = new ResizeObserver(check)
    const watch = () => {
      resize.disconnect()
      resize.observe(el)
      for (const child of Array.from(el.children)) resize.observe(child)
      check()
    }
    const mutation = new MutationObserver(watch)
    mutation.observe(el, { childList: true })
    watch()
    return () => {
      resize.disconnect()
      mutation.disconnect()
    }
  }, [ref])
  // `height` is one the component sets on the content itself. Checked with the render that sets it, so the tab stop
  // does not wait for the ResizeObserver, which reports it a frame later.
  useLayoutEffect(() => {
    if (ref.current && height !== undefined) setOverflows(isBigger(ref.current))
  }, [ref, height])
  return overflows
}
