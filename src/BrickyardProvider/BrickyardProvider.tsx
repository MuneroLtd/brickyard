'use client'
// The root every app wraps itself in: the theme, light/dark, density, the router bridge for every Brickyard link,
// reduced motion, and test mode (P22, P42, P49, P50). Attributes go on <html>, not on a wrapper, so portalled overlays
// (dialogs, popovers, select lists) get the same theme and the same test mode as the page. Every setting can change
// at runtime; a subtree takes another theme, scheme or density with <Theme>.
import { type ComponentProps, createContext, type ReactNode, useContext, useLayoutEffect, useMemo, useState } from 'react'
import { I18nProvider, RouterProvider, useLocale } from 'react-aria-components'
import { type ColorScheme, type Density, ThemeContext, ThemeListContext, type ThemeState, useKnownTheme } from '../Theme/context'
import { DEFAULT_THEME, type ThemeEntry, type ThemeId } from '../Theme/themes.gen'
import { pageHasTestMode, TEST_MODE_ATTRIBUTE } from './testMode'

export type { ColorScheme, Density } from '../Theme/context'

/** The router's navigate as React Aria calls it: an in-app path, and the link's router options (if the app declares any). */
type Navigate = ComponentProps<typeof RouterProvider>['navigate']

export interface TestMode {
  /** The time components treat as now (ISO 8601). Default 2026-01-01T12:00:00Z. */
  readonly now?: string
  /** The seed for anything random. Default 1. */
  readonly seed?: number
}

export interface BrickyardProviderProps {
  /** The theme: a shipped theme, or one of `themes`. @default 'munero' */
  readonly theme?: ThemeId
  /**
   * The app's own themes: each one's id, label and breakpoints, as `npx @munero/brickyard theme` prints them (docs/THEMING.md →
   * Making a theme). `theme` here, on `<Theme>` and AppShell's `mainTheme` are looked up in it.
   */
  readonly themes?: readonly ThemeEntry[]
  /** Light, dark, or follow the user's system setting (the default). */
  readonly colorScheme?: ColorScheme
  /** Comfortable (the default) or compact spacing; pointer targets stay at least 44 px either way. */
  readonly density?: Density
  /**
   * Test mode (an app sets it in test runs): no animation, transition or smooth scrolling, a fixed clock and seed, so
   * screenshots and Playwright steps are deterministic. `true` uses the defaults. A `data-test-mode` the page put on
   * <html> before the app loaded (a Playwright init script) also turns it on, and the provider keeps it.
   */
  readonly testMode?: boolean | TestMode
  /** An app-level "reduce motion" setting, on top of the system's prefers-reduced-motion (WCAG 2.3.3). */
  readonly reduceMotion?: boolean
  /**
   * The app router's navigate, so every Brickyard Link and Button with `href` routes client-side. It gets an in-app
   * path with its search and hash: a relative href (`?tab=history`, `../1042`) is first resolved against
   * `currentHref`, as the browser would resolve it against the page.
   */
  readonly navigate?: Navigate
  /**
   * Where the router is now (`/orders/1041?tab=items`), read when a relative href is followed. Defaults to the page
   * address (path, search and hash); a router with a base path or its own location (a memory router) passes its own.
   */
  readonly currentHref?: () => string
  /** Turns a route into an href (for routers with a base path). */
  readonly useHref?: (href: string) => string
  /**
   * The page's language as a BCP 47 tag ("en-GB", "de", "ar"). Sets `lang` and `dir` on `<html>` and tells every
   * component the reading direction, so arrow keys, sheets and chevrons follow it in right-to-left languages. Unset,
   * the browser's language is used and `<html>` is left as the app wrote it.
   */
  readonly locale?: string
  /** The app. */
  readonly children: ReactNode
}

/**
 * Puts the locale's language and direction on <html>, so CSS logical properties, the browser's hyphenation and
 * screen readers follow it (WCAG 3.1.1). When the locale goes away, <html> gets back what the app wrote.
 */
