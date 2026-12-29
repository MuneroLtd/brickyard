'use client'
import { type RefObject, useEffect } from 'react'

/** The nearest element, from this one out, that sticks right now; null when none does (a short window). */
function stickyBand(from: HTMLElement): HTMLElement | null {
  for (let el: HTMLElement | null = from; el; el = el.parentElement) {
    if (getComputedStyle(el).position === 'sticky') return el
  }
  return null
}

/**
 * Keeps the focused control and its ring above a band that sticks to the bottom of the window (WCAG 2.4.11, 2.4.12):
 * when focus moves, by a key or by script, when the band grows (a line more, larger text) and when the window changes.
 * It scrolls only when the band covers the control. Browsers do not do this: they scroll a focused control into the
 * window, not out from under a sticky element, and none scrolls when the band grows over it.
 *
 * `reserved`: the page already keeps room for the band when it scrolls (AppShell's scroll-padding), so only the ring's
 * room is added here.
 */
export function useFocusClear(ref: RefObject<HTMLElement | null>, reserved: boolean): void {
  useEffect(() => {
    let frame = 0
    const clear = () => {
      const inner = ref.current
      const el = document.activeElement
      // Only what comes before the band can be under it: a dialog and a tab bar come after it.
      if (!inner || !(el instanceof HTMLElement) || !(inner.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) || el.contains(inner)) return
      const band = stickyBand(inner)
      if (!band) return
      const style = getComputedStyle(el)
      const ring = style.outlineStyle === 'none' ? 0 : (parseFloat(style.outlineWidth) || 0) + Math.max(0, parseFloat(style.outlineOffset) || 0)
      const box = el.getBoundingClientRect()
      const bar = band.getBoundingClientRect()
      if (box.bottom + ring <= bar.top || box.right <= bar.left || box.left >= bar.right) return
      const before = el.style.scrollMarginBottom
      el.style.scrollMarginBottom = `${Math.ceil((reserved ? 0 : bar.height) + ring)}px`
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
      el.style.scrollMarginBottom = before
    }
    // A frame later: after the browser's own scroll, and after AppShell has measured its bands.
    const soon = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(clear)
    }
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(soon)
    if (ref.current) sizes?.observe(ref.current)
    document.addEventListener('focusin', soon)
    window.addEventListener('resize', soon)
    return () => {
      cancelAnimationFrame(frame)
      sizes?.disconnect()
      document.removeEventListener('focusin', soon)
      window.removeEventListener('resize', soon)
    }
  }, [ref, reserved])
}
