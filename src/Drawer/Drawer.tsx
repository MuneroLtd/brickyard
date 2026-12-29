'use client'
// Drawer: detail beside a list (P18). From 1000 px it slides from
// the end edge, 560 px wide and the window's full height; below that, or with placement="bottom", it rises as a sheet.
// Header: its title (a heading that names it), an "Esc" hint and Close. Optional footer of actions. React Aria
// contains focus, makes the page behind inert, closes on Esc or a press on the scrim, and returns focus to the opener.
// The detail it shows should also be a page at its own route, so a link to it works (list + detail pattern).
//
// A leaving drawer takes nothing, as a leaving Dialog: closed through `isOpen` or through its DrawerTrigger, it stays
// mounted while it animates out, inert, and the control in it that had focus loses it in the same commit, so Enter just
// after Esc cannot press its action. Inside a KeymapProvider it is a modal key layer while open: the page's key
// bindings wait, and Esc closes the drawer, never the page.
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { Button } from '../Button/Button'
import { EscapeLayer } from '../Keymap/Keymap'
import { cx, dataStateFrom, type TestIdProps, tid } from '../utils'
import { useClosing } from '../internal/overlayState'
import { revealFocus } from '../internal/revealFocus'
import { useOverflows } from '../internal/useOverflows'
import { useThemeAttributes } from '../Theme/context'
import styles from './Drawer.module.css'

export type DrawerPlacement = 'end' | 'bottom'

export interface DrawerProps extends TestIdProps {
  /** The heading that names it. Required: it is the drawer's accessible name. */
  readonly title: string
  /** Whether it is open (controlled). Leave it out inside a DrawerTrigger. */
  readonly isOpen?: boolean
  /** Called with the new value when it opens or closes. */
  readonly onOpenChange?: (isOpen: boolean) => void
  /** end: beside the list from 1000 px, a sheet below. bottom: always a sheet. @default end */
  readonly placement?: DrawerPlacement
  /** The content is loading: the body is aria-busy and data-state="loading". Show Skeletons inside. */
  readonly isBusy?: boolean
  /** A footer of actions (the main one last). */
  readonly actions?: ReactNode
  /** The words on the close button. @default Close */
  readonly closeLabel?: string
  /** The detail it shows. */
  readonly children: ReactNode
}

export function Drawer({ title, isOpen, onOpenChange, placement = 'end', isBusy = false, actions, closeLabel = 'Close', testId, children }: DrawerProps) {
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
      isDismissable
      data-testid={tid(testId, 'scrim')}
      {...themeAttrs}
    >
      <Modal className={cx(styles.modal, styles[placement])}>
        <Dialog ref={revealFocus} className={styles.drawer} data-testid={tid(testId)} data-state={dataStateFrom({ isLoading: isBusy })}>
          {({ close }) => (
            <EscapeLayer onEscape={close} active={!closing}>
              <div className={styles.head}>
                <Heading slot="title" className={styles.title} data-testid={tid(testId, 'title')}>
                  {title}
                </Heading>
                <span className={styles.hint} aria-hidden="true">
                  Esc
                </span>
                <Button onPress={close} testId={tid(testId, 'close')}>
                  {closeLabel}
                </Button>
              </div>
              <DrawerBody isBusy={isBusy} testId={testId}>
                {children}
              </DrawerBody>
              {actions ? (
                <div className={styles.foot} data-testid={tid(testId, 'actions')}>
                  {actions}
                </div>
              ) : null}
            </EscapeLayer>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}

/** The body scrolls when long, and then takes focus so the keyboard can scroll it. */
function DrawerBody({ isBusy, testId, children }: { readonly isBusy: boolean; readonly testId: string | undefined; readonly children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const scrolls = useOverflows(ref)
  return (
    <div ref={ref} className={styles.body} tabIndex={scrolls ? 0 : undefined} aria-busy={isBusy || undefined} data-testid={tid(testId, 'body')}>
      {children}
    </div>
  )
}

export { DialogTrigger as DrawerTrigger }
