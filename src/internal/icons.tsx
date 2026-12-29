// The components' own icons: glyphs from Brickyard's one set (src/Icon/paths.ts), so a component's check or close is
// the same drawing as <Icon name="check" />. Decorative (aria-hidden), in currentColor so they take the text colour,
// at a pixel size the component picks (a checkbox tick is smaller than the theme's icon sizes). The meaning is always
// also in words (P32).
import type { SVGProps } from 'react'
import { ICON_FILLED, ICON_PATHS, ICON_STROKES, type IconName } from '../Icon/paths'

type GlyphProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { readonly size?: number }

function glyph(name: IconName) {
  function Glyph({ size = 18, ...props }: GlyphProps) {
    const filled = ICON_FILLED.has(name)
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={ICON_STROKES[name] ?? 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        data-name={name}
        {...props}
      >
        <path d={ICON_PATHS[name]} />
      </svg>
    )
  }
  return Glyph
}

/** Both ways a column sorts, one over the other: one drawing, so no two boxes overlap. */
export function SortIcon() {
  return (
    <svg width={12} height={20} viewBox="0 0 24 40" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS['chevron-up']} />
      <path d={ICON_PATHS['chevron-down']} transform="translate(0 16)" />
    </svg>
  )
}

export const CloseIcon = glyph('close')
export const ChevronUpIcon = glyph('chevron-up')
export const ChevronDownIcon = glyph('chevron-down')
export const ChevronLeftIcon = glyph('chevron-left')
export const ChevronRightIcon = glyph('chevron-right')
export const MoreIcon = glyph('more')
export const CheckIcon = glyph('check')
export const MinusIcon = glyph('minus')
export const PlusIcon = glyph('plus')
export const SearchIcon = glyph('search')
export const AlertIcon = glyph('alert')
export const InfoIcon = glyph('info')
export const SuccessIcon = glyph('circle-check')
export const GripIcon = glyph('grip')
export const CalendarIcon = glyph('calendar')
export const ArrangeIcon = glyph('move')
export const UndoIcon = glyph('undo')
export const TrashIcon = glyph('trash')
export const EditIcon = glyph('edit')
