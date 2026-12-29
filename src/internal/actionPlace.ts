'use client'
// The places a page keeps for its action: AppShell's action bar and the top of a pinned Split side. A component drawn in
// one takes its position, edge and padding from the place; outside one it brings its own (SaveBar).
import { createContext, useContext } from 'react'

export const ActionPlaceContext = createContext(false)

export function useInActionPlace(): boolean {
  return useContext(ActionPlaceContext)
}
