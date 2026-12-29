'use client'
// Theme: applies a theme, a colour scheme and/or a density to a subtree, on top of what is in force above it (P49,
// P50). Every prop defaults to "inherit", so <Theme colorScheme="dark"> darkens a panel in whatever theme the app uses,
// and <Theme theme="harbour"> restyles a section while keeping the page's scheme. Changing a prop restyles at once:
// themes are CSS custom properties scoped by data attributes, so switching needs no reload and no rebuild.
import type { ReactNode } from 'react'
import { useContext, useMemo } from 'react'
import { cx, tid, type TestIdProps } from '../utils'
import { themeAttributes } from './attributes'
import { type ColorScheme, type Density, ThemeContext, ThemeListContext, type ThemeState, useKnownTheme } from './context'
import type { ThemeId } from './themes.gen'
import styles from './Theme.module.css'

export interface ThemeProps extends TestIdProps {
  /** The theme for this subtree: a shipped theme, or one of the provider's `themes`. @default 'inherit' */
  readonly theme?: ThemeId | 'inherit'
  /** Light, dark, follow the system, or keep the parent's. @default 'inherit' */
  readonly colorScheme?: ColorScheme | 'inherit'
  /** Comfortable or compact spacing (targets stay at least 44 px), or keep the parent's. @default 'inherit' */
  readonly density?: Density | 'inherit'
  /** Paint the theme's ground (bg) behind the subtree, so a nested theme reads as its own area. @default true */
  readonly surface?: boolean
  /** The element. @default div */
  readonly as?: 'div' | 'section'
  /** The part of the page the theme covers. */
  readonly children?: ReactNode
}

export function Theme({ theme = 'inherit', colorScheme = 'inherit', density = 'inherit', surface = true, as: Tag = 'div', testId, children }: ThemeProps) {
  const parent = useContext(ThemeContext)
  useKnownTheme(theme === 'inherit' ? null : theme, useContext(ThemeListContext))
  const state = useMemo<ThemeState>(
    () => ({
      theme: theme === 'inherit' ? parent.theme : theme,
      colorScheme: colorScheme === 'inherit' ? parent.colorScheme : colorScheme,
      density: density === 'inherit' ? parent.density : density,
    }),
    [theme, colorScheme, density, parent],
  )
  return (
    <ThemeContext.Provider value={state}>
      <Tag className={cx(styles.theme, surface && styles.surface)} {...themeAttributes(state)} data-testid={tid(testId)} data-state="idle">
        {children}
      </Tag>
    </ThemeContext.Provider>
  )
}
