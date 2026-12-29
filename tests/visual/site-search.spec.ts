// Search on the built site (apps/site, served on its own port by playwright.config.ts): search, keyboard only, at
// 320, 390 and 1440 px in light and dark. "/" opens the search Drawer with the field focused, and nothing typed
// straight after it is lost; "tag" and "focus" find their pages; the result count is a polite status; Tab reaches the
// results; Esc closes and gives focus back; the bar's Search button opens it too. On a phone the Drawer is a sheet from
// the bottom, the full width of the window; from 1000 px a panel at the end edge. The open Drawer passes the visual
// audit and axe (WCAG 2.2 A, AA and AAA), and nothing is wider than the window.
import { expect, test } from '@playwright/test'
import { audit, pageOverflow } from './audit'
import { axeViolations, hydrated, SCHEMES, SITE, WIDTHS } from './site-pages'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['site search', scheme, width + 'px'].join(' · '), async ({ browser, browserName }, testInfo) => {
      const phone = width < 600 && browserName !== 'firefox'
      const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: phone, hasTouch: phone, colorScheme: scheme, reducedMotion: 'reduce' })
      const page = await context.newPage()
      await page.goto(`${SITE}/start/?theme=${scheme}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The Drawer's code is fetched and the Drawer mounted closed once the page is idle (data-search="ready" on the
      // bar's actions); a visitor's first "/" comes later than that.
      await hydrated(page)
      expect(await page.evaluate(pageOverflow)).toBeNull()

      // "/" from the page, then a word typed at once: every letter lands in the field.
      await page.keyboard.press('/')
      await page.keyboard.type('tag')
      const dialog = page.getByRole('dialog', { name: 'Search' })
      const field = dialog.getByRole('searchbox', { name: 'Search the site' })
      await expect(field).toBeFocused()
      await expect(field).toHaveValue('tag')
      const results = dialog.getByRole('list', { name: 'Results' })
      const first = results.getByRole('link').first()
      await expect(first).toHaveAttribute('href', '/components/tag/')
      await expect(dialog.getByRole('status').filter({ hasText: /^\d+ results for “tag”$/ })).toHaveCount(1)

      // Where it sits: a sheet across the bottom on a phone, a panel at the end edge from 1000 px.
      const box = await dialog.boundingBox()
      expect(box).not.toBeNull()
      if (box) {
        expect(Math.round(box.x + box.width)).toBe(width)
        if (width < 1000) {
          expect(Math.round(box.x)).toBe(0)
          expect(Math.round(box.y + box.height)).toBe(900)
        } else {
          expect(box.height).toBeGreaterThanOrEqual(899)
          expect(box.width).toBeLessThan(width / 2)
        }
      }
      await page.mouse.move(0, 0)
      const problems = await page.evaluate(audit, { roots: ['[data-testid="site.search"]'], focus: true, minTarget: 44 })
      expect(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
      expect(await axeViolations(page)).toEqual([])
      await page.screenshot({ path: testInfo.outputPath(`search-${scheme}-${width}.png`) })

      // Tab goes from the field to the first result.
      await page.keyboard.press('Tab')
      await expect(first).toBeFocused()

      // "focus" finds the Principles heading on focus states; a word with no match says so.
      await field.fill('focus')
      await expect(dialog.getByRole('link', { name: /Focus states that look designed/ })).toHaveAttribute('href', '/docs/principles/#119-focus-states-that-look-designed')
      await field.fill('xylophone')
      await expect(dialog.getByText('No results for “xylophone”.').first()).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath(`search-none-${scheme}-${width}.png`) })

      // Esc closes it (the first clears the field, the second closes).
      await field.focus()
      await page.keyboard.press('Escape')
      await expect(field).toHaveValue('')
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)

      // The bar's Search button, by keyboard: past the skip link and the home link, and on a wide window the four sections of
      // the menu; Enter opens, Esc gives focus back.
      const button = page.getByTestId(width < 600 ? 'site.search-open-narrow' : 'site.search-open')
      for (let n = 0; n < (width < 600 ? 3 : 7); n++) await page.keyboard.press('Tab')
      await expect(button).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(field).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(button).toBeFocused()
      await page.screenshot({ path: testInfo.outputPath(`bar-${scheme}-${width}.png`) })
      // The bar with its actions: every focus ring whole (none clipped by a scrolling row), targets, no overlap.
      const barProblems = await page.evaluate(audit, { roots: ['[data-testid="site.shell.header"]'], focus: true, minTarget: 44 })
      expect(barProblems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
      await context.close()
    })
  }
}
