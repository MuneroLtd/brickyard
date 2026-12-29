'use client'
// Menu: a button that opens a list of actions or links (RAC MenuTrigger + Popover + Menu, the menu button pattern).
// Actions and links only: a choice that is kept is a Select, and controls or text are a Popover. React Aria moves focus
// by arrows, Home, End and typed letters, and gives it back to the button when the menu closes.
//
// An item that cannot act yet has a reason, and only that: React Aria skips an item it is told is disabled, and a person
// on a keyboard would never hear why. So Menu keeps the item in the arrow order, marks it aria-disabled, reads the
// reason as its description and refuses the press itself, as Button does with `disabledReason`.
//
// The menu is closed and focus is back on its button before `onAction` runs. React Aria runs an action first, so a dialog
// the action opens would remember the menu item as the place to give focus back to, and that item is gone by then.
//
// The menu is the part that scrolls, not the panel around it: React Aria holds the scroll of the menu while it places
// the panel. Inside a KeymapProvider the open menu is a modal key layer: the page's bindings wait, so a typed letter
// moves in the menu, and Escape closes the menu, never the page.
import { type ComponentProps, type ReactElement, type ReactNode, useContext } from 'react'
import { flushSync } from 'react-dom'
import {
  Header,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  MenuSection as AriaMenuSection,
  MenuTrigger,
  OverlayTriggerStateContext,
  Popover,
  PopoverContext,
  type PopoverProps as AriaPopoverProps,
  Text,
  useSlottedContext,
} from 'react-aria-components'
import { revealFocus } from '../internal/revealFocus'
import { useOverlayIsOpen } from '../internal/overlayState'
import { EscapeLayer } from '../Keymap/Keymap'
import { useThemeAttributes } from '../Theme/context'
import { itemIds, type TestIdProps, tid } from '../utils'
import styles from './Menu.module.css'

export interface MenuItem<K extends string = string> {
  /** Its stable id, given to `onAction` and shown as `data-key`. */
  readonly id: K
  /** What it does, or where it goes: a verb and its object ("Delete note"). */
  readonly label: string
  /** A second line under the label. */
  readonly description?: string
  /** An icon before the label (decorative). */
  readonly icon?: ReactNode
  /** Makes it a link: it goes somewhere, and `onAction` is not called. */
  readonly href?: string
  /** danger: it destroys something. The label must say so in words; the colour only repeats it. */
  readonly tone?: 'danger'
  /** Why it cannot act yet, in one sentence. Given, the item shows the reason, can still be reached, and refuses the press. */
  readonly disabledReason?: string
}

export interface MenuSection<K extends string = string> {
  /** Its stable id, shown as `data-key`. */
  readonly id: string
  /** The heading over the group, which names it. */
  readonly title: string
  /** Its actions and links. */
  readonly items: readonly MenuItem<K>[]
}

export interface MenuProps<K extends string = string> extends TestIdProps {
  /** The button that opens it: a Button, or an IconButton. The menu takes its name from it. */
  readonly trigger: ReactElement
  /** Names the menu, when the button's own name does not say what the actions are for. */
  readonly label?: string
  /** The actions and links, in order. */
  readonly items?: readonly MenuItem<K>[]
  /** Groups of actions, each under its title, after `items`. */
  readonly sections?: readonly MenuSection<K>[]
  /** Called with the id of the action pressed. Not called for a link or for an item with a `disabledReason`. */
  readonly onAction?: (id: K) => void
  /** Where it opens relative to the button. @default bottom end */
  readonly placement?: AriaPopoverProps['placement']
  /** Whether it is open (controlled). */
  readonly isOpen?: boolean
  /** Whether it starts open, when uncontrolled. @default false */
  readonly defaultOpen?: boolean
  /** Called with the new value when it opens or closes. */
  readonly onOpenChange?: (isOpen: boolean) => void
}

