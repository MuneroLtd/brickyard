// One catalogue state of a field, alone on the page (the catalogue's single-state view), with the checks every field
// spec makes on it: the visual audit (clipping, overflow, focus rings, overlap, 44 px targets, field text) and axe with
// the AAA rules.
import { createRequire } from 'node:module'
import { expect, type Page } from '@playwright/test'
import { audit, pageOverflow } from './audit'

const require = createRequire(import.meta.url)
const AXE = require.resolve('axe-core/axe.min.js')
const INDEX = require('../../index.json') as { components: readonly { readonly name: string; readonly measured: { readonly states: readonly { readonly name: string }[] } }[] }

export const SCHEMES = ['light', 'dark'] as const
export const WIDTHS = [320, 390, 1440] as const

export interface View {
  readonly scheme: 'light' | 'dark'
  readonly width: number
  readonly rtl?: boolean
  readonly forced?: boolean
  /** Motion runs, as it does for a person who has not asked for less. */
  readonly motion?: boolean
  readonly brand?: 'munero' | 'harbour'
}

/** The names of a component's catalogue states, in order. */
export function statesOf(component: string): readonly string[] {
  const states = INDEX.components.find((c) => c.name === component)?.measured.states.map((s) => s.name) ?? []
  if (states.length === 0) throw new Error(component + ' has no catalogue states')
  return states
}

export async function openState(page: Page, component: string, state: string, { scheme, width, rtl = false, forced = false, motion = false, brand = 'munero' }: View) {
  const n = statesOf(component).indexOf(state)
  if (n < 0) throw new Error(component + ' has no catalogue state "' + state + '"')
  await page.setViewportSize({ width, height: 700 })
  await page.emulateMedia({ colorScheme: scheme, forcedColors: forced ? 'active' : 'none', reducedMotion: motion ? 'no-preference' : 'reduce' })
  const query = new URLSearchParams({ state: component.toLowerCase(), n: String(n), brand, theme: scheme })
  if (!motion) query.set('test', '')
  await page.goto('./?' + query.toString())
  await expect(page).toHaveTitle(`Brickyard · ${component}, ${state}`)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  if (rtl) {
    // React Aria writes the locale's direction on an overlay too, so the page's own is not enough.
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl'
      for (const el of document.querySelectorAll<HTMLElement>('[dir]')) el.dir = 'rtl'
    })
  }
}

/** What the visual audit and axe find in the page, and in an overlay when `overlay` names one. */
export async function problemsOf(page: Page, { overlay, forced = false }: { readonly overlay?: string; readonly forced?: boolean } = {}): Promise<string[]> {
  const found: string[] = []
  const wide = await page.evaluate(pageOverflow)
  if (wide) found.push('page-overflow · ' + wide)
  // Keyboard modality, so the audit sees the rings a keyboard draws.
  await page.keyboard.press('Shift')
  const problems = await page.evaluate(audit, { roots: [overlay ?? 'main'], focus: overlay === undefined, minTarget: 44, forcedColors: forced })
  found.push(...problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail))
  await page.addScriptTag({ path: AXE })
  found.push(
    ...(await page.evaluate(async ({ scope, forced }) => {
      type Node = { target: string[]; any: { data?: { bgColor?: string } | null }[] }
      type Axe = { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; nodes: Node[] }[] }> }
      const axe = (window as unknown as { axe: Axe }).axe
      // In forced colours axe reads the text's own colour (-webkit-text-fill-color), not the one the browser paints. So
      // each contrast it reports there is measured again with the painted colour, and stays unless that has 7:1.
      const luminance = (rgb: readonly number[]) => {
        const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4)))
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const isPaintedClear = (id: string, node: Node): boolean => {
        const back = node.any[0]?.data?.bgColor
        const el = document.querySelector(node.target.join(' '))
        if (!forced || !id.startsWith('color-contrast') || !back || !el) return false
        const fore = getComputedStyle(el).color.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
        if (!fore) return false
        const pair = [luminance(fore.slice(1).map(Number)), luminance([1, 3, 5].map((i) => parseInt(back.slice(i, i + 2), 16)))]
        return (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05) >= 7
      }
      const { violations } = await axe.run({ include: [scope] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
      return violations.flatMap((v) => v.nodes.filter((node) => !isPaintedClear(v.id, node)).map((node) => 'axe ' + v.id + ' · ' + node.target.join(' ')))
    }, { scope: overlay ?? 'main', forced })),
  )
  return found
}
