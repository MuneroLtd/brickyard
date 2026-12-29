'use client'
// Focus in a list whose controls and items come and go (WCAG 2.4.3). When what had focus is removed, focus goes to the
// item it was in, then to the next one, then to the one before, then to what stands for the list. It never moves focus
// that is somewhere else.
import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react'

export interface KeptFocus {
  /** What all of it is in. */
  readonly rootRef: RefObject<HTMLElement | null>
  /** The items that are drawn now, in order. */
  readonly ids: readonly string[]
  /** What takes focus for an item, when it is drawn. */
  readonly find: (id: string) => HTMLElement | null | undefined
  /** What takes focus when no item can, or when focus was in something that is no item. */
  readonly rest: () => HTMLElement | null | undefined
}

/** Call what it returns when focus enters an item, with its id, or with null for a place that is no item. */
export function useKeptFocus({ rootRef, ids, find, rest }: KeptFocus): (id: string | null) => void {
  /** What focus is in. What React removes gets no blur, so this still says it after focus has gone. */
  const holds = useRef<{ readonly id: string | null }>(undefined)
  const drawn = useRef<readonly string[]>([])
  useLayoutEffect(() => {
    const before = drawn.current
    drawn.current = ids
    const at = holds.current
    const active = document.activeElement
    if (at === undefined || rootRef.current?.contains(active)) return
    if (active !== null && active !== document.body) {
      holds.current = undefined
      return
    }
    const { id } = at
    const place = id === null ? -1 : before.indexOf(id)
    const near = id === null ? [] : [id, ...before.slice(place + 1), ...before.slice(0, Math.max(place, 0)).reverse()]
    for (const other of near) {
      const target = find(other)
      if (target) {
        target.focus()
        return
      }
    }
    rest()?.focus()
  })
  return useCallback((id: string | null) => {
    holds.current = { id }
  }, [])
}
