'use client'
import { useContext } from 'react'
import { OverlayTriggerStateContext } from 'react-aria-components'

/**
 * Whether a modal overlay is closing while it stays mounted to animate out: closed through `isOpen`, or through the
 * DialogTrigger state it was opened from. React Aria keeps a closing overlay in the page until its exit animation ends,
 * and keeps neither its focus nor its presses from reaching it; Dialog and Drawer make it inert and blur its focused
 * control for that time, and close its key layer.
 */
export function useClosing(isOpen: boolean | undefined): boolean {
  const trigger = useContext(OverlayTriggerStateContext)
  if (isOpen !== undefined) return !isOpen
  return trigger !== null && !trigger.isOpen
}

/** Whether the overlay whose content calls this is open: the trigger state React Aria gives an overlay's content. */
export function useOverlayIsOpen(): boolean {
  return useContext(OverlayTriggerStateContext)?.isOpen ?? true
}
