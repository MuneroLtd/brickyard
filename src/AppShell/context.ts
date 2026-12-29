'use client'
// What AppShell tells the components placed in it: how its navigation is laid out right now. AppNav with
// layout="auto" follows it, so the shell decides rail vs tab bar from its own width and the theme's breakpoints. It also says
// whether a sticky Split's side is pinned and whether its action bar is shown (a Split shows its sideAction only then).
import { createContext, useContext } from 'react'
import type { Breakpoint } from '../internal/layout'

export interface AppShellState {
  readonly navLayout: 'rail' | 'tabbar'
  readonly breakpoint: Breakpoint
  /** A Split with `sideSticky` in the shell has its side pinned side by side right now. */
  readonly sidePinned: boolean
  /** The shell renders its action bar right now: it has one, and no sticky Split side is pinned. */
  readonly actionBarShown: boolean
}

export const AppShellContext = createContext<AppShellState | null>(null)

/**
 * How a Split with sideSticky tells the enclosing shell whether its side is pinned side by side, under its own key
 * (internal: not exported from the package). The shell's action bar leaves while any side is pinned.
 */
export const AppShellReportContext = createContext<((key: string, pinned: boolean) => void) | null>(null)

/** The enclosing AppShell's state, or null outside one. */
export function useAppShell(): AppShellState | null {
  return useContext(AppShellContext)
}
