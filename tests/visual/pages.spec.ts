// Every catalogue page on a phone: the page must never be wider than the screen (WCAG 1.4.10 Reflow). stress.spec.ts
// audits components on the stress page only, so a catalogue page's own layout (the components page's docs, the
// layout, dashboard, app and content-site pages) went unchecked: on 29/11/26 the components page was 690 px wide at
// 390 because one test-ID table would not wrap, and phones zoomed the whole page out. This loads each page as a phone
// does (a mobile layout viewport where the engine has one, touch) light and dark, at 320 and 390 px.
import { expect, test } from '@playwright/test'
import { pageOverflow } from './audit'

const PAGES = ['components', 'layout', 'dashboard', 'agent', 'stress', 'shell', 'site'] as const
const THEMES = ['munero'] as const
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 390] as const

for (const pageId of PAGES) {
  for (const theme of THEMES) {
    for (const scheme of SCHEMES) {
      for (const width of WIDTHS) {
        test(['phone', pageId, theme, scheme, width + 'px'].join(' · '), async ({ browser, browserName }) => {
          // isMobile gives a phone's layout viewport (the meta viewport applies, and a page wider than the screen is
          // zoomed out instead of scrolled); Firefox has no mobile emulation, so it checks the same width as a window.
          const context = await browser.newContext({
            baseURL: test.info().project.use.baseURL,
            viewport: { width, height: 800 },
            deviceScaleFactor: 2,
            hasTouch: browserName !== 'firefox',
            isMobile: browserName !== 'firefox',
            colorScheme: scheme,
            reducedMotion: 'reduce',
          })
          const page = await context.newPage()
          const q = new URLSearchParams({ page: pageId, sections: 'all', test: '', brand: theme, theme: scheme })
          await page.goto('./?' + q.toString())
          await page.locator('main, [data-testid$=".page"], body > #root > *').first().waitFor()
          await page.evaluate(() => document.fonts.ready.then(() => undefined))
          // The check has to see a page: a blank document is never wider than the screen.
          expect(await page.evaluate(() => document.body.querySelectorAll('*').length)).toBeGreaterThan(50)
          expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(width)
          expect(await page.evaluate(pageOverflow)).toBeNull()
          await context.close()
        })
      }
    }
  }
}
