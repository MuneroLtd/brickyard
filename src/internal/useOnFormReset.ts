'use client'
// What a field does when its form is reset, for what React Aria does not put back itself.
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'

/** `control` is in the form; it must be there when the component that calls this mounts. */
export function useOnFormReset(control: RefObject<HTMLInputElement | HTMLFieldSetElement | null>, onReset: () => void) {
  const latest = useRef(onReset)
  useLayoutEffect(() => {
    latest.current = onReset
  })
  useEffect(() => {
    const form = control.current?.form
    if (!form) return undefined
    const reset = () => latest.current()
    form.addEventListener('reset', reset)
    return () => form.removeEventListener('reset', reset)
  }, [control])
}
