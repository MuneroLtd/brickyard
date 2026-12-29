'use client'
// Tooltip: a short extra note on a button or link (RAC TooltipTrigger + Tooltip, the tooltip pattern). It opens on keyboard
// focus and when a mouse rests on the trigger, stays while either is there or the pointer is on the note itself, and
// closes on Escape (WCAG 1.4.13). A press does not close it: the note is as true after the press as before.
//
// A finger never opens it, so it is never the only place for anything a person needs. React Aria describes the trigger
// by the tooltip only while that is open; here the text is the trigger's description at all times, so assistive
// technology has it on a touch screen too.
//
// React Aria closes a tooltip on any scroll. Tab to a trigger out of view scrolls the page to it, so that note would never
// be seen; and at high zoom a person scrolls to read a note. Here it stays, and follows its trigger.
//
// An open Dialog makes the rest of the page inert, and the note is drawn outside the dialog: the pointer could not reach
// it. `data-react-aria-top-layer` is how React Aria leaves an element out of that (its toasts carry it too).
import { cloneElement, type ReactElement, useContext, useEffect, useId, useRef } from 'react'
import { Tooltip as AriaTooltip, TooltipContext, type TooltipProps as AriaTooltipProps, TooltipTrigger, TooltipTriggerStateContext, useSlottedContext } from 'react-aria-components'
import { useThemeAttributes } from '../Theme/context'
import { type TestIdProps, tid } from '../utils'
import styles from './Tooltip.module.css'

/** How long a mouse rests on the trigger before the note opens, in milliseconds: it is not on its way elsewhere. */
const REST = 500

export interface TooltipProps extends TestIdProps {
  /** What the note is about: a Button, an IconButton or a Link. It keeps its own name; the note is its description. */
  readonly trigger: ReactElement<{ 'aria-describedby'?: string }>
  /** The note, one short sentence. Words only, and never the only place for something people need. */
  readonly text: string
  /** Where it opens relative to the trigger. @default top */
  readonly placement?: AriaTooltipProps['placement']
  /** Whether it is open (controlled). */
  readonly isOpen?: boolean
  /** Whether it starts open, when uncontrolled. @default false */
  readonly defaultOpen?: boolean
  /** Called with the new value when it opens or closes. */
  readonly onOpenChange?: (isOpen: boolean) => void
}

export function Tooltip({ trigger, text, placement = 'top', isOpen, defaultOpen, onOpenChange, testId }: TooltipProps) {
  return (
    <TooltipTrigger
      delay={REST}
      shouldCloseOnPress={false}
      {...(isOpen !== undefined ? { isOpen } : {})}
      {...(defaultOpen !== undefined ? { defaultOpen } : {})}
      {...(onOpenChange ? { onOpenChange } : {})}
    >
      <Described trigger={trigger} text={text} />
      <Note text={text} placement={placement} testId={testId} />
    </TooltipTrigger>
  )
}

/** The trigger, described by the open tooltip, or by a hidden copy of its text while there is none. */
function Described({ trigger, text }: { readonly trigger: TooltipProps['trigger']; readonly text: string }) {
  const hiddenId = useId()
  // React Aria hands the tooltip its id here; the context's type leaves it out.
  const tooltipId = (useSlottedContext(TooltipContext) as { readonly id?: string } | null | undefined)?.id
  const isOpen = useContext(TooltipTriggerStateContext)?.isOpen === true
  const describedBy = [isOpen ? tooltipId : hiddenId, trigger.props['aria-describedby']].filter(Boolean).join(' ')
  return (
    <>
      {cloneElement(trigger, { 'aria-describedby': describedBy })}
      <span id={hiddenId} hidden>
        {text}
      </span>
    </>
  )
}

/** The note itself. It stays open while the page or a box around its trigger scrolls, and moves with the trigger. */
function Note({ text, placement, testId }: Pick<TooltipProps, 'text' | 'placement' | 'testId'>) {
  const themeAttrs = useThemeAttributes()
  const state = useContext(TooltipTriggerStateContext)
  const triggerRef = useSlottedContext(TooltipContext)?.triggerRef
  const note = useRef<HTMLDivElement>(null)
  const isOpen = state?.isOpen === true
  useEffect(() => {
    if (!isOpen) return undefined
    const onPage = () => {
      const box = triggerRef?.current?.getBoundingClientRect()
      return { x: (box?.x ?? 0) + window.scrollX, y: (box?.y ?? 0) + window.scrollY }
    }
    // React Aria places the note on the page once: a scroll of the page moves both, one of a box moves the trigger alone.
    let placed = onPage()
    const follow = () => {
      const now = onPage()
      if (note.current) note.current.style.translate = `${now.x - placed.x}px ${now.y - placed.y}px`
    }
    const placedAnew = () => {
      placed = onPage()
      if (note.current) note.current.style.translate = ''
    }
    window.addEventListener('scroll', follow, true)
    window.addEventListener('resize', placedAnew)
    return () => {
      window.removeEventListener('scroll', follow, true)
      window.removeEventListener('resize', placedAnew)
    }
  }, [isOpen, triggerRef])
  const tooltip = (
    <AriaTooltip ref={note} placement={placement} offset={6} className={styles.tooltip} data-testid={tid(testId)} data-state="idle" data-react-aria-top-layer="" {...themeAttrs}>
      {text}
    </AriaTooltip>
  )
  if (!state) return tooltip
  // The tooltip asks to close at once only on a scroll, and in its own time when the pointer leaves it. Escape, and focus
  // or the pointer leaving the trigger, close it from the trigger, which has the state as it is.
  const staysOnScroll = {
    ...state,
    close: (atOnce?: boolean) => {
      if (!atOnce) state.close()
    },
  }
  return <TooltipTriggerStateContext value={staysOnScroll}>{tooltip}</TooltipTriggerStateContext>
}
