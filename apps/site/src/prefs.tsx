// The visitor's settings on the site: the colour scheme (from the Theme panel) and whether the "/" key
// opens search (WCAG 2.1.4 Character Key Shortcuts: a single-key shortcut can be turned off, from the search drawer).
// Both are kept in localStorage so they hold from page to page (every page is its own document); ?brand= and ?theme=
// in the address win, for review links and screenshots; the theme is never stored. The static HTML is always the default
// look with the key on (the server has no storage), and the stored values are applied as the page hydrates; ../look-before-paint.ts sets the
// look before that, for the first frame.
import { createContext, useContext } from 'react'
import type { ColorScheme } from '@munero/brickyard/BrickyardProvider'
import { THEMES, type ThemeId } from '@munero/brickyard/Theme'
import { EXAMPLE_THEMES } from '../../example-themes'

export interface Look {
  readonly brand: ThemeId
  readonly scheme: ColorScheme
}

export const DEFAULT_LOOK: Look = { brand: 'munero', scheme: 'system' }

const LOOK_KEY = 'brickyard-site.look'
const SEARCH_KEY = 'brickyard-site.search-key'

const brandOf = (value: unknown): ThemeId | undefined => [...THEMES, ...EXAMPLE_THEMES].find((t) => t.id === value)?.id
const schemeOf = (value: unknown): ColorScheme | undefined => (value === 'light' || value === 'dark' || value === 'system' ? value : undefined)

/** Storage that may be missing or refuse (private mode, a blocked third-party frame): every read and write is guarded. */
function storage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

function readStoredLook(): Partial<Look> {
  try {
    const parsed: unknown = JSON.parse(storage()?.getItem(LOOK_KEY) ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) return {}
    const scheme = schemeOf((parsed as { scheme?: unknown }).scheme)
    return scheme ? { scheme } : {}
  } catch {
    return {}
  }
}

/** The look for this visit: the address's ?brand= and ?theme= first, then the stored scheme, then the default. */
export function lookFrom(search: string): Look {
  const q = new URLSearchParams(search)
  const stored = readStoredLook()
  const theme = q.get('theme')
  return {
    brand: brandOf(q.get('brand')) ?? DEFAULT_LOOK.brand,
    scheme: theme === 'light' || theme === 'dark' ? theme : (stored.scheme ?? DEFAULT_LOOK.scheme),
  }
}

export function storeLook(look: Look): void {
  try {
    storage()?.setItem(LOOK_KEY, JSON.stringify({ scheme: look.scheme }))
  } catch {
    // Not kept: the look still changes on this page.
  }
}

/** Whether "/" opens search: on unless the visitor turned it off. */
export function readSearchKey(): boolean {
  try {
    return storage()?.getItem(SEARCH_KEY) !== 'off'
  } catch {
    return true
  }
}

export function storeSearchKey(on: boolean): void {
  try {
    if (on) storage()?.removeItem(SEARCH_KEY)
    else storage()?.setItem(SEARCH_KEY, 'off')
  } catch {
    // Not kept: the setting still holds on this page.
  }
}

export interface SitePrefs {
  readonly look: Look
  readonly setLook: (look: Look) => void
  readonly searchKey: boolean
  readonly setSearchKey: (on: boolean) => void
}

const PrefsContext = createContext<SitePrefs>({ look: DEFAULT_LOOK, setLook: () => undefined, searchKey: true, setSearchKey: () => undefined })

export const PrefsProvider = PrefsContext

export function usePrefs(): SitePrefs {
  return useContext(PrefsContext)
}
