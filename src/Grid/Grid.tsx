'use client'
// Grid: responsive columns, two ways (P57, P59).
// 1. minItemWidth: as many equal columns as fit, each at least that wide (repeat(auto-fit, minmax(min(X, 100%), 1fr))).
//    Pure CSS, no breakpoints: for tiles of like things.
// 2. columns: a span grid (default 4 / 8 / 12 columns at compact / medium / expanded and up), where each GridItem
//    says how many columns it spans per size class. The size class is the Grid's own width against the theme's
//    breakpoints, so a Grid in a sidebar behaves like one on a phone.
import { createContext, type ReactNode, useContext, useRef } from 'react'
import gap from '../internal/gap.module.css'
import { atBreakpoint, type Breakpoint, type Space, useContainerBreakpoint } from '../internal/layout'
import { cx, tid, type TestIdProps } from '../utils'
import styles from './Grid.module.css'

export type GridColumnCount = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
export type PerBreakpoint<T> = T | Partial<Record<Breakpoint, T>>

export interface GridProps extends TestIdProps {
  /** Auto-fit mode: each column at least this wide (theme sizes grid-sm … grid-xl). Overrides `columns`. */
  readonly minItemWidth?: 'sm' | 'md' | 'lg' | 'xl'
  /** Span mode: the number of columns per size class. @default { compact: 4, medium: 8, expanded: 12 } */
  readonly columns?: PerBreakpoint<GridColumnCount>
  /** The gap between cells, a step of the space scale. @default gutter */
  readonly gap?: Space
  /** The element. With ul/ol, items are li (GridItem as="li"). @default div */
  readonly as?: 'div' | 'section' | 'ul' | 'ol'
  /** Accessible name (for a section or a list). */
  readonly label?: string
  /** The tiles, or a GridItem for each where they span columns. */
  readonly children?: ReactNode
}

export interface GridItemProps extends TestIdProps {
  /** Columns spanned per size class (the nearest one at or below applies). @default all columns */
  readonly span?: PerBreakpoint<number>
  /** The element. @default div */
  readonly as?: 'div' | 'li' | 'section' | 'article'
  /** A stable id for this item in a list (data-key), so tests find the item without an index. */
  readonly itemKey?: string
  /** What the item holds. */
  readonly children?: ReactNode
}

const DEFAULT_COLUMNS: Partial<Record<Breakpoint, GridColumnCount>> = { compact: 4, medium: 8, expanded: 12 }

interface GridState {
  readonly columns: number
  readonly bp: Breakpoint
}
const GridContext = createContext<GridState | null>(null)

/** The Grid's current size class and column count (for items that adapt their content). */
export function useGrid(): GridState | null {
  return useContext(GridContext)
}

export function Grid({ minItemWidth, columns = DEFAULT_COLUMNS, gap: g = 'gutter', as: Tag = 'div', label, testId, children }: GridProps) {
  const ref = useRef<HTMLElement>(null)
  const bp = useContainerBreakpoint(ref)
  const count = atBreakpoint<number>(columns, bp, 12)
  const auto = minItemWidth !== undefined
  return (
    <GridContext.Provider value={{ columns: auto ? 0 : count, bp }}>
      <Tag
        ref={ref as never}
        className={cx(styles.grid, gap.gap)}
        data-gap={g}
        data-mode={auto ? 'auto' : 'span'}
        data-min={minItemWidth}
        data-columns={auto ? undefined : count}
        data-bp={bp}
        aria-label={label}
        data-testid={tid(testId)}
        data-state="idle"
      >
        {children}
      </Tag>
    </GridContext.Provider>
  )
}

export function GridItem({ span, as: Tag = 'div', itemKey, testId, children }: GridItemProps) {
  const grid = useContext(GridContext)
  const columns = grid?.columns || 12
  const effective = grid && grid.columns ? Math.max(1, Math.min(columns, Math.round(atBreakpoint<number>(span ?? columns, grid.bp, columns)))) : undefined
  return (
    <Tag className={styles.item} data-span={effective} data-key={itemKey} data-testid={tid(testId)} data-state="idle">
      {children}
    </Tag>
  )
}
