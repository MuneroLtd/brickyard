// A scroll box's focus handler: a control that takes focus while partly past the box's top or bottom edge
// is scrolled fully into it, as far as the box's scroll-padding asks (the room its focus ring needs). Firefox leaves a
// partly visible control where it is on focus (measured 18/12/26 on the component page's side list at 1440 px: the
// last row in sight kept 5 px of its ring below the box), so its ring would be cut (WCAG 2.4.7, 2.4.11). AppShell does
// the same for the page under its sticky bars.
import type { FocusEvent } from 'react'

export function revealFocused(event: FocusEvent<HTMLElement>): void {
  const box = event.currentTarget
  const el = event.target
  if (el === box) return
  const style = getComputedStyle(box)
  const b = box.getBoundingClientRect()
  const top = b.top + box.clientTop + (parseFloat(style.scrollPaddingTop) || 0)
  const bottom = b.top + box.clientTop + box.clientHeight - (parseFloat(style.scrollPaddingBottom) || 0)
  const r = el.getBoundingClientRect()
  // One taller than the room shows its top. Rounded outward to whole pixels, which is all Firefox keeps of scrollTop.
  let delta = 0
  if (r.height > bottom - top || r.top < top) delta = Math.floor(r.top - top)
  else if (r.bottom > bottom) delta = Math.ceil(r.bottom - bottom)
  if (delta !== 0) box.scrollTop += delta
}
