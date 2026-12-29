// KeyValue size="figure": a short figure (a price, a count) is never broken between its digits. A long value may wrap
// (1.4.10), but "£18,420" split as "£18,4 / 20" reads as two numbers. Checked where
// figures really sit: the catalogue's KeyValue figure demos at phone widths (a 2-column list is about 19rem there),
// and the stress page's short figures in 19, 20 and 22rem boxes at 768 px, around the 2-column threshold. Munero,
// light and dark. Every short figure (digits with separators, an optional currency sign or unit, 8 characters or
// fewer) must render on one line.
import { expect, type Page, test } from '@playwright/test'

const THEMES = ['munero'] as const
const SCHEMES = ['light', 'dark'] as const
const CASES = [
  { page: 'components', width: 320 },
  { page: 'components', width: 390 },
  { page: 'stress', width: 768 },
] as const

async function figureLines(page: Page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('dl[data-size="figure"] dd'))
      .filter((dd) => /^[£$€]?[\d][\d,.]*( ?[a-z%]+)?$/i.test((dd.textContent ?? '').trim()) && (dd.textContent ?? '').trim().length <= 8)
      .map((dd) => {
        const range = document.createRange()
        range.selectNodeContents(dd)
        const tops = new Set(Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => Math.round(r.top)))
        const where = (dd.closest('[data-testid]')?.getAttribute('data-testid') ?? '') + ' ' + (dd.closest('[class^="stress-w"]')?.className ?? '')
        return { text: (dd.textContent ?? '').trim(), where: where.trim(), lines: tops.size }
      }),
  )
}

for (const theme of THEMES) {
  for (const scheme of SCHEMES) {
    for (const c of CASES) {
      test(['figures on one line', c.page, theme, scheme, c.width + 'px'].join(' · '), async ({ browser, browserName }) => {
        const phone = c.width < 600 && browserName !== 'firefox'
        const context = await browser.newContext({
          baseURL: test.info().project.use.baseURL,
          viewport: { width: c.width, height: 800 },
          isMobile: phone,
          hasTouch: phone,
          colorScheme: scheme,
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        await page.goto('./?' + new URLSearchParams({ page: c.page, sections: 'all', test: '', brand: theme, theme: scheme }).toString())
        await page.locator('dl[data-size="figure"]').first().waitFor()
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        const lines = await figureLines(page)
        // The check must see figures: the demos hold 9 short ones, the stress page 4 in each of 3 boxes per kind.
        expect(lines.length).toBeGreaterThanOrEqual(9)
        const broken = lines.filter((l) => l.lines !== 1).map((l) => l.text + ' (' + l.where + ') on ' + l.lines + ' lines')
        expect(broken, broken.join('; ')).toEqual([])
        await context.close()
      })
    }
  }
}
