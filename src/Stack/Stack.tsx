// Stack: vertical rhythm. Children one under another with a gap from the space scale (Every Layout's Stack; P54).
// The one way an app spaces blocks vertically: no margins between siblings.
import type { ReactNode } from 'react'
import gap from '../internal/gap.module.css'
import type { Space } from '../internal/layout'
import { cx, tid, type TestIdProps } from '../utils'
import styles from './Stack.module.css'

export interface StackProps extends TestIdProps {
  /** The gap between children, a step of the space scale. @default 4 */
  readonly gap?: Space
  /** Cross-axis alignment. stretch makes every child full width. @default stretch */
  readonly align?: 'stretch' | 'start' | 'center' | 'end'
  /** The element. Use ul/ol for a list of like things (then children are li). @default div */
  readonly as?: 'div' | 'section' | 'ul' | 'ol' | 'header' | 'footer' | 'form'
  /** Accessible name when `as` is section (a region needs one) or a list needs one. */
  readonly label?: string
  /** The items, one under the other. */
  readonly children?: ReactNode
}

export function Stack({ gap: g = '4', align = 'stretch', as: Tag = 'div', label, testId, children }: StackProps) {
  return (
    <Tag className={cx(styles.stack, gap.gap)} data-gap={g} data-align={align} aria-label={label} data-testid={tid(testId)} data-state="idle">
      {children}
    </Tag>
  )
}
