'use client'
// DataTable: a Table whose rows can be sorted and selected. It is a component of its own, so that an app that only shows
// tables carries neither the sorting nor a Checkbox. The table itself is Table's (internal/TableView): caption, scroll
// region, stacking, loading, empty and failed.
//
// - A native table, not a grid: Tab goes from control to control, and nothing moves by arrows.
// - Rows are data, not functions, so a server component can pass them. `sortValues` holds what a column sorts by.
// - sortMode="client" sorts the rows it has. sortMode="server" only says which sort was asked for: the app loads the rows.
// - Select all means the rows on screen, and skips the disabled ones. What is selected on other pages stays selected.
// - The sort and the number selected are announced; the number is also on screen, with the actions for what is selected.
// - Stacked, the header row is out of sight, so its controls stand above the rows.
// - A row's checkbox is the browser's own under Checkbox's look, not a Checkbox: 2,000 of those took most of the time the
//   table needed. It is drawn again only when its own row changes.
import { memo, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button as AriaButton, useLocale } from 'react-aria-components'
import { Checkbox } from '../Checkbox/Checkbox'
import { isDevelopment } from '../internal/dev'
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, SortIcon } from '../internal/icons'
import { type Measured, TableView, type TableViewColumn, useStacked } from '../internal/TableView'
import type { TableDensity, TableNarrowLayout, TableStackBelow } from '../Table/Table'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './DataTable.module.css'

export interface DataTableColumn {
  /** A stable key: the key of its values in a row's `cells` and `sortValues`, and `data-key` on the header cell. */
  readonly key: string
  /** The header, with the unit: "Total (£)". */
  readonly header: string
  /** Its header is a button that sorts by it. @default false */
  readonly isSortable?: boolean
  /** Right-aligned, mono, tabular figures. @default false */
  readonly numeric?: boolean
  /** The column that names a record. @default the first column */
  readonly isRowHeader?: boolean
  /** A column of a row's Buttons or Links. @default false */
  readonly isAction?: boolean
}

export interface DataTableRow {
  /** Its stable id: what a selection holds, and `data-key` on the row. */
  readonly id: string
  /** The record's name, which names its checkbox: "Order 1042". */
  readonly label: string
  /** What each column shows, by the column's key. */
  readonly cells: Readonly<Record<string, ReactNode>>
  /** What a column sorts by, where it is not the text or number shown: a date as 2026-03-12, a price as 1240. */
  readonly sortValues?: Readonly<Record<string, string | number>>
  /** It cannot be selected. @default false */
  readonly isDisabled?: boolean
  /** Why it cannot be selected, in one sentence, shown under its name. */
  readonly disabledReason?: string
}

export interface DataTableSort {
  /** The key of the column. */
  readonly column: string
  readonly direction: 'ascending' | 'descending'
}

export type DataTableSortMode = 'client' | 'server'

export type DataTableSelectionMode = 'none' | 'single' | 'multiple'

/** The words DataTable says itself. A word in braces stands for the value in its place. */
export interface DataTableWords {
  /** The header of the column of checkboxes when one row can be selected. @default Select */
  readonly select: string
  /** The name of the checkbox that selects every row on screen. @default Select all rows shown */
  readonly selectAll: string
  /** @default None selected */
  readonly noneSelected: string
  /** @default {count} selected */
  readonly selected: string
  /** Before the sort buttons of a stacked table. @default Sort by */
  readonly sortBy: string
  /** Announced when the sort changes. @default Sorted by {column}, {direction} */
  readonly sorted: string
  /** @default ascending */
  readonly ascending: string
  /** @default descending */
  readonly descending: string
}

const WORDS: DataTableWords = {
  select: 'Select',
  selectAll: 'Select all rows shown',
  noneSelected: 'None selected',
  selected: '{count} selected',
  sortBy: 'Sort by',
  sorted: 'Sorted by {column}, {direction}',
  ascending: 'ascending',
  descending: 'descending',
}

