// Cluster: a row that wraps. Buttons, tags, links side by side, flowing onto the next line when the space runs out
// (Every Layout's Cluster; P54). No breakpoints: it wraps by content.
import type { ReactNode } from 'react'
import gap from '../internal/gap.module.css'
import type { Space } from '../internal/layout'
import { cx, tid, type TestIdProps } from '../utils'
import styles from './Cluster.module.css'

export interface ClusterProps extends TestIdProps {
  /** The gap between items (both directions), a step of the space scale. @default 2 */
  readonly gap?: Space
  /** Main-axis distribution. between pushes the first and last items to the ends. @default start */
  readonly justify?: 'start' | 'center' | 'end' | 'between'
  /** Cross-axis alignment. @default center */
  readonly align?: 'start' | 'center' | 'end' | 'baseline' | 'stretch'
  /** The element. Use ul/ol for a list (children are li). @default div */
  readonly as?: 'div' | 'ul' | 'ol' | 'nav'
  /** Accessible name (needed when `as` is nav). */
  readonly label?: string
  /** Never wrap (a toolbar that scrolls instead). @default false */
  readonly noWrap?: boolean
  /** The items in the row. They wrap when it is full. */
  readonly children?: ReactNode
}

export function Cluster({ gap: g = '2', justify = 'start', align = 'center', as: Tag = 'div', label, noWrap = false, testId, children }: ClusterProps) {
  return (
    <Tag className={cx(styles.cluster, gap.gap)} data-gap={g} data-justify={justify} data-align={align} data-nowrap={noWrap || undefined} aria-label={label} data-testid={tid(testId)} data-state="idle">
      {children}
    </Tag>
  )
}
