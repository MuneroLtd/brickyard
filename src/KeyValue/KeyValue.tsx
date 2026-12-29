// KeyValue: facts about one thing as label/value pairs, on a `dl`. Values
// are mono with tabular figures and carry their unit. A missing value is said in words ("Not known"), never 0 or a
// blank (an item may say its own words); a long value wraps. size="figure" sets each value large (the data-xl role) for dashboard and landing-page
// figures, in 2 to 4 columns chosen by the list's own width and never more columns than items. A grid of facts has two
// columns from a 22rem list and one below; columns={4} lets it use four in a wide list (from 62.5rem); never more columns
// than items.
import type { ReactNode } from 'react'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './KeyValue.module.css'

export type KeyValueLayout = 'grid' | 'rows'
export type KeyValueSize = 'default' | 'figure'
export type KeyValueColumns = 2 | 4

export interface KeyValueItem {
  /** A stable id for the fact (data-key on its row): "duration", "sample-rate". */
  readonly id: string
  readonly label: ReactNode
  /** The value with its unit. null, undefined or "" shows this item's `missingText`, else the list's. */
  readonly value: ReactNode | null | undefined
  /** Words for this item's missing value, over the list's `missingText` ("Never signed in"). */
  readonly missingText?: string
}

export interface KeyValueProps extends TestIdProps {
  /** The facts, in order: a label and a value each. */
  readonly items: readonly KeyValueItem[]
  /** grid: two columns of label over value once the list is 22rem wide, one below. rows: label left, value right. Ignored when size is figure. @default grid */
  readonly layout?: KeyValueLayout
  /** figure: label above a large value, 2 to 4 columns by the list's width, never more columns than items. @default default */
  readonly size?: KeyValueSize
  /** grid only: 4 lays the facts out in four columns once the list is 62.5rem wide (two from 22rem, one below), never more columns than items. 2 stays at two columns from 22rem. Ignored by rows and figure. @default 2 */
  readonly columns?: KeyValueColumns
  /** Words for a missing value. @default Not known */
  readonly missingText?: string
  /** Values in the body face instead of mono (prose values). @default false */
  readonly proseValues?: boolean
}

/** The most columns a figure list may use: its item count, capped at four. */
function figureMax(count: number): string | undefined {
  if (count >= 4) return styles.max4
  if (count === 3) return styles.max3
  if (count === 2) return styles.max2
  return styles.max1
}

/** The most columns a grid may use: the "columns" prop, and never more than its items. */
function columnsCap(columns: KeyValueColumns, items: number): string | undefined {
  const count = Math.min(columns, items)
  if (count >= 4) return styles.cap4
  if (count === 3) return styles.cap3
  if (count === 2) return styles.cap2
  return styles.cap1
}

export function KeyValue({ items, layout = 'grid', size = 'default', columns = 2, missingText = 'Not known', proseValues = false, testId }: KeyValueProps) {
  const figure = size === 'figure'
  return (
    <dl
      className={cx(
        styles.list,
        figure ? styles.figure : styles[layout],
        figure && figureMax(items.length),
        !figure && layout === 'grid' && columnsCap(columns, items.length),
        proseValues && styles.prose,
      )}
      data-testid={tid(testId)}
      data-size={size}
      data-state={dataStateFrom({ isEmpty: items.length === 0 })}
    >
      {items.map((item) => {
        const missing = item.value === null || item.value === undefined || item.value === ''
        return (
          <div key={item.id} className={styles.item} {...itemIds(testId, 'item', item.id)}>
            <dt className={styles.label}>{item.label}</dt>
            <dd className={cx(styles.value, missing && styles.missing)} data-missing={missing ? 'true' : undefined}>
              {missing ? (item.missingText ?? missingText) : item.value}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
