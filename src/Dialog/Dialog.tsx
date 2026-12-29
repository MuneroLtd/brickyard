'use client'
// Dialog: a modal task or confirmation (APG Dialog (Modal) and Alert Dialog; P18).
// A sheet from the bottom on a phone, a centred panel from 1000 px. React Aria contains focus, makes
// the page behind inert, closes on Esc and returns focus to the opener. `alertdialog` is for a confirmation that
// interrupts: its description is the consequence. Arrives with motion-overlay (opacity and a short rise); a dialog
// closed through `isOpen` leaves with motion-overlay-exit. Reduced motion and test mode: 1 ms, no travel.
//
// Controlled (`isOpen` + `onOpenChange`) or inside a `DialogTrigger` (uncontrolled; the first child is the trigger).
// A leaving dialog takes nothing: closed through `isOpen` or through its DialogTrigger, it is inert and the control in it
// that had focus loses it in the same commit, so an Enter pressed just after Esc cannot confirm from the leaving dialog
// (regression tests cover both). Inside a KeymapProvider it is a modal key layer while open: the page's key bindings
// wait, and Esc closes the dialog, never the page.
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { Dialog as AriaDialog, DialogTrigger, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { EscapeLayer } from '../Keymap/Keymap'
import { cx, tid, type TestIdProps } from '../utils'
import { useClosing } from '../internal/overlayState'
import { revealFocus } from '../internal/revealFocus'
import { useOverflows } from '../internal/useOverflows'
import { useThemeAttributes } from '../Theme/context'
import styles from './Dialog.module.css'

export type DialogSize = 'md' | 'lg'

export interface DialogProps extends TestIdProps {
  /** The heading that names it ("Delete this note?"). Required: it is the dialog's accessible name. */
  readonly title: string
  /** dialog: a task. alertdialog: a confirmation that interrupts; pass `describedBy` with the consequence. @default dialog */
  readonly role?: 'dialog' | 'alertdialog'
  /** The id of the element saying what it is about (an alertdialog's consequence). */
  readonly describedBy?: string
  /** Open state when controlled. Leave undefined inside a DialogTrigger. */
  readonly isOpen?: boolean
  /** Called with false when Esc, Cancel or the scrim (if allowed) closes it. */
  readonly onOpenChange?: (isOpen: boolean) => void
  /** Whether a press on the scrim closes it. Off by default, so typed entries are not lost to a stray tap. @default false */
  readonly closesOnScrim?: boolean
  /** md: 560 px. lg: 760 px, for a task with a table or two columns. @default md */
  readonly size?: DialogSize
  /** The body and actions (DialogBody, DialogActions), or a function given `close`. */
  readonly children: ReactNode | ((opts: { close: () => void }) => ReactNode)
}

export function Dialog({ title, role = 'dialog', describedBy, isOpen, onOpenChange, closesOnScrim = false, size = 'md', testId, children }: DialogProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const themeAttrs = useThemeAttributes()
  const closing = useClosing(isOpen)
  useLayoutEffect(() => {
    if (!closing) return
    const focused = document.activeElement
    if (focused instanceof HTMLElement && overlayRef.current?.contains(focused) === true) focused.blur()
  }, [closing])
  return (
    <ModalOverlay
      ref={overlayRef}
      className={styles.scrim}
      {...(isOpen !== undefined ? { isOpen } : {})}
      {...(onOpenChange ? { onOpenChange } : {})}
      inert={closing}
      isDismissable={closesOnScrim}
      isKeyboardDismissDisabled={false}
      data-testid={tid(testId, 'scrim')}
      {...themeAttrs}
    >
      <Modal className={cx(styles.modal, styles[size])}>
        <AriaDialog ref={revealFocus} className={styles.dialog} role={role} aria-describedby={describedBy} data-testid={tid(testId)} data-state="idle">
          {({ close }) => (
            <EscapeLayer onEscape={close} active={!closing}>
              <Heading slot="title" className={styles.title} data-testid={tid(testId, 'title')}>
                {title}
              </Heading>
              {typeof children === 'function' ? children({ close }) : children}
            </EscapeLayer>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  )
}

export interface DialogBodyProps extends TestIdProps {
  /** What the dialog says or asks, between its title and its actions. */
  readonly children: ReactNode
}

/** The dialog's content between its title and its actions. Scrolls when long, and then takes focus so the keyboard can scroll it. */
export function DialogBody({ children, testId }: DialogBodyProps) {
  const ref = useRef<HTMLDivElement>(null)
  const scrolls = useOverflows(ref)
  return (
    <div ref={ref} className={styles.body} tabIndex={scrolls ? 0 : undefined} data-testid={tid(testId)}>
      {children}
    </div>
  )
}

export interface DialogActionsProps extends TestIdProps {
  /** The actions: the safe choice first, at most one primary, the main one last. */
  readonly children: ReactNode
}

/** The dialog's footer of actions, the main one last. */
export function DialogActions({ children, testId }: DialogActionsProps) {
  return (
    <div className={styles.actions} data-testid={tid(testId)}>
      {children}
    </div>
  )
}

export { DialogTrigger }
