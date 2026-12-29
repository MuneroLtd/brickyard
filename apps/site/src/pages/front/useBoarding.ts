// The first view's example, without its looks: closing the boarding of a ferry takes a short wait, as a server would. The
// ramp is the step that is left, so its state goes from idle through pending to success, and back when it opens.
import { useEffect, useRef, useState } from 'react'

/** Long enough to read "pending" on the page. */
const CLOSE_MS = 1200

export function useBoarding() {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [ramp, setRamp] = useState<'down' | 'raising' | 'up'>('down')
  useEffect(() => () => clearTimeout(timer.current), [])

  const press = () => {
    if (ramp === 'raising') return
    if (ramp === 'up') {
      setRamp('down')
      return
    }
    setRamp('raising')
    timer.current = setTimeout(() => setRamp('up'), CLOSE_MS)
  }

  return { isClosing: ramp === 'raising', isClosed: ramp === 'up', press }
}

export type Boarding = ReturnType<typeof useBoarding>
