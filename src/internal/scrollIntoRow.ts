/** Where in its row an item is brought. */
export type RowAlign =
  /** The item's centre at the row's centre, as far as the row can scroll. */
  | 'centre'
  /** Only as far as needed for the item to lie wholly inside the row, its scroll-padding in from each edge. */
  | 'nearest'

export interface ScrollIntoRowOptions {
  readonly align: RowAlign
  /** `instant` for a follow that must not move (P33); ChapterList glides unless reduced motion asks it not to. */
  readonly behavior: ScrollBehavior
}

/**
 * Scrolls `row`, and only `row`, sideways so `item` is in view: never `scrollIntoView`, which scrolls every scrolling
 * ancestor and the page too (MDN), and never focus. The offset is relative (the item's edge minus the row's edge), so it
 * holds in right-to-left, where scrollLeft runs negative (MDN scrollLeft). `nearest` stops the row's
 * `scroll-padding-inline` in from each edge, so an item never lands under an edge fade (WCAG 2.4.12) or with its focus
 * ring cut by the scroller. The one way Brickyard brings an item into a row: Tabs' followSelected, ChapterList's
 * followCurrent, ToggleGroup's scroll variant and Prose's focus reveal in a scrolling table or code block.
 */
export function scrollIntoRow(row: HTMLElement, item: HTMLElement, { align, behavior }: ScrollIntoRowOptions): void {
  const r = row.getBoundingClientRect()
  const p = item.getBoundingClientRect()
  let by = 0
  if (align === 'centre') {
    by = (p.left + p.right) / 2 - (r.left + r.right) / 2
  } else {
    // The room is inside the row's border and its scroll-padding. An item wider than that room but not than the row
    // is centred, so neither end (nor its focus ring) is cut; one wider than the row shows its inline start.
    // Rounded outward to whole pixels, which is all Firefox and WebKit keep of scrollLeft, so the item is never left a
    // fraction short of the room (Prose's table links, measured 18/12/26).
    const style = getComputedStyle(row)
    const start = r.left + (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.scrollPaddingLeft) || 0)
    const end = r.right - (parseFloat(style.borderRightWidth) || 0) - (parseFloat(style.scrollPaddingRight) || 0)
    if (p.right - p.left > end - start && p.right - p.left <= r.right - r.left) by = Math.round((p.left + p.right) / 2 - (r.left + r.right) / 2)
    else if (p.right - p.left > end - start) by = style.direction === 'rtl' ? Math.ceil(p.right - end) : Math.floor(p.left - start)
    else if (p.left < start) by = Math.floor(p.left - start)
    else if (p.right > end) by = Math.ceil(p.right - end)
  }
  const left = row.scrollLeft + by
  // Feature-detected: a DOM without layout (jsdom, an app's component tests) has no Element.scrollTo.
  if (typeof row.scrollTo === 'function') row.scrollTo({ left, behavior })
  else row.scrollLeft = left
}
