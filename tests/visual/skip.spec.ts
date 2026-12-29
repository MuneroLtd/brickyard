// The AppShell skip link is the first tab stop on every app page and shows over the bar once focused, so it is a
// pointer target like any other: 44 x 44 CSS px at least (WCAG 2.5.5 Target Size (Enhanced), AAA). Checked focused,
// on the catalogue's app page, light and dark, on a phone and a desktop.
import { expect, test } from '@playwright/test'
import { audit } from './audit'

const THEMES = ['munero'] as const
const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [390, 1366] as const

for (const theme of THEMES) {
  for (const scheme of SCHEMES) {
    for (const width of WIDTHS) {
      test(['skip link', theme, scheme, width + 'px'].join(' · '), async ({ page }) => {
        await page.setViewportSize({ width, height: 800 })
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        await page.goto('./?' + new URLSearchParams({ page: 'shell', test: '', brand: theme, theme: scheme }).toString())
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        await page.keyboard.press('Tab')
        // by role and name: the shell's test ID is the app's (shell.app on this page)
        const skip = page.getByRole('link', { name: 'Skip to main content' })
        await expect(skip).toBeFocused()
        const box = await skip.boundingBox()
        expect(box, 'the skip link is laid out').not.toBeNull()
        expect(box!.height, 'height').toBeGreaterThanOrEqual(44)
        expect(box!.width, 'width').toBeGreaterThanOrEqual(44)
        const problems = await page.evaluate(audit, { roots: ['a[data-testid$=".skip"]'], focus: false, minTarget: 44 })
        expect(problems.map((p) => p.check + ' · ' + p.where + ' · ' + p.detail)).toEqual([])
      })
    }
  }
}
