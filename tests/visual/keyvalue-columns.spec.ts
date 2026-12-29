// KeyValue columns={4}: four columns once the list itself is 62.5rem wide, two from 22rem, one below, never more columns
// than items, and the dividers on every row but the last. Checked where such lists really sit, at 320, 390 and
// 1440 px, light and dark: the app page's Site facts card (eight facts, a full-width card), the stress
// page (five and three facts in every text set, long words and Arabic included) and the catalogue's KeyValue demos,
// whose panel is under 62.5rem even at 1440 px, so they stay at two columns (the list's width decides, not the
// window's). The default grid (columns={2}) never shows more than two. Columns are counted from the items' distinct
// left edges; a divider is the item's computed bottom border.
import { expect, type Page, test } from '@playwright/test'

const THEMES = ['munero'] as const
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390, 1440] as const
const NARROW = [1, 2]

interface Layout {
  readonly testId: string
  readonly columns: number
  readonly items: number
  readonly divided: readonly boolean[]
  readonly lastRow: readonly boolean[]
}

/** Every list with the test ID on the page (the stress page repeats one per text set). */
async function layouts(page: Page, testId: string): Promise<Layout[]> {
  await page.getByTestId(testId).first().waitFor({ timeout: 15_000 })
  return page.getByTestId(testId).evaluateAll((lists, id) =>
    lists.map((dl) => {
      const items = Array.from(dl.children) as HTMLElement[]
      const box = items.map((item) => item.getBoundingClientRect())
      const lastTop = Math.max(...box.map((b) => Math.round(b.top)))
      return {
        testId: id,
        columns: new Set(box.map((b) => Math.round(b.left))).size,
        items: items.length,
        divided: items.map((item) => getComputedStyle(item).borderBottomStyle !== 'none' && getComputedStyle(item).borderBottomWidth !== '0px'),
        lastRow: box.map((b) => Math.round(b.top) === lastTop),
      }
    }), testId)
}

async function open(page: Page, query: Record<string, string>) {
  await page.goto('./?' + new URLSearchParams({ test: '', ...query }).toString())
  await page.locator('main').first().waitFor()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

function expectDividers(list: Layout) {
  expect(list.divided, list.testId + ': a divider under every row but the last').toEqual(list.lastRow.map((last) => !last))
}

for (const theme of THEMES) {
  for (const scheme of SCHEMES) {
    for (const width of WIDTHS) {
      test(['KeyValue columns', theme, scheme, width + 'px'].join(' · '), async ({ browser, browserName }) => {
        const phone = width < 600 && browserName !== 'firefox'
        const context = await browser.newContext({
          baseURL: test.info().project.use.baseURL,
          viewport: { width, height: 900 },
          isMobile: phone,
          hasTouch: phone,
          colorScheme: scheme,
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        const wide = width === 1440

        // The app page: eight facts in a full-width card.
        await open(page, { page: 'shell', brand: theme, theme: scheme })
        const [project] = await layouts(page, 'project.facts')
        expect(wide ? [4] : NARROW, 'project.facts in ' + project!.columns + ' columns').toContain(project!.columns)
        expectDividers(project!)

        // The stress page: five and three facts in every text set; never more columns than items.
        await open(page, { page: 'stress', brand: theme, theme: scheme })
        const stress = [...(await layouts(page, 'stress.facts-four')), ...(await layouts(page, 'stress.facts-three'))]
        expect(stress.length).toBeGreaterThanOrEqual(2)
        for (const list of stress) {
          const want = wide ? [Math.min(4, list.items)] : NARROW
          expect(want, list.testId + ' (' + list.items + ' facts) in ' + list.columns + ' columns').toContain(list.columns)
          expectDividers(list)
        }

        // The catalogue: its panel is under 62.5rem at every width here, so columns={4} shows two at most.
        await open(page, { page: 'components', sections: 'all', brand: theme, theme: scheme })
        for (const id of ['device.facts', 'session.facts']) {
          const [list] = await layouts(page, id)
          expect(list!.columns, id + ' in ' + list!.columns + ' columns').toBeLessThanOrEqual(2)
          if (wide) expect(list!.columns, id + ': two columns in an 876 px panel').toBe(2)
          expectDividers(list!)
        }
        const [grid] = await layouts(page, 'media.facts')
        expect(grid!.columns, 'the default grid in ' + grid!.columns + ' columns').toBeLessThanOrEqual(2)
        await context.close()
      })
    }
  }
}