export function Menu<K extends string = string>({ trigger, isOpen, defaultOpen, onOpenChange, ...list }: MenuProps<K>) {
  return (
    <MenuTrigger {...(isOpen !== undefined ? { isOpen } : {})} {...(defaultOpen !== undefined ? { defaultOpen } : {})} {...(onOpenChange ? { onOpenChange } : {})}>
      {trigger}
      <MenuPanel {...list} />
    </MenuTrigger>
  )
}

/** The panel and its menu, inside the MenuTrigger whose state and button they use. */
function MenuPanel<K extends string>({ label, items = [], sections = [], onAction, placement = 'bottom end', testId }: Omit<MenuProps<K>, 'trigger' | 'isOpen' | 'defaultOpen' | 'onOpenChange'>) {
  const themeAttrs = useThemeAttributes()
  const state = useContext(OverlayTriggerStateContext)
  const button = useSlottedContext(PopoverContext)?.triggerRef
  const act = (key: unknown) => {
    const pressed = [...items, ...sections.flatMap((s) => s.items)].find((i) => i.id === key)
    if (!pressed || pressed.href !== undefined || pressed.disabledReason) return
    // Closed in the page, not only asked to close: an open menu holds focus inside itself.
    flushSync(() => state?.close())
    if (button?.current instanceof HTMLElement) button.current.focus()
    onAction?.(pressed.id)
  }
  return (
    <Popover placement={placement} offset={6} className={styles.popover} data-testid={tid(testId)} data-state="idle" {...themeAttrs}>
      <MenuLayer>
        <AriaMenu
          ref={revealFocus}
          className={styles.menu}
          onAction={act}
          data-testid={tid(testId, 'menu')}
          data-state="idle"
          {...(label === undefined ? {} : { render: (props) => <div {...props} aria-label={label} aria-labelledby={undefined} /> })}
        >
          {items.map((i) => entry(i, testId))}
          {sections.map((s) => (
            <AriaMenuSection key={s.id} id={s.id} className={styles.section} {...itemIds(testId, 'section', s.id)}>
              <Header className={styles.title}>{s.title}</Header>
              {s.items.map((i) => entry(i, testId))}
            </AriaMenuSection>
          ))}
        </AriaMenu>
      </MenuLayer>
    </Popover>
  )
}

/** One action or link. A function, not a component: React Aria reads the items from the menu's own children. */
function entry(item: MenuItem, testId: string | undefined) {
  const refused = Boolean(item.disabledReason)
  const refusal: AriaMenuItemProps = { render: (props) => <div {...(props as ComponentProps<'div'>)} aria-disabled="true" /> }
  const isLink = item.href !== undefined && !refused
  return (
    <AriaMenuItem
      key={item.id}
      id={item.id}
      textValue={item.label}
      className={styles.item}
      {...(isLink ? { href: item.href } : {})}
      // An action closes the menu itself, before it runs.
      shouldCloseOnSelect={isLink}
      {...(refused ? refusal : {})}
      {...itemIds(testId, 'item', item.id)}
      data-state={refused ? 'disabled' : 'idle'}
      data-tone={item.tone}
    >
      {item.icon ? (
        <span className={styles.icon} aria-hidden="true">
          {item.icon}
        </span>
      ) : null}
      <span className={styles.words}>
        <Text slot="label" className={styles.label}>
          {item.label}
        </Text>
        {item.description || refused ? (
          <Text slot="description" className={styles.description} data-testid={tid(testId, 'item-description')}>
            {[item.description, item.disabledReason].filter(Boolean).join(' ')}
          </Text>
        ) : null}
      </span>
    </AriaMenuItem>
  )
}

/** The menu's key layer, open while the menu is (not while it animates out). */
function MenuLayer({ children }: { readonly children: ReactNode }) {
  const trigger = useContext(OverlayTriggerStateContext)
  return (
    <EscapeLayer onEscape={() => trigger?.close()} active={useOverlayIsOpen()}>
      {children}
    </EscapeLayer>
  )
}
