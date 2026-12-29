'use client'
// Popover: a small panel anchored to its trigger (RAC DialogTrigger + Popover + Dialog). Holds a
// few controls (an account menu, a theme switch), never a form of its own: a task with fields is a Dialog. Esc closes
// it and focus returns to the trigger; focus moves into it on open. Arrives with motion-enter (opacity and 4 px).
// The Dialog inside is the named part. React Aria's DialogTrigger also hands the trigger's id to the Popover as
// aria-labelledby (for a Popover that is itself the dialog), and the Popover writes it on its panel even when a Dialog
// sits inside. A name on a role-less element is not allowed in ARIA 1.2, and axe then counts the panel as content
// outside every landmark ('region'), so Panel passes the trigger's context on without that name.
// PopoverSection is one group of its content, ruled off from the next.
//
// React Aria's popover is modal (the page behind is hidden from assistive tech until it closes), so inside a
// KeymapProvider it is a modal key layer while open: the page's key bindings wait, and Esc closes the popover, never
// the page. Inside another overlay it is the inner layer, so Esc closes it first.
import type { ReactElement, ReactNode } from 'react'
import {
  Dialog,
  DialogTrigger,
  Heading,
  Popover as AriaPopover,
  PopoverContext,
  type PopoverProps as AriaPopoverProps,
  useSlottedContext,
} from 'react-aria-components'
import { EscapeLayer } from '../Keymap/Keymap'
import { useOverlayIsOpen } from '../internal/overlayState'
import { tid, type TestIdProps } from '../utils'
import { useThemeAttributes } from '../Theme/context'
import styles from './Popover.module.css'

export interface PopoverProps extends TestIdProps {
  /** The trigger: a Button or IconButton. It gets aria-expanded and opens the popover. */
  readonly trigger: ReactElement
  /** A heading inside the popover that names it ("Account"). Give `label` instead if no heading is shown. */
  readonly title?: string
  /** The accessible name when there is no visible title. */
  readonly label?: string
  /** Where it opens relative to the trigger. @default bottom end */
  readonly placement?: AriaPopoverProps['placement']
  /** Whether it is open (controlled). */
  readonly isOpen?: boolean
  /** Whether it starts open, when uncontrolled (a page that opens on a menu, a catalogue showing it open). @default false */
  readonly defaultOpen?: boolean
  /** Called with the new value when it opens or closes. */
  readonly onOpenChange?: (isOpen: boolean) => void
  /** The content, or a function given `close`. Group it with PopoverSection when it has more than one part. */
  readonly children: ReactNode | ((opts: { close: () => void }) => ReactNode)
}

export function Popover({ trigger, title, label, placement = 'bottom end', isOpen, defaultOpen, onOpenChange, testId, children }: PopoverProps) {
  const themeAttrs = useThemeAttributes()
  return (
    <DialogTrigger {...(isOpen !== undefined ? { isOpen } : {})} {...(defaultOpen !== undefined ? { defaultOpen } : {})} {...(onOpenChange ? { onOpenChange } : {})}>
      {trigger}
      <Panel placement={placement} offset={6} className={styles.popover} data-testid={tid(testId)} data-state="idle" {...themeAttrs}>
        <Dialog className={styles.dialog} aria-label={title ? undefined : label} data-testid={tid(testId, 'dialog')} data-state="idle">
          {({ close }) => (
            <PopoverLayer close={close}>
              {title ? (
                <Heading slot="title" className={styles.title}>
                  {title}
                </Heading>
              ) : null}
              {typeof children === 'function' ? children({ close }) : children}
            </PopoverLayer>
          )}
        </Dialog>
      </Panel>
    </DialogTrigger>
  )
}

/** React Aria's Popover, given the DialogTrigger's context less the trigger's aria-labelledby (see the top of the file). */
function Panel(props: AriaPopoverProps & { readonly 'data-testid'?: string }) {
  const fromTrigger = useSlottedContext(PopoverContext)
  const { 'aria-labelledby': _nameForAPopoverThatIsTheDialog, ...context } = fromTrigger ?? {}
  return (
    <PopoverContext.Provider value={context}>
      <AriaPopover {...props} />
    </PopoverContext.Provider>
  )
}

/** The popover's key layer, open while the popover is (not while it animates out). */
function PopoverLayer({ close, children }: { readonly close: () => void; readonly children: ReactNode }) {
  const isOpen = useOverlayIsOpen()
  return (
    <EscapeLayer onEscape={close} active={isOpen}>
      {children}
    </EscapeLayer>
  )
}

export interface PopoverSectionProps extends TestIdProps {
  /** One group of the popover's content: who is signed in, a setting, an action. */
  readonly children: ReactNode
}

/** One group of a popover's content, ruled off from the next by a border (none after the last). */
export function PopoverSection({ testId, children }: PopoverSectionProps) {
  return (
    <div className={styles.section} data-testid={tid(testId)}>
      {children}
    </div>
  )
}
