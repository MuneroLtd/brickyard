'use client'
// Toast: messages in a corner about work that ended after the person moved on (P17). None leaves by itself (WCAG 2.2.3):
// each stays until it is closed. The result of a press belongs beside the button, in a StatusLine.
//
// Built on native live regions and our own buttons, not on React Aria's toasts. Those are marked UNSTABLE_, announce every
// message as an alert, and make the live region together with its first message; here two regions, one polite and one
// assertive, are in the page before any message, so that one added to them is read.
//
// It floats, so it must cover nothing that has focus (2.4.12): it stands at the bottom, and goes to the top while the
// focused element is under it.
import { type MouseEvent, useCallback, useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { Button } from '../Button/Button'
import { IconButton } from '../IconButton/IconButton'
import { AlertIcon, CloseIcon, InfoIcon, SuccessIcon } from '../internal/icons'
import { revealFocus } from '../internal/revealFocus'
import { useThemeAttributes } from '../Theme/context'
import { cx, itemIds, type TestIdProps, tid } from '../utils'
import styles from './Toast.module.css'
import type { ShownToast, Toasts, ToastTone } from './toasts'

export interface ToastRegionProps extends TestIdProps {
  /** The messages, made once with `createToasts()` in a module of the app. */
  readonly toasts: Toasts
  /** The region's name, which a screen reader lists among the page's parts. @default Messages */
  readonly label?: string
  /** The name of a message's close button, before the message's title. @default Close */
  readonly closeLabel?: string
  /** The words of the button that closes them all, there when there is more than one. @default Close all */
  readonly closeAllLabel?: string
}

const ICON: Record<ToastTone, typeof InfoIcon> = { neutral: InfoIcon, success: SuccessIcon, danger: AlertIcon }
const NONE: readonly ShownToast[] = []
/** Room for the focus ring around the focused element, in pixels. */
const RING = 6

const never = () => () => undefined

/** How much of the focused element, its ring included, lies under the region, in square pixels. */
function covered(region: Element, focused: Element): number {
  const [r, f] = [region.getBoundingClientRect(), focused.getBoundingClientRect()]
  const width = Math.min(r.right, f.right + RING) - Math.max(r.left, f.left - RING)
  const height = Math.min(r.bottom, f.bottom + RING) - Math.max(r.top, f.top - RING)
  return width > 0 && height > 0 ? width * height : 0
}

export function ToastRegion(props: ToastRegionProps) {
  // The page a server sends has no messages, so the region joins it in the browser.
  const inBrowser = useSyncExternalStore(never, () => true, () => false)
  return inBrowser ? createPortal(<Region {...props} />, document.body) : null
}

function Region({ toasts, label = 'Messages', closeLabel = 'Close', closeAllLabel = 'Close all', testId }: ToastRegionProps) {
  const themeAttrs = useThemeAttributes()
  const root = useRef<HTMLDivElement>(null)
  const closeButtons = useRef(new Map<string, HTMLButtonElement>())
  /** The last element outside the region to have focus: where closing the last message, or F6, goes back to. */
  const outside = useRef<Element | null>(null)
  /** What had focus in the region just before the list changed: a message's id, or '' for the region or Close all. */
  const held = useRef<string | null>(null)
  const before = useRef(NONE)

  const subscribe = useCallback(
    (onChange: () => void) =>
      toasts.subscribe(() => {
        const focused = document.activeElement
        held.current = root.current?.contains(focused) ? (focused?.closest<HTMLElement>('[data-key]')?.dataset.key ?? '') : null
        onChange()
      }),
    [toasts],
  )
  const shown = useSyncExternalStore(subscribe, toasts.list, () => NONE)
  const hasToasts = shown.length > 0

  const goBack = () => {
    const to = outside.current
    if (!(to instanceof HTMLElement) || !to.isConnected) return false
    to.focus()
    return true
  }

  // Focus was on a message that went: to the next one, else the one before, else back to the page.
  useLayoutEffect(() => {
    const was = before.current
    before.current = shown
    const id = held.current
    held.current = null
    if (id === null || root.current?.contains(document.activeElement)) return
    const at = was.findIndex((t) => t.id === id)
    const next = [...was.slice(Math.max(at, 0)), ...was.slice(0, Math.max(at, 0)).reverse()].find((t) => shown.some((s) => s.id === t.id))
    if (next) closeButtons.current.get(next.id)?.focus()
    else goBack()
  }, [shown])

  useEffect(() => {
    if (!hasToasts) return undefined
    const region = root.current
    if (!region) return undefined
    const uncover = () => {
      const focused = document.activeElement
      if (!focused || focused === document.body || region.contains(focused)) return
      const here = covered(region, focused)
      if (here === 0) return
      const edge = region.dataset.edge === 'top' ? 'top' : 'bottom'
      region.dataset.edge = edge === 'top' ? 'bottom' : 'top'
      if (covered(region, focused) >= here) region.dataset.edge = edge
    }
    const onFocus = () => {
      const focused = document.activeElement
      if (focused && focused !== document.body && !region.contains(focused)) outside.current = focused
      uncover()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'F6' || e.ctrlKey || e.altKey || e.metaKey) return
      if (region.contains(document.activeElement)) {
        if (!goBack()) return
      } else region.focus()
      e.preventDefault()
      e.stopPropagation()
    }
    onFocus()
    const stopRevealing = revealFocus(region)
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(uncover)
    sizes?.observe(region)
    document.addEventListener('focusin', onFocus)
    window.addEventListener('scroll', uncover, true)
    window.addEventListener('resize', uncover)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      stopRevealing?.()
      sizes?.disconnect()
      document.removeEventListener('focusin', onFocus)
      window.removeEventListener('scroll', uncover, true)
      window.removeEventListener('resize', uncover)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [hasToasts])

  const list = (failures: boolean) =>
    shown
      .filter((t) => (t.tone === 'danger') === failures)
      .map((t) => (
        <Toast
          key={`${t.id} ${t.turn}`}
          toast={t}
          closeName={`${closeLabel}: ${t.title}`}
          onClose={() => toasts.close(t.id)}
          closeRef={(node) => {
            if (!node) return undefined
            closeButtons.current.set(t.id, node)
            return () => {
              if (closeButtons.current.get(t.id) === node) closeButtons.current.delete(t.id)
            }
          }}
          testId={testId}
        />
      ))

  // `data-react-aria-top-layer` keeps it in reach over an open Dialog, which makes the rest of the page inert.
  return (
    <div
      ref={root}
      {...(hasToasts ? { role: 'region', 'aria-label': label } : {})}
      tabIndex={-1}
      className={cx(styles.region, !hasToasts && styles.empty)}
      data-testid={tid(testId)}
      data-state={hasToasts ? 'idle' : 'empty'}
      data-react-aria-top-layer=""
      {...themeAttrs}
    >
      {shown.length > 1 ? (
        <div className={styles.all}>
          <Button size="sm" onPress={toasts.closeAll} testId={tid(testId, 'close-all')}>
            {closeAllLabel}
          </Button>
        </div>
      ) : null}
      <div role="alert" aria-atomic="false">
        {list(true)}
      </div>
      <div role="status" aria-atomic="false">
        {list(false)}
      </div>
    </div>
  )
}

interface ToastProps extends TestIdProps {
  readonly toast: ShownToast
  readonly closeName: string
  readonly onClose: () => void
  readonly closeRef: (node: HTMLButtonElement | null) => (() => void) | undefined
}

function Toast({ toast, closeName, onClose, closeRef, testId }: ToastProps) {
  const titleId = useId()
  const { action, tone } = toast
  const Icon = ICON[tone]
  // The app's router has taken the click when the browser's own answer is prevented: the page stays, and the message has
  // done its job. React Aria stops the click at the link, so this looks once all of its handlers have run.
  const onFollow = ({ nativeEvent }: MouseEvent) => {
    setTimeout(() => {
      if (nativeEvent.defaultPrevented) onClose()
    })
  }
  return (
    <div role="group" aria-labelledby={titleId} className={cx(styles.toast, styles[tone])} data-state={tone === 'danger' ? 'error' : 'idle'} data-tone={tone} {...itemIds(testId, 'toast', toast.id)}>
      <span className={styles.icon}>
        <Icon size={18} />
      </span>
      <div className={styles.words}>
        <b id={titleId} className={styles.title}>
          {toast.title}
        </b>
        {toast.text ? <span>{toast.text}</span> : null}
        {action ? (
          'href' in action ? (
            <span onClickCapture={onFollow}>
              <Button size="sm" href={action.href} testId={tid(testId, 'action')}>
                {action.label}
              </Button>
            </span>
          ) : (
            <Button
              size="sm"
              onPress={() => {
                // Focus is back in the page before the action runs, so a dialog it opens has somewhere to return it to.
                flushSync(onClose)
                action.onPress()
              }}
              testId={tid(testId, 'action')}
            >
              {action.label}
            </Button>
          )
        ) : null}
      </div>
      <IconButton ref={closeRef} label={closeName} icon={<CloseIcon size={18} />} variant="quiet" onPress={onClose} testId={tid(testId, 'close')} />
    </div>
  )
}
