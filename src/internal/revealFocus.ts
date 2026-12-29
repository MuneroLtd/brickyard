/**
 * A callback ref for a container that can scroll: whatever takes focus inside it is brought wholly into view, with
 * room for its ring from the scroller's scroll-padding (WCAG 2.4.11 Focus Not Obscured, 2.4.13 Focus Appearance).
 * Browsers do not all do this: Firefox moves focus to a partly visible element without scrolling it fully into view
 * (https://bugzilla.mozilla.org/show_bug.cgi?id=1278864), so a control at a scrolling panel's edge kept its ring cut
 * off. Stable, so React attaches it once per element (React 19 runs the returned cleanup).
 */
export function revealFocus(node: HTMLElement | null): (() => void) | undefined {
  if (!node) return undefined
  const reveal = (e: FocusEvent) => {
    if (e.target instanceof Element) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  node.addEventListener('focusin', reveal)
  return () => node.removeEventListener('focusin', reveal)
}
