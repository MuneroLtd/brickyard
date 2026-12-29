'use client'
// What draws only a part of its content at first says so here, and what holds it can listen: ChangeSet does not count a
// change as opened while a part of it has not been drawn. DiffView draws a Cut for as long as lines or characters wait
// behind a button. Without a listener it does nothing.
import { createContext, useContext, useLayoutEffect } from 'react'

/** Called when a cut appears. What it returns is called when it has gone. */
export type CutListener = () => () => void

export const CutContext = createContext<CutListener | null>(null)

export function Cut(): null {
  const listen = useContext(CutContext)
  useLayoutEffect(() => listen?.(), [listen])
  return null
}