function DocumentLocale() {
  const { locale, direction } = useLocale()
  useLayoutEffect(() => {
    const root = document.documentElement
    const before = { lang: root.getAttribute('lang'), dir: root.getAttribute('dir') }
    root.setAttribute('lang', locale)
    root.setAttribute('dir', direction)
    return () => {
      for (const [name, value] of Object.entries(before)) {
        if (value === null) root.removeAttribute(name)
        else root.setAttribute(name, value)
      }
    }
  }, [locale, direction])
  return null
}

interface BrickyardContext {
  readonly testMode: boolean
  readonly reduceMotion: boolean
  /** Now: the fixed test clock in test mode, else the real time. */
  readonly now: () => Date
  /** A random number in [0, 1): seeded in test mode, Math.random otherwise. */
  readonly random: () => number
}

const DEFAULT_NOW = '2026-01-01T12:00:00Z'

function seeded(seed: number): () => number {
  // mulberry32: small, fast, good enough for layout jitter and demo data.
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const Context = createContext<BrickyardContext>({
  testMode: false,
  reduceMotion: false,
  now: () => new Date(),
  random: Math.random,
})

/** The provider's settings: test mode, reduced motion, a clock and a random source that test mode fixes. */
export function useBrickyard(): BrickyardContext {
  return useContext(Context)
}

// Any origin will do as the base: only the path, search and hash of the result are used.
const BASE = 'http://brickyard.invalid'

/** The page address as an in-app href: path, search and hash. */
function pageHref(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

/**
 * The in-app path a link's href leads to from `current`, as the browser resolves a link against the page. An href that
 * is already a path (`/settings`) or a URL goes to the router as it is.
 */
export function resolveHref(href: string, current: string): string {
  if (href.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(href)) return href
  const url = new URL(href, new URL(current, BASE))
  return `${url.pathname}${url.search}${url.hash}`
}

const NO_THEMES: readonly ThemeEntry[] = []

export function BrickyardProvider({ theme = DEFAULT_THEME, themes = NO_THEMES, colorScheme = 'system', density = 'comfortable', testMode = false, reduceMotion = false, navigate, useHref, currentHref = pageHref, locale, children }: BrickyardProviderProps) {
  useKnownTheme(theme, themes)
  // Read once, before the provider writes anything: test mode the page asked for keeps holding.
  const [pageTestMode] = useState(pageHasTestMode)
  const isTest = testMode !== false || pageTestMode
  const mode: TestMode = typeof testMode === 'object' ? testMode : {}
  const now = mode.now ?? DEFAULT_NOW
  const seed = mode.seed ?? 1

  useLayoutEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-by-theme', theme)
    if (colorScheme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', colorScheme)
    if (density === 'compact') root.setAttribute('data-density', 'compact')
    else root.removeAttribute('data-density')
    root.toggleAttribute(TEST_MODE_ATTRIBUTE, isTest)
    root.toggleAttribute('data-reduce-motion', reduceMotion)
  }, [theme, colorScheme, density, isTest, reduceMotion])

  const themeState = useMemo<ThemeState>(() => ({ theme, colorScheme, density }), [theme, colorScheme, density])

  const value = useMemo<BrickyardContext>(
    () => ({
      testMode: isTest,
      reduceMotion: reduceMotion || isTest,
      now: isTest ? () => new Date(now) : () => new Date(),
      random: isTest ? seeded(seed) : Math.random,
    }),
    [isTest, reduceMotion, now, seed],
  )

  const themed = (
    <ThemeListContext.Provider value={themes}>
      <ThemeContext.Provider value={themeState}>
        <Context.Provider value={value}>{children}</Context.Provider>
      </ThemeContext.Provider>
    </ThemeListContext.Provider>
  )
  const content = locale ? (
    <I18nProvider locale={locale}>
      <DocumentLocale />
      {themed}
    </I18nProvider>
  ) : (
    themed
  )
  if (!navigate) return content
  const go: Navigate = (href, routerOptions) => {
    navigate(resolveHref(href, currentHref()), routerOptions)
  }
  return useHref ? (
    <RouterProvider navigate={go} useHref={useHref}>
      {content}
    </RouterProvider>
  ) : (
    <RouterProvider navigate={go}>{content}</RouterProvider>
  )
}
