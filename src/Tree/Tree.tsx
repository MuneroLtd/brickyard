'use client'
// Tree: items inside items, each branch opened and closed (React Aria's Tree). React Aria draws it as a treegrid, whose
// rows carry their level and place, with the keys of the APG tree view: arrows move, open and close, Home and End, and
// typed letters. Right to left, the left and right arrows change places.
//
// - Items are plain data, so a server component can pass them. Only the rows of open branches are drawn.
// - A branch with `hasChildren` and no `children` is not loaded yet: opening it calls `onLoad`, and it says it is loading
//   until its children, or a `loadError` with Try again, arrive.
// - One pattern of selection: none, where a press opens a branch or acts on a leaf, or one item at a time.
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Tree as AriaTree } from 'react-aria-components'
import { FailureSlot } from '../internal/FailureSlot'
import { hasFailure } from '../internal/hasFailure'
import { AlertIcon } from '../internal/icons'
import { LoadingLines } from '../internal/LoadingLines'
import loading from '../internal/loading.module.css'
import { safeHref } from '../internal/safeHref'
import { treeRow } from '../internal/treeRow'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import styles from './Tree.module.css'

export interface TreeItem {
  /** Its stable id, unique in the whole tree, given to the callbacks and shown as `data-key`. */
  readonly id: string
  /** Its name: what a screen reader says, and what typed letters find. */
  readonly label: string
  /** A second line under the label. */
  readonly description?: string
  /** An icon before the label (decorative). */
  readonly icon?: ReactNode
  /** Makes it a link: a relative address, or one of http, https, mailto or tel. Any other is ignored. A branch that is a link opens by its button and the arrow keys. */
  readonly href?: string
  /** Its items: it is a branch, even with none. */
  readonly children?: readonly TreeItem[]
  /** It is a branch whose `children` are not loaded yet. */
  readonly hasChildren?: boolean
  /** Why its children could not be loaded, in one sentence, shown in their place with Try again. */
  readonly loadError?: string
  /** Why it cannot be chosen, in one sentence. It is still reached and opened. */
  readonly disabledReason?: string
}

export type TreeSelectionMode = 'none' | 'single'

/** The words Tree says itself. */
export interface TreeWords {
  /** In a branch whose items are on their way. @default Loading… */
  readonly loading: string
  /** In a branch with no items. @default Nothing here */
  readonly empty: string
  /** After what went wrong, on the row that loads a branch again. @default Try again */
  readonly retry: string
}

const WORDS: TreeWords = { loading: 'Loading…', empty: 'Nothing here', retry: 'Try again' }

export interface TreeProps extends TestIdProps {
  /** The tree's name: "Folders". Give this or `labelledBy`. */
  readonly label?: string
  /** The id of a visible heading that names it. */
  readonly labelledBy?: string
  /** The items of the first level, each with its own. */
  readonly items: readonly TreeItem[]
  /** The ids of the open branches (controlled). */
  readonly expandedKeys?: readonly string[]
  /** The ids open at first, when uncontrolled. */
  readonly defaultExpandedKeys?: readonly string[]
  /** Called with the ids of every open branch when one opens or closes. */
  readonly onExpandedChange?: (keys: readonly string[]) => void
  /** Called with the id of a branch to load: one with `hasChildren` and no `children`, once when it is open, however it opened, and on Try again. */
  readonly onLoad?: (id: string) => void
  /** none: a press opens a branch, and acts on a leaf. single: a press chooses an item. @default none */
  readonly selectionMode?: TreeSelectionMode
  /** The id of the chosen item (controlled). null: none. */
  readonly selectedKey?: string | null
  /** The id chosen at first, when uncontrolled. */
  readonly defaultSelectedKey?: string
  /** Called with the id of the item chosen. */
  readonly onSelectionChange?: (id: string) => void
  /** Called with the id of a leaf that is pressed, with selectionMode="none". Not for a link. */
  readonly onAction?: (id: string) => void
  /** What a tree with no items says: "No folders yet." */
  readonly emptyText?: ReactNode
  /** The items are loading: data-state="loading". Items on screen stay, under a striped bar. @default false */
  readonly isBusy?: boolean
  /** The load failed: a `<LoadFailure>` (from EmptyState), in place of the items, or over them when there are any. */
  readonly error?: ReactNode
  /** Replaces any of the component's own words; the rest keep their defaults. */
  readonly words?: Partial<TreeWords>
}

