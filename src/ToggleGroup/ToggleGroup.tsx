'use client'
// ToggleGroup: a named row of toggle buttons where one is pressed (aria-pressed), for a view or mode switch
// or a device or channel picker. Built from React Aria ToggleButton inside a toolbar (APG Toolbar and Button
// patterns), not React Aria's single-select ToggleButtonGroup, which renders a radiogroup: these controls are
// pressed buttons. One tab stop: Tab lands on the pressed item (or the one last focused while
// focus stays inside) and the next Tab leaves; Left/Right (flipped right to left), Home and End move focus without
// pressing, skipping disabled items; Space and Enter press. Pressing the pressed item does nothing, so one item is
// always pressed, and onChange hears only a new id. With allowsNone (a filter that can be off) none need be pressed:
// pressing the pressed item lets it go, and onChange hears null. While the app's change is in flight (isPending) the toolbar is
// aria-busy, its items aria-disabled, and presses are refused, but its buttons stay focusable so focus never drops. The
// items keep their colours, so waiting never looks refused, and a ring turns in the item last pressed (data-pending),
// else in the pressed one.
// An item is named by everything it shows: its label, its status in words and its detail line ("High · busy 48 kHz"),
// label first, so the name holds the visible words (WCAG 2.5.3). While pending every item is aria-disabled as well.
// variant="scroll": the row scrolls sideways instead of wrapping, and when the value changes after mount (the app's
// own keys, another screen) the row alone scrolls the pressed item into view; never on the first render, which would
// move the content unasked, and never the page. An item that takes focus is brought wholly into the row too.
// Each end of that row that hides items fades (data-more-start / data-more-end on the toolbar).
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { ToggleButton, useLocale } from 'react-aria-components'
import { isDevelopment } from '../internal/dev'
import edgeFade from '../internal/edgeFade.module.css'
import { useGroupDisabled } from '../internal/groupDisabled'
import { scrollIntoRow } from '../internal/scrollIntoRow'
import { useHiddenEnds } from '../internal/useHiddenEnds'
import { WaitingRing } from '../internal/WaitingRing'
import { cx, dataStateFrom, itemIds, type TestIdProps, tid } from '../utils'
import styles from './ToggleGroup.module.css'

export type ToggleGroupVariant = 'row' | 'scroll'

export interface ToggleGroupItem<T extends string = string> {
  /** The item's stable id: what value and onChange carry, and its part's `data-key`. */
  readonly id: T
  /** Words on the item. With the status, they name it. */
  readonly label: string
  /** A line under the label ("48 kHz", "433 MHz"). Part of the item's name, after the label and status. */
  readonly detail?: string
  /** A status said in words after the label ("busy", "offline"): part of the name, never colour alone. */
  readonly status?: string
  readonly isDisabled?: boolean
}

/** The pressed item's id; with `allowsNone`, null when none is pressed. */
export type ToggleChoice<T extends string, None extends boolean> = None extends true ? T | null : T

export interface ToggleGroupProps<T extends string = string, None extends boolean = false> extends TestIdProps {
  /** The group's name: "View", "Device". Always given; hide it visually with labelVisibility="hidden". */
  readonly label: string
  /** Whether the label is shown, or only read by assistive technology. @default visible */
  readonly labelVisibility?: 'visible' | 'hidden'
  /** The buttons, in order. */
  readonly items: readonly ToggleGroupItem<T>[]
  /** The pressed item's id (controlled). With `allowsNone`, null for none. */
  readonly value?: ToggleChoice<T, None>
  /** The item pressed first (uncontrolled). Without value or defaultValue, the first item that can be pressed; with `allowsNone`, none. */
  readonly defaultValue?: T
  /** Called with the id of the item pressed, never with the one already pressed, and never while pending. With `allowsNone`, called with null when the pressed item is pressed again. */
  readonly onChange?: (id: ToggleChoice<T, None>) => void
  /** None need be pressed: pressing the pressed item lets it go. For a filter that can be off. @default false */
  readonly allowsNone?: None
  /** row: wraps onto more lines when it does not fit. scroll: one line that scrolls sideways, each end that hides items fading. @default row */
  readonly variant?: ToggleGroupVariant
  /** The app's change is in flight: aria-busy, every item aria-disabled, presses refused, focus kept, and a ring turning in the item that waits (`data-pending`): the one last pressed, else the pressed one. data-state="pending". */
  readonly isPending?: boolean
  /** No item can be pressed. data-state="disabled". */
  readonly isDisabled?: boolean
}

function check<T extends string>(items: readonly ToggleGroupItem<T>[], value: T | undefined): void {
  if (!isDevelopment()) return
  if (items.length === 0) throw new Error('ToggleGroup needs at least one item.')
  const seen = new Set<string>()
  for (const item of items) {
    if (seen.has(item.id)) throw new Error(`ToggleGroup has two items with the id "${item.id}": each id names one item.`)
    seen.add(item.id)
  }
  if (value !== undefined && !seen.has(value)) throw new Error(`"${value}" is not the id of an item in this ToggleGroup: value names the pressed item.`)
}

