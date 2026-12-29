'use client'
// A row of a tree, as Tree and JsonView draw it: indented by its level, with the button that opens and closes it, and its
// own rows after it. A function, not a component, so React Aria finds the rows among the tree's own children.
import type { ComponentProps, ReactNode } from 'react'
import { Button as AriaButton, TreeItem as AriaTreeItem, TreeItemContent, type TreeItemProps } from 'react-aria-components'
import { itemIds, tid } from '../utils'
import { ChevronRightIcon } from './icons'
import styles from './treeRow.module.css'

export interface TreeRowOptions {
  /** Its id in the tree. It is part of the row's DOM id, so it is never a value a person typed. */
  readonly id: string
  /** The branch it says something of, as `data-branch`. React Aria sets `data-key` itself, to the row's id. */
  readonly branch?: string
  /** What typed letters find it by. It names the row too, unless `isNamedByContent`. */
  readonly textValue: string
  /** The row is named by what it shows, and `textValue` goes into no attribute. */
  readonly isNamedByContent?: boolean
  /** It has rows of its own, drawn or not. */
  readonly isBranch: boolean
  /** It cannot be chosen: aria-disabled. Not said of a branch, which still opens. */
  readonly isRefused?: boolean
  readonly testId: string | undefined
  /** Its part's name. */
  readonly part: string
  readonly item?: Pick<TreeItemProps, 'href' | 'isDisabled' | 'onAction'>
  readonly content: ReactNode
  /** Its rows. While a branch is closed, any one row: React Aria draws none, but knows a branch only by having one. */
  readonly rows?: ReactNode
}

export function treeRow({ id, branch, textValue, isNamedByContent = false, isBranch, isRefused = false, testId, part, item, content, rows }: TreeRowOptions) {
  return (
    <AriaTreeItem
      key={id}
      id={id}
      textValue={textValue}
      hasChildItems={isBranch}
      className={styles.row}
      {...item}
      {...(isNamedByContent || isRefused
        ? {
            render: (props) => (
              <div
                {...(props as ComponentProps<'div'>)}
                {...(isNamedByContent ? { 'aria-label': undefined, 'aria-labelledby': undefined } : {})}
                {...(isRefused && !isBranch ? { 'aria-disabled': true } : {})}
              />
            ),
          }
        : {})}
      {...itemIds(testId, part, id)}
      {...(branch === undefined ? {} : { 'data-branch': branch })}
    >
      <TreeItemContent>
        {isBranch ? (
          <AriaButton slot="chevron" className={styles.toggle} data-testid={tid(testId, 'toggle')}>
            <ChevronRightIcon size={16} />
          </AriaButton>
        ) : (
          <span className={styles.leaf} />
        )}
        {content}
      </TreeItemContent>
      {rows}
    </AriaTreeItem>
  )
}
