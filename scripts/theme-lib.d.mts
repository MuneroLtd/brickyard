// Types for the parts of scripts/theme-lib.mjs a TypeScript file imports (apps/site/theme-contrast.ts).

/** A theme file, as JSON. */
export type ThemeFile = Readonly<Record<string, unknown>>

/** One pair of colours the components draw: the lowest ratio it may have, and the ratio it has. */
export interface ContrastPair {
  readonly fg: string
  readonly bg: string
  readonly min: number
  readonly ratio: number
}

export function listThemes(): string[]
export function loadTheme(file: string): ThemeFile
export function themeId(theme: ThemeFile, file: string): string
export function toCss(theme: ThemeFile): { readonly modes: Readonly<Record<'light' | 'dark', Readonly<Record<string, string>>>> }
export function contrastPairs(colors: Readonly<Record<string, string>>): ContrastPair[]