export interface DataTableProps extends TestIdProps {
  /** The table's name, shown above it unless captionVisibility is "hidden". Give this or `labelledBy`. */
  readonly caption?: string
  /** The id of a visible heading that names the table (a Card's `headingId`), instead of a caption. */
  readonly labelledBy?: string
  /** Whether the caption is shown, or only read by assistive technology. @default visible */
  readonly captionVisibility?: 'visible' | 'hidden'
  /** The columns, in order. */
  readonly columns: readonly DataTableColumn[]
  /** The records, one per row. With sortMode="server", in the order shown. */
  readonly rows: readonly DataTableRow[]
  /** The column the rows are sorted by, and which way (controlled). null: none. */
  readonly sort?: DataTableSort | null
  /** The sort it starts with, when uncontrolled. */
  readonly defaultSort?: DataTableSort
  /** Called with the new sort when a header is pressed: ascending first, then the other way. */
  readonly onSortChange?: (sort: DataTableSort) => void
  /** client: it sorts `rows` itself. server: the app sorts them and passes them in order. @default client */
  readonly sortMode?: DataTableSortMode
  /** Whether rows can be selected, and how many at once. @default none */
  readonly selectionMode?: DataTableSelectionMode
  /** The ids of the selected rows (controlled). It may hold rows that are not on screen. */
  readonly selectedKeys?: readonly string[]
  /** The ids selected at first, when uncontrolled. */
  readonly defaultSelectedKeys?: readonly string[]
  /** Called with the ids of every selected row when the selection changes. */
  readonly onSelectionChange?: (keys: readonly string[]) => void
  /** Buttons that act on what is selected, shown beside the count while anything is. */
  readonly selectionActions?: ReactNode
  /** Submits the ids selected on screen under this name, in a form. */
  readonly name?: string
  /** What an empty table says: "No orders yet." */
  readonly emptyText?: ReactNode
  /** Loading: aria-busy, data-state="loading". Rows on screen stay, under a striped bar. @default false */
  readonly isBusy?: boolean
  /** What a table loading with no rows yet says. @default Loading… */
  readonly loadingText?: ReactNode
  /** The load failed: a `<LoadFailure>` (from EmptyState), in place of the rows, or over them when there are any. */
  readonly error?: ReactNode
  /** md, or compact for dense data. Controls keep 44 px either way. @default md */
  readonly density?: TableDensity
  /** What a narrow region does. scroll: the table scrolls sideways. stack: each row is a card, with the sort and select-all controls above. @default scroll */
  readonly narrowLayout?: TableNarrowLayout
  /** With narrowLayout="stack", the size class from which it is a table again. @default medium */
  readonly stackBelow?: TableStackBelow
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<DataTableWords>
}

const SELECT = ' select'

/** What a row sorts by in a column: undefined when it has no value. */
function sortValue(row: DataTableRow, column: string): string | number | undefined {
  const value = row.sortValues?.[column] ?? row.cells[column]
  return value === '' || (typeof value !== 'string' && typeof value !== 'number') || Number.isNaN(value) ? undefined : value
}

/** The cells of a column are elements, such as links, and no row says what it sorts by, not even that it is empty: there is nothing to sort. */
const cannotSort = (rows: readonly DataTableRow[], column: string): boolean =>
  rows.some((r) => typeof r.cells[column] === 'object' && r.cells[column] !== null) && rows.every((r) => r.sortValues?.[column] === undefined && sortValue(r, column) === undefined)

/** The rows in the order of a sort. Equal rows keep their order, and a row with no value comes last both ways. */
function sorted(rows: readonly DataTableRow[], { column, direction }: DataTableSort, locale: string): readonly DataTableRow[] {
  const collator = new Intl.Collator(locale, { numeric: true })
  const sign = direction === 'ascending' ? 1 : -1
  return rows
    .map((row) => ({ row, value: sortValue(row, column) }))
    .sort((a, b) => {
      if (a.value === undefined || b.value === undefined) return Number(a.value === undefined) - Number(b.value === undefined)
      return sign * (typeof a.value === 'number' && typeof b.value === 'number' ? a.value - b.value : collator.compare(String(a.value), String(b.value)))
    })
    .map(({ row }) => row)
}

