'use client'
// The list of options under a box or a button, shared by every component that opens one, so they look and behave the same:
// 44 px options, the chosen one with a bar, a tint and a check; the focused option kept in sight; and what the list says
// aloud when it has none. The component gives the popover `optionListStyles.popover`, or its own scroller the same class.
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react'
import { ListBox, ListBoxItem, type ListBoxItemProps, Text } from 'react-aria-components'
import type { SelectOption } from '../Select/Select'
import { cx, itemIds, tid } from '../utils'
import { CheckIcon } from './icons'
import loading from './loading.module.css'
import styles from './optionList.module.css'

export const optionListStyles: Readonly<Record<string, string>> = styles

interface OptionListProps<K extends string> {
  readonly options: readonly SelectOption<K>[]
  readonly testId: string | undefined
  /** The list's own data-state, for a component whose list loads or can be empty. */
  readonly state?: string
  /** New options are loading while these stay: a striped bar over the top. */
  readonly isRefreshing?: boolean
  /** An option's description is part of its name, not a description of it: a thing is named by all it shows (WCAG 2.5.3). */
  readonly isNamedByAll?: boolean
  /** The options are actions: called with the id of the one pressed. None is ever chosen. */
  readonly onAction?: (id: K) => void
  /** What stands at the end of an option, and is part of its name. */
  readonly end?: (option: SelectOption<K>) => ReactNode
  /** An option that can be reached and heard, and refuses the press; its description says why. */
  readonly isRefused?: (option: SelectOption<K>) => boolean
  /** What stands in the list when it has no options. */
  readonly empty?: ReactNode
}

/** React Aria skips an option it is told is disabled, so nobody on a keyboard would hear why: this one only says it. */
const REFUSED: Pick<ListBoxItemProps, 'render'> = { render: (props) => <div {...(props as ComponentProps<'div'>)} aria-disabled="true" /> }

/**
 * The open list. React Aria scrolls the chosen option into view before the popover has its final height, and each
 * time it repositions the popover (on opening, and whenever the popover, its trigger or the window changes size) it
 * briefly lifts the popover's max-height, which drops the scroll to the top, then puts back a scroll it measured
 * earlier. So on a short screen (200% zoom, text spacing, a landscape phone) the list could open, or stay, with the
 * focused option out of sight (WCAG 2.4.11 Focus Not Obscured). After every one of those moves the focused option is
 * brought into view, leaving room for its ring (the popover's scroll-padding): a MutationObserver hears React Aria
 * write the popover's style and React set data-focused, and runs in the same task, so no frame is painted, and no
 * script reads the list, with the option cut off. Waiting a frame (requestAnimationFrame) was not enough: WebKit
 * postpones frames while tasks keep arriving, and React Aria's own ResizeObserver can undo a scroll made in that frame.
 */
export function OptionList<K extends string>({ options, testId, state, isRefreshing = false, isNamedByAll = false, onAction, end, isRefused, empty }: OptionListProps<K>) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = ref.current
    const scroller = list?.closest<HTMLElement>(`.${styles.popover}, .${styles.scroller}`)
    if (!list || !scroller || typeof ResizeObserver === 'undefined') return undefined
    // Scrolls only the popover (scrollIntoView would also scroll the page while the popover is still unsized).
    const reveal = () => {
      const option = list.querySelector<HTMLElement>('[data-focused]')
      if (!option) return
      const pad = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0
      const top = scroller.getBoundingClientRect().top + scroller.clientTop + pad
      const bottom = top - 2 * pad + scroller.clientHeight
      const o = option.getBoundingClientRect()
      if (o.top < top) scroller.scrollTop -= top - o.top
      else if (o.bottom > bottom) scroller.scrollTop += Math.min(o.bottom - bottom, o.top - top)
    }
    // The popover's style is where React Aria writes its position and max-height; data-focused is the option that
    // has focus. The ResizeObserver covers a size change with neither (the list's own content reflowing).
    const moved = new MutationObserver(reveal)
    moved.observe(scroller, { subtree: true, attributeFilter: ['style', 'data-focused'] })
    const resize = new ResizeObserver(reveal)
    resize.observe(scroller)
    reveal()
    return () => {
      moved.disconnect()
      resize.disconnect()
    }
  }, [])
  return (
    <ListBox
      ref={ref}
      className={cx(styles.list, loading.refreshable) ?? ''}
      items={options}
      {...(onAction === undefined ? {} : { onAction: (key) => onAction(key as K) })}
      {...(empty === undefined ? {} : { renderEmptyState: () => empty })}
      data-testid={tid(testId, 'list')}
      data-state={state}
      data-refreshing={isRefreshing || undefined}
    >
      {(o) => (
        <ListBoxItem id={o.id} textValue={o.label} isDisabled={o.isDisabled} className={styles.option} {...(isRefused?.(o) ? REFUSED : {})} {...itemIds(testId, 'option', o.id)}>
          {({ isSelected }) => (
            <>
              {onAction ? null : <span className={styles.check}>{isSelected ? <CheckIcon size={16} /> : null}</span>}
              <span className={styles.words}>
                {isNamedByAll ? <span>{o.label}</span> : <Text slot="label">{o.label}</Text>}
                {/* Between two spans a name has no space of its own. */}
                {isNamedByAll ? ' ' : null}
                {o.description && isNamedByAll ? <span className={styles.optionDescription}>{o.description}</span> : null}
                {o.description && !isNamedByAll ? (
                  <Text slot="description" className={styles.optionDescription}>
                    {o.description}
                  </Text>
                ) : null}
              </span>
              {end ? ' ' : null}
              {end ? <span className={styles.end}>{end(o)}</span> : null}
            </>
          )}
        </ListBoxItem>
      )}
    </ListBox>
  )
}

/**
 * What a list says aloud, politely: that it is loading, or has nothing. Inside the popover, because React Aria hides the
 * rest of the page from assistive technology while the list is open. It mounts empty and is filled a frame later, so
 * the words it opens with are announced too.
 */
export function OptionListStatus({ children, testId }: { readonly children: string; readonly testId: string | undefined }) {
  const [said, setSaid] = useState('')
  useEffect(() => {
    const frame = requestAnimationFrame(() => setSaid(children))
    return () => cancelAnimationFrame(frame)
  }, [children])
  return (
    <span role="status" className="by-visually-hidden" data-testid={tid(testId, 'status')}>
      {said}
    </span>
  )
}
