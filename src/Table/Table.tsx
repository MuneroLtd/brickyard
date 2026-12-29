'use client'
// Table: columns compared across rows (NN/g data tables, P19b).
// A semantic table with `th scope="col"`, named by its caption or, inside a Card, by the Card's heading (`labelledBy`). Numeric cells right-aligned, mono, tabular; units go
// in the header, not every cell. On a narrow screen the table scrolls inside its own region (focusable, so keyboard
// users can scroll it), never the page, and each end that hides columns fades (data-more-start, data-more-end); or, opted in with narrowLayout="stack", each row is drawn as a card while its
// own region is under a size class, and it is still a table to assistive technology. Empty: one row saying why;
// loading with no rows yet: one row saying so. A refresh keeps the rows under a striped bar; a failed load (`error`)
// says what failed and offers Try again, in place of the rows or, when a refresh failed, over the table. Not a React Aria grid: no cell-by-cell keyboard model; put actions in
// cells as Buttons or Links (an `isAction` column).
import type { ReactNode } from 'react'
import { TableView, useStacked } from '../internal/TableView'
import type { TestIdProps } from '../utils'

export interface TableColumn<T> {
  /** A stable key: data-key on the header cell. */
  readonly key: string
  /** The header, with the unit: "Duration (s)". Stacked, it is each cell's label; an empty header gives none. */
  readonly header: ReactNode
  /** Right-aligned, mono, tabular figures. @default false */
  readonly numeric?: boolean
  /** The cell for a row. */
  readonly cell: (row: T) => ReactNode
  /**
   * This column's cells are the row headers (th scope="row"). Set it on the column that names a record: stacked, the
   * first row-header column comes first and is each card's title. @default false
   */
  readonly isRowHeader?: boolean
  /**
   * A column of a row's Buttons or Links (a Link `variant="standalone"`, so each is a 44 px target): its controls sit in
   * one row that wraps with a gap of `--space-2`. Its header stays visible text in the table; stacked, its cells have
   * no label and take the card's full width. @default false
   */
  readonly isAction?: boolean
}

export type TableDensity = 'md' | 'compact'

export type TableNarrowLayout = 'scroll' | 'stack'

export type TableStackBelow = 'medium' | 'expanded'

export interface TableProps<T> extends TestIdProps {
  /** The table's name. Shown as its caption unless captionVisibility is "hidden". Give this or `labelledBy`. */
  readonly caption?: string
  /** The id of a visible heading that names the table and its scroll region (a Card's `headingId`), instead of a caption. */
  readonly labelledBy?: string
  /** Whether the caption is shown, or only read by assistive technology. @default visible */
  readonly captionVisibility?: 'visible' | 'hidden'
  /** The columns, in order: a key, a header and the cell for a row. */
  readonly columns: readonly TableColumn<T>[]
  /** The records, one per row, in the order shown. */
  readonly rows: readonly T[]
  /** A stable id per row (data-key on the row). */
  readonly rowKey: (row: T) => string
  /** What an empty table says: "No jobs have run yet." */
  readonly emptyText?: ReactNode
  /** Loading: aria-busy, data-state="loading". With no rows, loadingText over skeleton lines; rows on screen stay, under a striped bar. */
  readonly isBusy?: boolean
  /** What a table loading with no rows yet says, in one row ("Loading checks…"). @default Loading… */
  readonly loadingText?: ReactNode
  /** The load failed: a `<LoadFailure>` (from EmptyState). With nothing on screen the failure takes its place; otherwise what is there stays and the failure sits over it. */
  readonly error?: ReactNode
  /** md: 9 px cell padding. compact: 6 px, for dense data (rows stay ≥ 36 px; actions in cells keep 44 px). @default md */
  readonly density?: TableDensity
  /**
   * What a narrow region does. scroll: the table keeps its columns and scrolls sideways in its region, each end that hides columns fading. stack: each row
   * is drawn as a card, its row header first, then one line per cell with the column's name beside the value, rows
   * divided by the table's rule; still a table to assistive technology. Stack a table of few records read one at a
   * time; keep scroll when a column is compared across rows; use RowList when there is nothing to compare. @default scroll
   */
  readonly narrowLayout?: TableNarrowLayout
  /**
   * With narrowLayout="stack", the size class of the table's own region from which it is a table again (as
   * Disclosure's `foldBelow`). medium: stacked under the theme's medium class (600 px on Munero). expanded: under the
   * expanded class (840 px); pick it when any column holds free text or paths, which under medium make the table scroll
   * sideways at 600 px. @default medium
   */
  readonly stackBelow?: TableStackBelow
}

export function Table<T>(props: TableProps<T>) {
  if ((props.caption === undefined) === (props.labelledBy === undefined)) throw new Error('Table: name it with a caption or labelledBy, one of the two.')
  // Only a stackable table reads its region's size class. Two components, so a
  // change of narrowLayout remounts the measuring one and its observers start on the region that is there.
  return props.narrowLayout === 'stack' ? <StackableTable<T> {...props} /> : <TableView<T> {...props} />
}

function StackableTable<T>(props: TableProps<T>) {
  return <TableView<T> {...props} measured={useStacked(props.stackBelow)} />
}
