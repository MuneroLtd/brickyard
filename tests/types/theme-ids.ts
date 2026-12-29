// Theme ids through the package entries: a shipped id and an app's own both compile on every theme prop, with no type
// augmentation; only what an entry of `themes` must hold is checked. A misspelt id is a warning at runtime, not a type
// error (docs/THEMING.md -> Making a theme).
import { harbour } from '../../examples/harbour/harbour'
import type { AppShellProps } from '../../src/AppShell'
import type { BrickyardProviderProps } from '../../src/BrickyardProvider'
import { type ThemeId, type ThemeProps, THEMES } from '../../src/Theme'

export const provider: Pick<BrickyardProviderProps, 'theme' | 'themes'> = { theme: 'harbour', themes: [...THEMES, harbour] }
export const subtree: Pick<ThemeProps, 'theme'>[] = [{ theme: 'harbour' }, { theme: 'munero' }, { theme: 'inherit' }]
export const shell: Pick<AppShellProps, 'mainTheme'> = { mainTheme: 'harbour' }

// The shipped id is still in the union (an editor offers it), not swallowed by string.
type Kept = Extract<ThemeId, 'munero'>
export const kept: [Kept] extends [never] ? false : true = true

export const noBreakpoints: BrickyardProviderProps['themes'] = [
  // @ts-expect-error -- an entry with no breakpoints: layout would have nothing to measure against
  { id: 'harbour', label: 'Harbour' },
]
// @ts-expect-error -- an id is a string
export const notAnId: ThemeId = 7
