// virtual:brickyard/theme-contrast: the contrast the front page prints beside a pair of colours, measured at build time
// from themes/ by the code `npm run contrast` checks them with (scripts/theme-lib.mjs), so no figure is typed by hand.
import type { Plugin } from 'vite'
import { contrastPairs, listThemes, loadTheme, themeId, toCss } from '../../scripts/theme-lib.mjs'

export const THEME_CONTRAST = 'virtual:brickyard/theme-contrast'

/** The pairs shown, as [foreground token, background token]. */
const SHOWN = [
  ['ink', 'surface'],
  ['on-action', 'action'],
  ['success', 'success-soft'],
  ['danger', 'danger-soft'],
] as const

type Ratios = Readonly<Record<string, string>>

/** Rounded down, as the check does, so a ratio is never shown as more than it is. */
const shown = (ratio: number) => (Math.floor(ratio * 10) / 10).toFixed(1)

function measure(colors: Readonly<Record<string, string>>): Ratios {
  const pairs = contrastPairs(colors)
  return Object.fromEntries(
    SHOWN.map(([fg, bg]) => {
      const pair = pairs.find((p) => p.fg === fg && p.bg === bg)
      if (!pair) throw new Error(`theme-contrast: ${fg} on ${bg} is not a pair scripts/theme-lib.mjs measures`)
      return [fg, shown(pair.ratio)]
    }),
  )
}

/** By theme and scheme, each ratio under its foreground's name: { munero: { light: { ink: "16.9" } } }. */
export function themeContrast(): Readonly<Record<string, { readonly light: Ratios; readonly dark: Ratios }>> {
  return Object.fromEntries(
    listThemes().map((file) => {
      const theme = loadTheme(file)
      const { modes } = toCss(theme)
      return [themeId(theme, file), { light: measure(modes.light), dark: measure(modes.dark) }]
    }),
  )
}

export function themeContrastModule(): Plugin {
  return {
    name: 'brickyard-theme-contrast',
    resolveId: (id) => (id === THEME_CONTRAST ? `\0${id}` : undefined),
    load(id) {
      if (id !== `\0${THEME_CONTRAST}`) return undefined
      for (const file of listThemes()) this.addWatchFile(file)
      return `export default ${JSON.stringify(themeContrast())}`
    },
  }
}
