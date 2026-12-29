'use client'
// The table Table and DataTable both draw: its named scroll region, caption, header, rows, narrow layout, and the loading,
// empty and failed states. What it draws is described in Table.tsx; DataTable adds what sorts and selects through `sort`
// on a column and `rowProps`, so an app that uses Table alone carries none of it.
import { type ReactNode, type RefObject, useRef } from 'react'
import styles from '../Table/Table.module.css'
import type { TableColumn, TableProps, TableStackBelow } from '../Table/Table'
import { cx, dataStateFrom, itemIds, tid } from '../utils'
import edgeFade from './edgeFade.module.css'
import { FailureSlot } from './FailureSlot'
import { hasFailure } from './hasFailure'
import { type Breakpoint, useContainerBreakpoint } from './layout'
import loading from './loading.module.css'
import { LoadingLines } from './LoadingLines'
import { useHiddenEnds } from './useHiddenEnds'
import { useOverflows } from './useOverflows'

export interface TableViewColumn<T> extends TableColumn<T> {
  /** The rows are sorted by this column, this way (aria-sort). */
  readonly sort?: 'ascending' | 'descending' | undefined
  /** Its cells are one control, drawn straight in the cell: no wrapper, and no label when stacked. */
  readonly isControl?: boolean
}

export interface TableViewProps<T> extends TableProps<T> {
  readonly columns: readonly TableViewColumn<T>[]
  /** Set when the table can stack (useStacked). */
  readonly measured?: Measured
  /** More attributes for a row. */
  readonly rowProps?: (row: T) => Readonly<Record<string, unknown>>
}

/** The size classes each stackBelow value stacks in: every class below the one it names. */
const STACKED_IN: Readonly<Record<TableStackBelow, readonly Breakpoint[]>> = {
  medium: ['compact'],
  expanded: ['compact', 'medium'],
}

/** A header that renders nothing gives a stacked cell no label. */
const isEmptyHeader = (header: ReactNode): boolean => header === null || header === undefined || header === '' || typeof header === 'boolean'

export interface Measured {
  readonly ref: RefObject<HTMLDivElement | null>
  readonly bp: Breakpoint
  readonly stack: boolean
  readonly overflows: boolean
}

/**
 * The region of a table that can stack: its own size class, and whether that stacks it. A component calls it only when
 * narrowLayout is "stack", so its observers start on the region that is there.
 */
export function useStacked(stackBelow: TableStackBelow = 'medium'): Measured {
  const ref = useRef<HTMLDivElement>(null)
  const bp = useContainerBreakpoint(ref)
  return { ref, bp, stack: STACKED_IN[stackBelow].includes(bp), overflows: useOverflows(ref) }
}

