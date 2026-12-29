// The data-state of the parts a test would read, taken from the page itself (a MutationObserver): what is shown is what
// a test would find, not what this code believes.
import { type RefObject, useEffect, useState } from 'react'

/** `atRest` holds the test IDs to read, each with the state it has before anything is pressed (what the static page says). */
export function useStates<K extends string>(root: RefObject<HTMLElement | null>, atRest: Readonly<Record<K, string>>): Readonly<Record<K, string>> {
  const [states, setStates] = useState<Readonly<Record<K, string>>>(atRest)
  useEffect(() => {
    const el = root.current
    if (!el) return undefined
    const ids = Object.keys(atRest) as K[]
    const read = () => {
      const now: Record<K, string> = { ...atRest }
      for (const id of ids) now[id] = el.querySelector(`[data-testid="${id}"]`)?.getAttribute('data-state') ?? atRest[id]
      setStates((was) => (ids.every((id) => was[id] === now[id]) ? was : now))
    }
    read()
    const seen = new MutationObserver(read)
    seen.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state'] })
    return () => seen.disconnect()
  }, [root, atRest])
  return states
}
