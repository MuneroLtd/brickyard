// A waiting Button (isPending) keeps the width it has at rest and turns a ring that can be seen, in every engine and in
// forced colours, which drops gradients and fills in transparent borders: only a browser paints either. Walked on
// Button's own catalogue state, which holds pairs of the same button at rest and pending.
import { createRequire } from 'node:module'
import { expect, type Page, test } from '@playwright/test'

interface IndexEntry {
  readonly name: string
  readonly measured: { readonly states: readonly { readonly name: string }[] }
}
const INDEX = createRequire(import.meta.url)('../../index.json') as { components: readonly IndexEntry[] }
const NAME = 'at rest and pending: the same width, with and without an icon, and small'
const PAIRS = INDEX.components.find((c) => c.name === 'Button')?.measured.states.findIndex((s) => s.name === NAME) ?? -1

async function open(page: Page, o: { brand: string; scheme: 'light' | 'dark'; density?: string; forced?: boolean }) {
  await page.setViewportSize({ width: 800, height: 600 })
  await page.emulateMedia({ colorScheme: o.scheme, forcedColors: o.forced ? 'active' : 'none', reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ state: 'button', n: String(PAIRS), brand: o.brand, theme: o.scheme, density: o.density ?? '', test: '' }).toString())
  await expect(page.locator('main button')).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

for (const brand of ['munero']) {
  for (const density of ['', 'compact']) {
    test(['a waiting button is as wide as at rest, and its ring and label are inside its edges', brand, density || 'normal'].join(' · '), async ({ page }) => {
      await open(page, { brand, scheme: 'light', density })
      const buttons = await page.locator('main button').evaluateAll((all) =>
        all.map((b) => {
          const r = b.getBoundingClientRect()
          const inner = Array.from(b.querySelectorAll('[class*="by-Button-label"], [class*="by-Button-waiting"]')).map((e) => e.getBoundingClientRect())
          return { width: r.width, height: r.height, start: Math.min(...inner.map((i) => i.left)) - r.left, end: r.right - Math.max(...inner.map((i) => i.right)) }
        }),
      )
      for (const at of [0, 2, 4]) {
        expect(Math.abs(buttons[at + 1]!.width - buttons[at]!.width), 'pair ' + at).toBeLessThanOrEqual(0.5)
        expect(buttons[at + 1]!.height, 'pair ' + at).toBeGreaterThanOrEqual(44)
        expect(buttons[at + 1]!.start, 'pair ' + at + ': room at the start').toBeGreaterThanOrEqual(3)
        expect(buttons[at + 1]!.end, 'pair ' + at + ': room at the end').toBeGreaterThanOrEqual(3)
      }
    })
  }
}

for (const forced of [false, true]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['the ring is painted', forced ? 'forced colours' : 'theme colours', scheme].join(' · '), async ({ page }, info) => {
      await open(page, { brand: 'munero', scheme, forced })
      if (forced) test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), info.project.name + ' cannot emulate forced-colors')
      const rings = page.locator('main button [class*="by-Button-waiting"]')
      await expect(rings).toHaveCount(3)
      for (let i = 0; i < 3; i++) {
        const ring = rings.nth(i)
        const seen = await ring.screenshot()
        await ring.evaluate((el) => (el as SVGElement).style.setProperty('opacity', '0'))
        const hidden = await ring.screenshot()
        expect(seen.equals(hidden), 'ring ' + i + ' changes the picture').toBe(false)
      }
      await page.screenshot({ path: info.outputPath('waiting.png') })
    })
  }
}
