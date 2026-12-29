// Skeleton: the shape of content that is loading, in surface-raised (NN/g, P19). Static, no
// shimmer (only a live dot ever moves). The shapes are decorative (aria-hidden); `label` adds visually hidden words
// ("Loading orders…") for assistive tech. The region it stands in should be aria-busy (Card, RowList and Drawer
// take isBusy). Show nothing for loads under about a second.
import { cx, tid, type TestIdProps } from '../utils'
import styles from './Skeleton.module.css'

export type SkeletonVariant = 'line' | 'text' | 'block'

export interface SkeletonProps extends TestIdProps {
  /** line: one bar. text: several lines, the last shorter. block: a rectangle (media, a card body). @default line */
  readonly variant?: SkeletonVariant
  /** text: how many lines. @default 3 */
  readonly lines?: number
  /** A CSS width for line and block ("60%", "12rem"). @default 100% */
  readonly width?: string
  /** block: a CSS height. @default 8rem */
  readonly height?: string
  /** Words for assistive tech: "Loading orders…". Give it once per loading region. */
  readonly label?: string
}

export function Skeleton({ variant = 'line', lines = 3, width = '100%', height = '8rem', label, testId }: SkeletonProps) {
  return (
    <span className={cx(styles.skeleton, styles[variant])} data-testid={tid(testId)} data-state="loading">
      {label ? <span className="by-visually-hidden">{label}</span> : null}
      <span className={styles.shapes} aria-hidden="true">
        {variant === 'text' ? (
          Array.from({ length: lines }, (_, i) => <span key={i} className={styles.bar} style={{ width: i === lines - 1 && lines > 1 ? '62%' : '100%' }} />)
        ) : (
          <span className={styles.bar} style={variant === 'block' ? { width, height } : { width }} />
        )}
      </span>
    </span>
  )
}
