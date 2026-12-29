'use client'
// TagGroup: a group of tags the user can remove, such as the active filters above a list.
// Built on React Aria's TagGroup (a grid: arrow keys move between tags, Delete or
// Backspace removes, and focus moves to the next tag after a removal). Each remove control is a 44 px button named
// "Remove <label>". When the last tag goes, focus moves to the control the app names (`focusWhenEmpty`, its Filter
// button), so a keyboard or screen-reader user is never left on a tag that no longer exists. `emptyText={null}`
// renders nothing at all while the group is empty.
import { type RefObject, useEffect, useRef } from 'react'
import { Button as AriaButton, Label, Tag as AriaTag, TagGroup as AriaTagGroup, TagList, Text } from 'react-aria-components'
import { CloseIcon } from '../internal/icons'
import { wholeWords } from '../internal/wholeWords'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './TagGroup.module.css'

export interface TagGroupItem {
  /** Stable id (data-key): the filter's key, e.g. "status:open". */
  readonly id: string
  /** The filter in words, as in the URL: "Status: open". */
  readonly label: string
}

export interface TagGroupProps extends TestIdProps {
  /** The group's name: "Active filters". */
  readonly label: string
  /** Whether the label is shown, or only read by assistive technology. @default visible */
  readonly labelVisibility?: 'visible' | 'hidden'
  /** The tags, in order. */
  readonly items: readonly TagGroupItem[]
  /** Called with the ids removed (by the remove button, or Delete/Backspace on a focused tag). Omit for a static group. */
  readonly onRemove?: (ids: readonly string[]) => void
  /** The remove button's word; React Aria adds the tag's label, so it reads "Remove Status: open". @default Remove */
  readonly removeLabel?: string
  /** What an empty group says (shown in place of tags); `null` renders nothing at all while the group is empty. @default No filters. */
  readonly emptyText?: string | null
  /** Where focus goes once the user removes the last tag: the app's Filter button. Without it, focus is left to the browser. */
  readonly focusWhenEmpty?: RefObject<HTMLElement | null>
  /** Help under the group. */
  readonly description?: string
}

export function TagGroup({ label, labelVisibility = 'visible', items, onRemove, removeLabel = 'Remove', emptyText = 'No filters.', focusWhenEmpty, description, testId }: TagGroupProps) {
  const removable = onRemove !== undefined
  // A removal this group reported, waiting for the app's next items: once they arrive empty, focus moves to
  // focusWhenEmpty; while tags remain, React Aria has already moved focus to the next one.
  const removing = useRef(false)
  useEffect(() => {
    if (!removing.current) return
    removing.current = false
    if (items.length === 0) focusWhenEmpty?.current?.focus()
  }, [items, focusWhenEmpty])
  if (items.length === 0 && emptyText === null) return null
  return (
    <AriaTagGroup
      className={styles.group}
      {...(removable
        ? {
            onRemove: (keys) => {
              removing.current = true
              onRemove([...keys].map(String))
            },
          }
        : {})}
      data-testid={tid(testId)}
      data-state={dataStateFrom({ isEmpty: items.length === 0 })}
    >
      <Label className={cx(styles.label, labelVisibility === 'hidden' && 'by-visually-hidden')}>{label}</Label>
      <TagList className={styles.list} items={items} renderEmptyState={() => <span className={styles.empty}>{emptyText}</span>}>
        {(item) => (
          <AriaTag id={item.id} textValue={item.label} className={cx(styles.tag, removable && styles.removable)} {...itemIds(testId, 'tag', item.id)}>
            {({ allowsRemoving }) => (
              <>
                <span className={cx(styles.words, wholeWords(item.label))}>{item.label}</span>
                {allowsRemoving ? (
                  <AriaButton slot="remove" className={styles.remove} aria-label={removeLabel} {...itemIds(testId, 'remove', item.id)}>
                    <CloseIcon size={16} />
                  </AriaButton>
                ) : null}
              </>
            )}
          </AriaTag>
        )}
      </TagList>
      {description ? (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      ) : null}
    </AriaTagGroup>
  )
}
