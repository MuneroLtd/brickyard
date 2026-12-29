'use client'
// Whether the FieldGroup around a field is disabled. React Aria's fields hear it through their own contexts, which
// FieldGroup sets; a component that works out its state from its own prop (Switch, Slider) reads it here.
import { createContext, useContext } from 'react'

export const GroupDisabledContext = createContext(false)

export function useGroupDisabled(): boolean {
  return useContext(GroupDisabledContext)
}
