'use client'
// The theme in force at a point in the tree: which theme, which colour scheme, which density. BrickyardProvider sets
// the root; <Theme> nests one on a subtree. Overlays read it so a dialog opened inside a themed subtree (portalled to
// <body>) wears the same theme (docs/THEMING.md → Using themes). An app's own themes are the provider's `themes` list:
// every theme prop below the provider is looked up there first, then among the shipped themes.
import { createContext, useContext, useEffect } from 'react'
import { isDevelopment } from '../internal/dev'
import { themeAttributes } from './attributes'
import { DEFAULT_THEME, THEMES, type ThemeEntry, type ThemeId, type ThemeInfo } from './themes.gen'

export type ColorScheme = 'light' | 'dark' | 'system'
export type Density = 'comfortable' | 'compact'

export interface ThemeState {
  readonly theme: ThemeId
  readonly colorScheme: ColorScheme
  readonly density: Density
}

export const ThemeContext = createContext<ThemeState>({ theme: DEFAULT_THEME, colorScheme: 'system', density: 'comfortable' })

/** The app's own themes (BrickyardProvider's `themes`). Its own context, so a nested <Theme> cannot lose the list. */
export const ThemeListContext = createContext<readonly ThemeEntry[]>([])

export interface UseThemeResult extends ThemeState {
  /**
   * The theme's id, label, description and breakpoints. Undefined when the id is neither a shipped theme nor in the
   * provider's `themes`: nothing is known of such a theme, so nothing stands in for it. The same object on every call
   * while the entry in `themes` is the same.
   */
  readonly info: ThemeInfo | undefined
}

/** Each own entry's info, made once: an app may put `info` in a dependency list or a memo. */
const infos = new WeakMap<ThemeEntry, ThemeInfo>()

function ownInfo(entry: ThemeEntry): ThemeInfo {
  const info = infos.get(entry) ?? { description: '', ...entry }
  infos.set(entry, info)
  return info
}

function findTheme(id: ThemeId, own: readonly ThemeEntry[]): ThemeInfo | undefined {
  const entry = own.find((t) => t.id === id)
  return entry ? ownInfo(entry) : THEMES.find((t) => t.id === id)
}

/** The theme in force here (nearest <Theme>, else the provider's). */
export function useTheme(): UseThemeResult {
  const state = useContext(ThemeContext)
  const own = useContext(ThemeListContext)
  return { ...state, info: findTheme(state.theme, own) }
}

/** In development, warns when a theme prop names a theme nobody listed. Null: the prop is not set. */
export function useKnownTheme(id: ThemeId | null, own: readonly ThemeEntry[]): void {
  const unknown = id !== null && findTheme(id, own) === undefined
  const listed = [...own, ...THEMES].map((t) => t.id).join(', ')
  useEffect(() => {
    if (!unknown || !isDevelopment()) return
    console.warn(`Theme "${id}" is not listed, so its breakpoints are unknown and layout stays compact. Add { id: '${id}', label, breakpoints } to BrickyardProvider's themes, or correct the id. Listed: ${listed}.`)
  }, [unknown, id, listed])
}

/** For overlay roots portalled out of the tree: the attributes of the theme in force where they were opened. */
export function useThemeAttributes(): Record<string, string | undefined> {
  return themeAttributes(useContext(ThemeContext))
}
