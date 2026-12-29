'use client'
// One press is one call. From a press until the app answers, the choice counts as being sent, and the buttons it is given
// to refuse another. ActionReview, ChangeSet, RunView and AccessGrant send their choices through it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** What the app says about a choice. */
export interface Said<C extends string> {
  /** What is being decided. Another subject in the same place is another decision. */
  readonly subject: string
  readonly status: string
  /** Whether there is still something to choose: nothing is pending once there is not. */
  readonly isOpen: boolean
  readonly pendingChoice: C | undefined
  readonly error: string | undefined
}

/** How long a press holds the buttons when the app gives no sign of when it ends. */
const UNSAID_HOLD = 5000

interface Press<C> {
  readonly choice: C
  /** The handler returned a promise: it holds until that ends. */
  readonly hasPromise: boolean
}

/** The choice that is being sent, and how to send one: from a press until the app answers, or a promise ends. */
export function useChoice<C extends string>(said: Said<C>) {
  const { subject, status, isOpen, pendingChoice, error } = said
  const [sent, setSent] = useState<Press<C> | null>(null)
  const [heard, setHeard] = useState(said)
  // The error that was there at the press. Many apps clear it then: its room stays until the answer.
  const [before, setBefore] = useState<string>()
  // Two presses can come before the next render, which is when the buttons stop: the second is refused by this.
  const isHeld = useRef(false)
  // Adjusted while rendering (react.dev, "Adjusting some state when a prop changes"). An error that goes is no answer.
  if (heard.subject !== subject || heard.status !== status || heard.pendingChoice !== pendingChoice || heard.error !== error) {
    setHeard(said)
    if (heard.subject !== subject || heard.status !== status || heard.pendingChoice !== pendingChoice || error) setSent(null)
    if (pendingChoice === undefined && heard.pendingChoice !== undefined) setBefore(undefined)
  }
  const send = (choice: C, handler: () => void | Promise<unknown>) => {
    if (isHeld.current) return
    isHeld.current = true
    const press: Press<C> = { choice, hasPromise: false }
    const release = (held: Press<C>) => setSent((current) => (current === held ? null : current))
    setSent(press)
    setBefore(error)
    let answer: void | Promise<unknown>
    try {
      answer = handler()
    } catch (failure) {
      isHeld.current = false
      release(press)
      throw failure
    }
    if (!(answer instanceof Promise)) return
    const held: Press<C> = { choice, hasPromise: true }
    setSent((current) => (current === press ? held : current))
    // To listen to a promise is to handle its failure, whoever else does. `finally` passes the failure on, so one that the
    // app does not catch is still reported. One that it catches beside the promise it returns is reported too.
    void answer.finally(() => release(held))
  }
  const pending = isOpen ? (pendingChoice ?? sent?.choice) : undefined
  useLayoutEffect(() => {
    isHeld.current = pending !== undefined
  })
  const isUnsaid = sent !== null && !sent.hasPromise && pendingChoice === undefined
  useEffect(() => {
    if (!isUnsaid) return undefined
    const ended = setTimeout(() => setSent(null), UNSAID_HOLD)
    return () => clearTimeout(ended)
  }, [isUnsaid])
  return { pending, room: pending === undefined ? undefined : (error ?? before), send }
}
