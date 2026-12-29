'use client'
// Controls that go away with the thing they answered (a decision made, changes saved). Focus that was on one of them
// would fall to the page, so they say, as they go, whether they had it, and what they stood in can take it (2.4.3).
import { type ReactNode, useLayoutEffect, useRef } from 'react'

export interface LeavingProps {
  /** Called as the controls are removed, with whether focus was in them. Keep it stable. */
  readonly onRemoved: (hadFocus: boolean) => void
  readonly className?: string | undefined
  readonly children: ReactNode
}

/** React runs a layout effect's cleanup before it removes the nodes, so focus is still where it was. */
export function Leaving({ onRemoved, className, children }: LeavingProps) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = ref.current
    return () => onRemoved(node !== null && node.contains(node.ownerDocument.activeElement))
  }, [onRemoved])
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