const isBranch = (item: TreeItem): boolean => item.children !== undefined || item.hasChildren === true
const isUnloaded = (item: TreeItem): boolean => item.hasChildren === true && item.children === undefined

const hasUnloaded = (items: readonly TreeItem[], id: string): boolean => items.some((i) => (i.id === id ? isUnloaded(i) : hasUnloaded(i.children ?? [], id)))

/** The open branches that are drawn, from the top. */
function openBranches(items: readonly TreeItem[], open: ReadonlySet<string>): readonly TreeItem[] {
  return items.flatMap((i) => (isBranch(i) && open.has(i.id) ? [i, ...openBranches(i.children ?? [], open)] : []))
}

/**
 * The row that says a branch is loading leaves when its items come. If it had focus, the branch takes it. React Aria
 * draws the rows after Tree itself, so this waits for the row to be gone.
 */
const keepFocus = (branch: string) => (note: HTMLElement | null) => {
  const row = note?.closest('[role="row"]')
  const tree = note?.closest<HTMLElement>('[role="treegrid"]') ?? null
  return () => {
    if (!row || row !== document.activeElement) return
    queueMicrotask(() => {
      // Focus is lost to the page, or React Aria has put it on the tree itself.
      if ([null, document.body, tree].includes(document.activeElement as HTMLElement | null)) tree?.querySelector<HTMLElement>(`[data-key="${CSS.escape(branch)}"]`)?.focus()
    })
  }
}

