// Card footer layout in the catalogue: the footer's actions wrap start-aligned while the card is narrower
// than 30rem of its own width (390 and 320 px) and sit in one end-aligned row at 30rem and wider (1440 px); the card's
// width decides, not the window's (a narrow card at 1440 stays start-aligned); a fullWidth Button takes the whole row
// while narrow and keeps its natural width when wide; every action is at least 44 px tall; and nothing scrolls the
// page sideways at 320. Walked on the components page, light and dark. The demos are apps/catalog/src/demos.tsx.
import { expect, type Locator, type Page, test } from '@playwright/test'

const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const

async function open(page: Page, scheme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'Card', brand: 'munero', theme: scheme, test: '' }).toString() + '#card')
  await expect(page.getByTestId('catalog.card-footer')).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

interface FooterGeometry {
  readonly buttons: number
  readonly lines: number
  readonly startGap: number
  readonly endGap: number
  readonly rowWidth: number
  readonly widths: readonly number[]
  readonly minHeight: number
}

/** Where the footer's actions sit in its row: lines (distinct tops), the gap at each end of the first and last line. */
function geometry(footer: Locator): Promise<FooterGeometry> {
  return footer.evaluate((el) => {
    const row = el.firstElementChild!.getBoundingClientRect()
    const boxes = Array.from(el.querySelectorAll('button')).map((b) => b.getBoundingClientRect())
    const tops = [...new Set(boxes.map((b) => Math.round(b.top)))].sort((a, b) => a - b)
    const firstLine = boxes.filter((b) => Math.round(b.top) === tops[0])
    const lastLine = boxes.filter((b) => Math.round(b.top) === tops.at(-1))
    return {
      buttons: boxes.length,
      lines: tops.length,
      startGap: Math.min(...firstLine.map((b) => b.left)) - row.left,
      endGap: row.right - Math.max(...lastLine.map((b) => b.right)),
      rowWidth: row.width,
      widths: boxes.map((b) => b.width),
      minHeight: Math.min(...boxes.map((b) => b.height)),
    }
  })
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['Card footer layout', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 })
      await open(page, scheme)
      const wide = width === 1440

      const main = page.getByTestId('catalog.card-footer.footer')
      await main.scrollIntoViewIfNeeded()
      const m = await geometry(main)
      // The instrument sees something: the demo's three actions.
      expect(m.buttons).toBe(3)
      expect(m.minHeight, 'every footer action at least 44 px tall').toBeGreaterThanOrEqual(44)
      if (wide) {
        expect(m.lines, 'one row at 1440').toBe(1)
        expect(Math.abs(m.endGap), 'flush to the end at 1440').toBeLessThanOrEqual(1)
        expect(m.startGap).toBeGreaterThan(1)
      } else {
        expect(m.lines, 'wraps at ' + width).toBeGreaterThanOrEqual(2)
        expect(Math.abs(m.startGap), 'start-aligned at ' + width).toBeLessThanOrEqual(1)
      }

      // The card's own width decides: the narrow demo card is under 30rem at every width here.
      const narrow = await geometry(page.getByTestId('catalog.card-footer-narrow.footer'))
      expect(narrow.buttons).toBe(3)
      expect(narrow.rowWidth).toBeLessThan(480)
      expect(Math.abs(narrow.startGap), 'a narrow card is start-aligned at ' + width).toBeLessThanOrEqual(1)
      expect(narrow.minHeight).toBeGreaterThanOrEqual(44)

      // fullWidth: the whole row while narrow, natural width in one end-aligned row when wide.
      const full = await geometry(page.getByTestId('catalog.card-footer-full.footer'))
      expect(full.buttons).toBe(2)
      expect(full.minHeight).toBeGreaterThanOrEqual(44)
      if (wide) {
        expect(full.lines).toBe(1)
        for (const w of full.widths) expect(w).toBeLessThan(full.rowWidth / 2)
        expect(Math.abs(full.endGap)).toBeLessThanOrEqual(1)
      } else {
        expect(full.lines).toBe(2)
        for (const w of full.widths) expect(Math.abs(w - full.rowWidth)).toBeLessThanOrEqual(1)
      }

      // Nothing scrolls the page sideways.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, 'no sideways scroll').toBeLessThanOrEqual(0)

      await page.getByTestId('catalog.card-footer').screenshot({ path: info.outputPath('card-footer.png') })
      await page.getByTestId('catalog.card-footer-narrow').screenshot({ path: info.outputPath('card-footer-narrow.png') })
      await page.getByTestId('catalog.card-footer-full').screenshot({ path: info.outputPath('card-footer-full.png') })
      await page.getByTestId('catalog.card-status').screenshot({ path: info.outputPath('card-status.png') })
      // Every Card state together (sections, the flush body, loading), for the eye.
      await page.getByTestId('catalog.card.stage').screenshot({ path: info.outputPath('card-stage.png') })
    })
  }
}
