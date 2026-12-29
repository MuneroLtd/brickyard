// Icon: one glyph from Brickyard's named set, drawn in currentColor with the set's 1.75 px stroke so it takes the text
// colour and matches the components' own icons. Decorative by default (aria-hidden): an icon beside words adds
// nothing for assistive tech, and the words carry the meaning (P32). Give `label` only for an icon that stands alone
// and means something on its own; an icon-only control is an IconButton, whose label is required.
import { tid, type TestIdProps } from '../utils'
import { ICON_FILLED, ICON_PATHS, ICON_STROKES, type IconName } from './paths'
import styles from './Icon.module.css'

export type IconSize = 'xs' | 'sm' | 'md'

export interface IconProps extends TestIdProps {
  /** Which glyph (see ICON_NAMES). */
  readonly name: IconName
  /** xs 16 px, sm 18 px, md 20 px (the theme's icon sizes). @default md */
  readonly size?: IconSize
  /** Words for an icon that means something on its own (role img). Leave out when words sit beside it. */
  readonly label?: string
}

export function Icon({ name, size = 'md', label, testId }: IconProps) {
  const filled = ICON_FILLED.has(name)
  return (
    <svg
      className={styles.icon}
      data-size={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={ICON_STROKES[name] ?? 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      data-testid={tid(testId)}
      data-state="idle"
      data-name={name}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}
