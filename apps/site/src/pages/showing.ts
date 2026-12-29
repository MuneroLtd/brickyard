import { isValidElement } from 'react'
import type { CatalogueState } from '@munero/brickyard/component-index'
import type { Entry, MeasuredState } from '../entries'

/**
 * How a catalogue state is shown on a component's page. Inline, unless it cannot sit inside the page: then in a frame of
 * its own, the catalogue's single-state view. A state that draws a page's landmarks (a second main, or a page header's
 * banner and h1) is framed at once. A state that moves focus as it appears (an open overlay's focus trap, an
 * `initialFocus` other than "none") would pull a visitor's focus into the frame at load (WCAG 2.4.3), so its frame loads
 * when they ask for it. An open tooltip or a message in a corner (`overPage`) moves no focus, but it would lie over the
 * page, so it waits to be asked for too.
 */
export type Showing = 'inline' | 'frame' | 'frame-on-press'

const OVERLAY_ROLES = new Set(['dialog', 'alertdialog', 'tooltip'])
const LANDMARK_ROLES = new Set(['main', 'banner'])

export function showing(entry: Entry, m: MeasuredState | undefined, state: CatalogueState | undefined): Showing {
  if (state?.overPage) return 'frame-on-press'
  const roles = m ? [...m.roles, m.rootRole ?? ''] : []
  if (roles.some((r) => OVERLAY_ROLES.has(r))) return 'frame-on-press'
  // A combobox with its list: the list is an overlay with no role of its own, and focus is in the box.
  if (roles.includes('combobox') && roles.includes('listbox')) return 'frame-on-press'
  const hasInitialFocus = Object.values(entry.props).some((g) => g.props.some((p) => p.name === 'initialFocus'))
  const element = state?.render({})
  const props = isValidElement(element) && typeof element.props === 'object' && element.props !== null ? (element.props as Record<string, unknown>) : {}
  if (hasInitialFocus && props.initialFocus !== 'none') return 'frame-on-press'
  return roles.some((r) => LANDMARK_ROLES.has(r)) ? 'frame' : 'inline'
}