export function TableView<T>({
  caption,
  captionVisibility = 'visible',
  labelledBy,
  columns,
  rows,
  rowKey,
  emptyText = 'Nothing to show yet.',
  isBusy = false,
  loadingText = 'Loading…',
  error,
  density = 'md',
  testId,
  measured,
  rowProps,
}: TableViewProps<T>) {
  const own = useRef<HTMLDivElement>(null)
  const region = measured?.ref ?? own
  const stack = measured?.stack ?? false
  const ends = useHiddenEnds(region, 'thead th', !stack)
  const failed = hasFailure(error)
  const isEmpty = rows.length === 0
  const refreshing = isBusy && !isEmpty
  const failedOver = failed && !isEmpty
  const captionShown = caption !== undefined && captionVisibility === 'visible'
  const state = dataStateFrom({ isLoading: isBusy, isInvalid: failed, isEmpty })
  // Stacked, the first row-header column moves first in the DOM, in the header row and every body row together, so the
  // reading order is the visual order (WCAG 1.3.2, C27) and each cell keeps its column header. As a table, the app's
  // order stands.
  const title = stack ? columns.find((c) => c.isRowHeader) : undefined
  const ordered = title ? [title, ...columns.filter((c) => c !== title)] : columns
  // Stacked only, the roles are restated on the real elements. Engines once dropped a table's semantics when its parts
  // were given another `display` (Safari until 17), and a redundant role is the user-agent workaround html-aria allows;
  // the table layout needs none, so it carries none.
  const role = (r: string) => (stack ? r : undefined)
  return (
    <>
      {failedOver ? <FailureSlot isBusy={isBusy} testId={testId} over>{error}</FailureSlot> : null}
      {/* The scroll region is named, and focusable so a keyboard user can scroll a wide table (axe scrollable-region-focusable),
          a deliberate tabIndex on a non-interactive element. With narrowLayout="stack" the tab stop is there only while the
          region scrolls, so a stacked table that fits adds none; the scroll default keeps it always, as before. */}
      <div className={styles.frame}>
        <div
          ref={region}
          className={cx(styles.wrap, edgeFade.fade, !captionShown && loading.refreshable, stack && styles.stack, captionShown && failedOver && styles.afterFailure)}
          role="region"
          aria-label={caption}
          aria-labelledby={labelledBy}
          tabIndex={measured && !measured.overflows ? undefined : 0}
          data-testid={tid(testId)}
          data-state={state}
          data-refreshing={refreshing || undefined}
          data-layout={measured && (stack ? 'stacked' : 'table')}
          data-bp={measured?.bp}
          data-more-start={ends.start || undefined}
          data-more-end={ends.end || undefined}
        >
          <table className={cx(styles.table, styles[density])} role={role('table')} aria-labelledby={labelledBy} aria-busy={isBusy || undefined} data-testid={tid(testId, 'table')}>
            {caption !== undefined ? <caption className={cx(styles.caption, !captionShown && 'by-visually-hidden', captionShown && refreshing && loading.underCaption)}>{caption}</caption> : null}
            {/* Stacked, the header row is visually hidden, never display: none, so every cell keeps its column header. */}
            <thead className={stack ? 'by-visually-hidden' : undefined} role={role('rowgroup')}>
              <tr role={role('row')}>
                {ordered.map((c) => (
                  <th key={c.key} scope="col" role={role('columnheader')} aria-sort={c.sort} className={cx(c.numeric && styles.num)} data-key={c.key}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role={role('rowgroup')}>
              {isEmpty ? (
                <tr role={role('row')}>
                  <td colSpan={columns.length} role={role('cell')} className={failed ? styles.failed : styles.empty} data-testid={failed ? undefined : tid(testId, isBusy ? 'loading' : 'empty')}>
                    {failed ? <FailureSlot isBusy={isBusy} testId={testId}>{error}</FailureSlot> : isBusy ? loadingText : emptyText}
                    {isBusy && !failed ? <LoadingLines className={styles.lines} /> : null}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={rowKey(row)} role={role('row')} {...itemIds(testId, 'row', rowKey(row))} {...rowProps?.(row)}>
                    {ordered.map((c) => {
                      const content = c.isAction ? <div className={styles.actions}>{c.cell(row)}</div> : c.cell(row)
                      // Stacked, a cell shows its column's name beside its value, hidden from assistive technology, which
                      // reads the real column header once. The title, an action and an empty header have no label.
                      const labelled = stack && c !== title && !c.isAction && !c.isControl && !isEmptyHeader(c.header)
                      const body = labelled ? (
                        <>
                          <span className={styles.cellLabel} aria-hidden="true" data-testid={tid(testId, 'cell-label')}>
                            {c.header}
                          </span>
                          <div className={styles.cellValue}>{content}</div>
                        </>
                      ) : (
                        content
                      )
                      const className = cx(c.numeric && styles.num, labelled && styles.labelled, c.isAction && styles.action)
                      return c.isRowHeader ? (
                        <th key={c.key} scope="row" role={role('rowheader')} className={cx(styles.rowHeader, className)}>
                          {body}
                        </th>
                      ) : (
                        <td key={c.key} role={role('cell')} className={className}>
                          {body}
                        </td>
                      )
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