interface RowCheckboxProps {
  readonly id: string
  readonly label: string
  readonly isSelected: boolean
  readonly isDisabled: boolean
  readonly name: string | undefined
  readonly testId: string | undefined
  /** The same function on every draw. */
  readonly onToggle: (id: string, on: boolean) => void
}

const RowCheckbox = memo(function RowCheckbox({ id, label, isSelected, isDisabled, name, testId, onToggle }: RowCheckboxProps) {
  return (
    <label
      className={cx(styles.select, styles.check)}
      data-testid={testId}
      data-key={id}
      data-state={dataStateFrom({ isDisabled })}
      data-selected={isSelected || undefined}
      data-disabled={isDisabled || undefined}
    >
      <input
        type="checkbox"
        aria-label={label}
        checked={isSelected}
        disabled={isDisabled}
        name={name}
        value={id}
        onChange={(e) => onToggle(id, e.currentTarget.checked)}
        // Safari does not focus a checkbox that is pressed with a pointer.
        onClick={(e) => e.currentTarget.focus()}
      />
      <span className={styles.box} aria-hidden="true">
        {isSelected ? <CheckIcon size={14} /> : null}
      </span>
    </label>
  )
})

export function DataTable(props: DataTableProps) {
  if ((props.caption === undefined) === (props.labelledBy === undefined)) throw new Error('DataTable: name it with a caption or labelledBy, one of the two.')
  // Two components, as in Table: only a stackable table measures its region.
  return props.narrowLayout === 'stack' ? <StackableDataTable {...props} /> : <DataTableView {...props} />
}

function StackableDataTable(props: DataTableProps) {
  return <DataTableView {...props} measured={useStacked(props.stackBelow)} />
}