export function Tree({
  label,
  labelledBy,
  items,
  expandedKeys,
  defaultExpandedKeys,
  onExpandedChange,
  onLoad,
  selectionMode = 'none',
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  onAction,
  emptyText = 'Nothing to show yet.',
  isBusy = false,
  error,
  words,
  testId,
}: TreeProps) {
  if ((label === undefined) === (labelledBy === undefined)) throw new Error('Tree: name it with a label or labelledBy, one of the two.')
  const say = { ...WORDS, ...words }
  const treeId = useId()
  const [own, setOwn] = useState<readonly string[]>(defaultExpandedKeys ?? [])
  const open = new Set(expandedKeys ?? own)
  const branches = openBranches(items, open)
  const failed = hasFailure(error)

  const change = (next: ReadonlySet<unknown>) => {
    const keys = [...next].map(String)
    setOwn(keys)
    onExpandedChange?.(keys)
  }

  // An open branch with no items yet is asked for once, whoever opened it: a press, the app or `defaultExpandedKeys`. One
  // that has loaded is forgotten, so it is asked for again if the app empties it.
  const asked = useRef<Set<string>>(new Set())
  const load = (id: string) => {
    asked.current.add(id)
    onLoad?.(id)
  }
  useEffect(() => {
    if (!onLoad) return
    for (const id of asked.current) if (!hasUnloaded(items, id)) asked.current.delete(id)
    for (const i of branches) if (isUnloaded(i) && i.loadError === undefined && !asked.current.has(i.id)) load(i.id)
  })

  const row = (item: TreeItem): ReactNode => {
    const refused = Boolean(item.disabledReason)
    const branch = isBranch(item)
    const href = refused ? undefined : safeHref(item.href)
    const act = selectionMode === 'none' && !branch && !refused && href === undefined && onAction ? () => onAction(item.id) : undefined
    return treeRow({
      id: item.id,
      textValue: item.label,
      isBranch: branch,
      isRefused: refused,
      testId,
      part: 'item',
      item: {
        ...(href !== undefined ? { href } : {}),
        ...(refused ? { isDisabled: true } : {}),
        ...(act ? { onAction: act } : {}),
      },
      content: (
        <span className={styles.content}>
          {item.icon ? (
            <span className={styles.icon} aria-hidden="true">
              {item.icon}
            </span>
          ) : null}
          <span className={styles.words}>
            <span className={styles.label}>{item.label}</span>
            {item.description ? <span className={styles.description}>{item.description}</span> : null}
            {item.disabledReason ? <span className={styles.description}>{item.disabledReason}</span> : null}
          </span>
        </span>
      ),
      rows: branch ? (open.has(item.id) && item.children?.length ? item.children.map(row) : [note(item)]) : null,
    })
  }

  /** The one row of a branch with no items to draw: loading, failed or empty. */
  const note = (item: TreeItem): ReactNode => {
    const failure = isUnloaded(item) ? item.loadError : undefined
    const text = failure !== undefined ? failure + ' ' + say.retry : isUnloaded(item) ? say.loading : say.empty
    return treeRow({
      // Not one an item could have.
      id: treeId + '.note:' + item.id,
      branch: item.id,
      textValue: text,
      isBranch: false,
      testId,
      part: failure !== undefined ? 'branch-error' : isUnloaded(item) ? 'branch-loading' : 'branch-empty',
      // Disabled for choosing only: a press still tries again.
      item: { isDisabled: true, ...(failure !== undefined ? { onAction: () => load(item.id) } : {}) },
      content: (
        <span
          className={cx(styles.content, styles.note, failure !== undefined && styles.failed)}
          ref={keepFocus(item.id)}
        >
          {failure !== undefined ? (
            <>
              <AlertIcon size={16} />
              <span>
                {failure} <span className={styles.retry}>{say.retry}</span>
              </span>
            </>
          ) : (
            text
          )}
        </span>
      ),
    })
  }

  const isEmpty = items.length === 0
  const waiting = branches.filter(isUnloaded)
  return (
    <div className={styles.root}>
      {failed && !isEmpty ? (
        <FailureSlot isBusy={isBusy} testId={testId} over>
          {error}
        </FailureSlot>
      ) : null}
      {/* A branch loads after it is opened, with focus on it: how that goes is announced. */}
      <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'status')}>
        {waiting.map((i) => i.label + ': ' + (i.loadError ?? say.loading)).join(' ')}
      </span>
      <AriaTree
        aria-label={label}
        aria-labelledby={labelledBy}
        // React Aria passes no aria-busy on.
        {...(isBusy ? { render: (props) => <div {...props} aria-busy="true" /> } : {})}
        className={cx(styles.tree, loading.refreshable)}
        expandedKeys={open}
        onExpandedChange={change}
        selectionMode={selectionMode}
        disallowEmptySelection
        disabledBehavior="selection"
        {...(selectedKey !== undefined ? { selectedKeys: selectedKey === null ? [] : [selectedKey] } : {})}
        {...(defaultSelectedKey !== undefined ? { defaultSelectedKeys: [defaultSelectedKey] } : {})}
        onSelectionChange={(keys) => {
          const [key] = keys
          if (key !== undefined) onSelectionChange?.(String(key))
        }}
        renderEmptyState={() =>
          failed ? (
            <FailureSlot isBusy={isBusy} testId={testId}>
              {error}
            </FailureSlot>
          ) : (
            <div className={styles.empty} data-testid={tid(testId, isBusy ? 'loading' : 'empty')}>
              {isBusy ? say.loading : emptyText}
              {isBusy ? <LoadingLines className={styles.lines} /> : null}
            </div>
          )
        }
        data-testid={tid(testId)}
        data-state={dataStateFrom({ isLoading: isBusy, isInvalid: failed, isEmpty })}
        data-refreshing={(isBusy && !isEmpty) || undefined}
      >
        {items.map(row)}
      </AriaTree>
    </div>
  )
}