export function ToggleGroup<T extends string = string, None extends boolean = false>({
  label,
  labelVisibility = 'visible',
  items,
  value,
  defaultValue,
  onChange,
  allowsNone,
  variant = 'row',
  isPending = false,
  isDisabled: isOff = false,
  testId,
}: ToggleGroupProps<T, None>) {
  const isDisabled = useGroupDisabled() || isOff
  check(items, value ?? defaultValue)
  const base = useId()
  const { direction } = useLocale()
  const [own, setOwn] = useState<T | null | undefined>(defaultValue)
  const [focused, setFocused] = useState<T | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const enabled = items.filter((item) => !isDisabled && item.isDisabled !== true)
  const pressed: T | null | undefined = allowsNone ? (value === undefined ? (own ?? null) : value) : (value ?? own ?? enabled[0]?.id ?? items[0]?.id)
  const canFocus = (id: T | null | undefined) => id != null && enabled.some((item) => item.id === id)
  const tabStop = canFocus(focused) ? focused : canFocus(pressed) ? pressed : enabled[0]?.id

  // The item the change was asked of, for the ring while it is in flight: forgotten once the wait ends, or when another
  // item becomes the pressed one without being asked for.
  const [asked, setAsked] = useState<T | null>(null)
  const [was, setWas] = useState({ isPending, pressed })
  if (was.isPending !== isPending || was.pressed !== pressed) {
    setWas({ isPending, pressed })
    if ((was.isPending && !isPending) || (was.pressed !== pressed && pressed !== asked)) setAsked(null)
  }
  const waiting = isPending ? (asked ?? pressed) : undefined

  const ends = useHiddenEnds(row, 'button', variant === 'scroll')

  const shown = useRef(pressed)
  useEffect(() => {
    if (shown.current === pressed) return
    shown.current = pressed
    if (variant !== 'scroll' || pressed == null) return
    const item = buttons.current.get(pressed)
    if (row.current && item) scrollIntoRow(row.current, item, { align: 'nearest', behavior: 'instant' })
  }, [pressed, variant])

  const press = (id: T) => {
    if (isPending || isDisabled || (id === pressed && !allowsNone)) return
    const next = id === pressed ? null : id
    if (value === undefined) setOwn(next)
    setAsked(id)
    // null only with allowsNone, which the types of value and onChange follow.
    onChange?.(next as ToggleChoice<T, None>)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = enabled.map((item) => item.id)
    const at = keys.findIndex((id) => buttons.current.get(id) === document.activeElement)
    if (at === -1 || keys.length === 0) return
    const forward = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const back = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
    let next: number
    if (event.key === forward) next = (at + 1) % keys.length
    else if (event.key === back) next = (at - 1 + keys.length) % keys.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = keys.length - 1
    else return
    event.preventDefault()
    const id = keys[next]
    if (id !== undefined) buttons.current.get(id)?.focus()
  }

  return (
    <div className={cx(styles.group, styles[variant])} data-variant={variant} data-testid={tid(testId)} data-state={dataStateFrom({ isPending, isDisabled })}>
      <span id={`${base}-label`} className={cx(styles.label, labelVisibility === 'hidden' && 'by-visually-hidden')} data-testid={tid(testId, 'label')}>
        {label}
      </span>
      <div
        ref={row}
        role="toolbar"
        // Firefox makes a scrolling box a tab stop of its own, with nothing to say; its items take the focus.
        tabIndex={variant === 'scroll' ? -1 : undefined}
        aria-labelledby={`${base}-label`}
        aria-busy={isPending || undefined}
        className={cx(styles.items, variant === 'scroll' && edgeFade.fade)}
        data-more-start={ends.start || undefined}
        data-more-end={ends.end || undefined}
        data-testid={tid(testId, 'toolbar')}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null)
        }}
      >
        {items.map((item, i) => {
          const nameId = `${base}-${i}-name`
          const detailId = `${base}-${i}-detail`
          return (
            <ToggleButton
              key={item.id}
              ref={(element) => {
                if (element === null) buttons.current.delete(item.id)
                else buttons.current.set(item.id, element)
              }}
              className={styles.item}
              isSelected={item.id === pressed}
              isDisabled={isDisabled || item.isDisabled === true}
              excludeFromTabOrder={item.id !== tabStop}
              // Named by everything it shows, label (and status) first, then the detail: "Low 8 kHz", so a speech
              // user can say what they see (WCAG 2.5.3; as Button's detail, "Harbour, Project").
              aria-labelledby={item.detail ? `${nameId} ${detailId}` : nameId}
              // Pending: inactive but still focusable (as a pending Button), so focus never drops (APG keeps disabled
              // toolbar items focusable).
              aria-disabled={isPending || undefined}
              data-pending={item.id === waiting || undefined}
              onFocus={(event) => {
                setFocused(item.id)
                // Chromium does not scroll a partly visible item on focus; the row shows the whole item and its ring.
                if (variant === 'scroll' && row.current) scrollIntoRow(row.current, event.target as HTMLElement, { align: 'nearest', behavior: 'instant' })
              }}
              onChange={(isSelected) => {
                if (isSelected || allowsNone) press(item.id)
              }}
              {...itemIds(testId, 'item', item.id)}
            >
              {item.id === waiting ? <WaitingRing className={styles.waiting} /> : null}
              <span id={nameId} className={styles.name}>
                {item.label}
                {item.status ? (
                  <>
                    {' '}
                    <span className={styles.status}>· {item.status}</span>
                  </>
                ) : null}
              </span>
              {/* A space between the words, so the text read off the item matches its name ("Low 8 kHz"); in the
                  item's flex column it draws nothing. */}
              {item.detail ? ' ' : null}
              {item.detail ? (
                <span id={detailId} className={styles.detail}>
                  {item.detail}
                </span>
              ) : null}
            </ToggleButton>
          )
        })}
      </div>
    </div>
  )
}
