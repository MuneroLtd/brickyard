// virtual:brickyard/accessibility: what /accessibility/ shows. The test results come from scripts/accessibility.mjs,
// which reads the recorded runs and the manual results and stops the build on a row that cannot stand as evidence; the
// contrast is measured here on themes/, with the pairs `npm run contrast` checks.
import path from 'node:path'
import type { Plugin } from 'vite'
import { accessibilityData, type AccessibilityData } from '../../scripts/accessibility.mjs'
import { contrastPairs, listThemes, loadTheme, themeId, toCss } from '../../scripts/theme-lib.mjs'

export const ACCESSIBILITY = 'virtual:brickyard/accessibility'

/** The lowest pair of one kind: 7:1 is asked of text, 3:1 of edges, marks and the focus ring. */
export interface LowestPair {
  readonly fg: string
  readonly bg: string
  /** Rounded down, so it is never shown as more than it is. */
  readonly ratio: string
}

export interface ThemeContrastRow {
  readonly theme: string
  readonly scheme: 'light' | 'dark'
  readonly text: LowestPair
  readonly marks: LowestPair
}

export interface AccessibilityPageData extends AccessibilityData {
  readonly contrast: readonly ThemeContrastRow[]
}

export function lowestContrast(): readonly ThemeContrastRow[] {
  return listThemes().flatMap((file) => {
    const theme = loadTheme(file)
    const { modes } = toCss(theme)
    return (['light', 'dark'] as const).map((scheme) => {
      const pairs = contrastPairs(modes[scheme])
      const lowest = (min: number): LowestPair => {
        const [pair] = pairs.filter((p) => p.min === min).sort((a, b) => a.ratio - b.ratio)
        if (!pair) throw new Error(`accessibility: ${themeId(theme, file)} has no pair that needs ${min}:1`)
        return { fg: pair.fg, bg: pair.bg, ratio: (Math.floor(pair.ratio * 100) / 100).toFixed(2) }
      }
      return { theme: themeId(theme, file), scheme, text: lowest(7), marks: lowest(3) }
    })
  })
}

export function accessibilityModule(root: string): Plugin {
  const read = ['package.json', 'CHANGELOG.md', 'index.json', 'docs/accessibility/manual-test-script.md', 'docs/accessibility/manual-results.csv', 'docs/accessibility/known-gaps.json']
  return {
    name: 'brickyard-accessibility',
    resolveId: (id) => (id === ACCESSIBILITY ? `\0${id}` : undefined),
    load(id) {
      if (id !== `\0${ACCESSIBILITY}`) return undefined
      for (const file of read) this.addWatchFile(path.join(root, file))
      const data: AccessibilityPageData = { ...accessibilityData(root), contrast: lowestContrast() }
      return `export default ${JSON.stringify(data)}`
    },
  }
}