function DataTableView({
  caption,
  captionVisibility = 'visible',
  labelledBy,
  columns,
  rows,
  sort,
  defaultSort,
  onSortChange,
  sortMode = 'client',
  selectionMode = 'none',
  selectedKeys,
  defaultSelectedKeys,
  onSelectionChange,
  selectionActions,
  name,
  words,
  measured,
  testId,
  ...table
}: DataTableProps & { readonly measured?: Measured }) {
  const say = { ...WORDS, ...words }
  const id = useId()
  const { locale } = useLocale()
  const [ownSort, setOwnSort] = useState<DataTableSort | null>(defaultSort ?? null)
  const [ownKeys, setOwnKeys] = useState<readonly string[]>(defaultSelectedKeys ?? [])
  const isClient = sortMode === 'client'
  if (isClient && isDevelopment()) {
    const wrong = columns.find((c) => c.isSortable && cannotSort(rows, c.key))
    if (wrong) throw new Error(`DataTable: the column "${wrong.key}" is sortable, but its cells are elements: give its rows sortValues.${wrong.key}.`)
  }
  const asked = sort === undefined ? ownSort : sort
  // A sort that cannot happen is never drawn or announced as one.
  const by = asked && isClient && cannotSort(rows, asked.column) ? null : asked
  const keys = selectedKeys ?? ownKeys
  const column = by?.column
  const direction = by?.direction
  const shown = useMemo(
    () => (column === undefined || direction === undefined || !isClient ? rows : sorted(rows, { column, direction }, locale)),
    [rows, column, direction, isClient, locale],
  )
  const isStacked = measured?.stack ?? false
  const selectable = selectionMode !== 'none'

  const sortBy = (key: string) => {
    const next: DataTableSort = { column: key, direction: column === key && direction === 'ascending' ? 'descending' : 'ascending' }
    setOwnSort(next)
    onSortChange?.(next)
  }
  const select = (next: readonly string[]) => {
    // Each checkbox answers a form's reset by itself, from what it was when it was drawn. The table answers for them all.
    if (resetting.current) return
    setOwnKeys(next)
    onSelectionChange?.(next)
  }
  const root = useRef<HTMLDivElement>(null)
  const resetting = useRef(false)
  const [firstKeys] = useState(keys)
  // Part of each checkbox's key: after a reset they are drawn anew, as the browser has put its own marks on them.
  const [resets, setResets] = useState(0)
  const onReset = useRef<() => void>(undefined)
  useLayoutEffect(() => {
    onReset.current = () => {
      setResets((n) => n + 1)
      if (keys.length !== firstKeys.length || keys.some((k) => !firstKeys.includes(k))) select(firstKeys)
    }
  })
  useEffect(() => {
    const form = selectable ? root.current?.closest('form') : null
    if (!form) return undefined
    // First, on the way down: before the checkboxes hear it.
    const reset = (e: Event) => {
      if (e.target !== form) return
      onReset.current?.()
      resetting.current = true
      setTimeout(() => {
        resetting.current = false
      })
    }
    form.addEventListener('reset', reset, true)
    return () => form.removeEventListener('reset', reset, true)
  }, [selectable])
  const selected = useMemo(() => new Set(keys), [keys])
  const free = useMemo(() => new Set(rows.filter((r) => !r.isDisabled).map((r) => r.id)), [rows])
  const freeSelected = keys.length === 0 ? 0 : [...free].filter((k) => selected.has(k)).length

  // The actions leave with the selection, often because one of them was pressed. If it had focus, the count takes it.
  // What React removes gets no blur, so `held` still says so then.
  const status = useRef<HTMLSpanElement>(null)
  const held = useRef(false)
  const hasActions = selectable && keys.length > 0 && Boolean(selectionActions)
  useLayoutEffect(() => {
    if (hasActions || !held.current) return
    held.current = false
    if (document.activeElement === null || document.activeElement === document.body) status.current?.focus()
  }, [hasActions])

  const sortButton = (c: DataTableColumn) => {
    const way = c.key === column ? direction : undefined
    return (
      <AriaButton key={c.key} className={cx(styles.sort, isStacked && styles.boxed)} onPress={() => sortBy(c.key)} data-direction={way} {...itemIds(testId, 'sort', c.key)}>
        <span>
          {c.header}
          {/* In the table, aria-sort on the header says it. */}
          {isStacked && way ? <span className="by-visually-hidden">{', ' + say[way]}</span> : null}
        </span>
        <span className={styles.arrows} aria-hidden="true">
          {way === undefined ? <SortIcon /> : way === 'ascending' ? <ChevronUpIcon size={12} strokeWidth={3} /> : <ChevronDownIcon size={12} strokeWidth={3} />}
        </span>
      </AriaButton>
    )
  }
  const selectAll = (
    <Checkbox
      key={resets}
      isSelected={free.size > 0 && freeSelected === free.size}
      isIndeterminate={freeSelected > 0 && freeSelected < free.size}
      isDisabled={free.size === 0}
      onChange={(on) => select([...keys.filter((k) => !free.has(k)), ...(on ? free : [])])}
      testId={tid(testId, 'select-all')}
    >
      <span className={cx(!isStacked && 'by-visually-hidden')}>{say.selectAll}</span>
    </Checkbox>
  )
  const toggle = useRef<(id: string, on: boolean) => void>(undefined)
  useLayoutEffect(() => {
    toggle.current = (key, on) => {
      const others = selectionMode === 'single' ? [] : keys.filter((k) => k !== key)
      select(on ? [...others, key] : others)
    }
  })
  const onToggle = useCallback((key: string, on: boolean) => toggle.current?.(key, on), [])
  const selectRow = (row: DataTableRow) => (
    <RowCheckbox key={resets} id={row.id} label={row.label} isSelected={selected.has(row.id)} isDisabled={Boolean(row.isDisabled)} name={name} testId={tid(testId, 'select')} onToggle={onToggle} />
  )

  const rowHeader = (columns.find((c) => c.isRowHeader) ?? columns[0])?.key
  const drawn: TableViewColumn<DataTableRow>[] = columns.map((c) => ({
    key: c.key,
    // Stacked, the header is the label of each cell, and the buttons stand above.
    header: c.isSortable && !isStacked ? sortButton(c) : c.header,
    sort: c.key === column ? direction : undefined,
    numeric: c.numeric ?? false,
    isRowHeader: c.key === rowHeader,
    isAction: c.isAction ?? false,
    cell: (row) =>
      selectable && c.key === rowHeader && row.isDisabled && row.disabledReason ? (
        <>
          {row.cells[c.key]}
          <span className={styles.reason} data-testid={tid(testId, 'reason')}>
            {row.disabledReason}
          </span>
        </>
      ) : (
        row.cells[c.key]
      ),
  }))
  if (selectable) {
    drawn.unshift({
      key: SELECT,
      header: selectionMode === 'multiple' && !isStacked ? <div className={styles.select}>{selectAll}</div> : <span className="by-visually-hidden">{say.select}</span>,
      isControl: true,
      cell: selectRow,
    })
  }

  const sortable = columns.filter((c) => c.isSortable)
  const byHeader = columns.find((c) => c.key === column)?.header
  return (
    <div ref={root} className={cx(styles.root, isStacked && styles.stacked, selectable && styles.selectable)}>
      {caption !== undefined || selectable ? (
        <div className={cx(styles.bar, selectable && styles.tall, !selectable && captionVisibility === 'hidden' && 'by-visually-hidden')}>
          {caption !== undefined ? (
            <span id={id + '-caption'} className={cx(styles.caption, captionVisibility === 'hidden' && 'by-visually-hidden')} data-testid={tid(testId, 'caption')}>
              {caption}
            </span>
          ) : null}
          {selectable ? (
            <span ref={status} role="status" tabIndex={-1} className={styles.status} data-testid={tid(testId, 'selection-status')}>
              {keys.length === 0 ? say.noneSelected : say.selected.replaceAll('{count}', new Intl.NumberFormat(locale).format(keys.length))}
            </span>
          ) : null}
          {hasActions ? (
            <div
              className={styles.actions}
              onFocus={() => {
                held.current = true
              }}
              onBlur={() => {
                held.current = false
              }}
              data-testid={tid(testId, 'selection-actions')}
            >
              {selectionActions}
            </div>
          ) : null}
        </div>
      ) : null}
      {isStacked && (selectionMode === 'multiple' || sortable.length > 0) ? (
        <div className={styles.controls}>
          {selectionMode === 'multiple' ? selectAll : null}
          {sortable.length > 0 ? (
            <div role="group" aria-labelledby={id + '-sort'} className={styles.sorts}>
              <span id={id + '-sort'} className={styles.sortBy}>
                {say.sortBy}
              </span>
              {sortable.map(sortButton)}
            </div>
          ) : null}
        </div>
      ) : null}
      {sortable.length > 0 ? (
        <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'sort-status')}>
          {byHeader !== undefined && direction && !table.isBusy ? say.sorted.replaceAll('{column}', byHeader).replaceAll('{direction}', say[direction]) : null}
        </span>
      ) : null}
      <TableView<DataTableRow>
        {...table}
        labelledBy={labelledBy ?? id + '-caption'}
        columns={drawn}
        rows={shown}
        rowKey={(row) => row.id}
        rowProps={(row) => ({ 'data-selected': selected.has(row.id) || undefined, 'data-disabled': row.isDisabled || undefined })}
        testId={testId}
        {...(measured ? { measured } : {})}
      />
    </div>
  )
}
