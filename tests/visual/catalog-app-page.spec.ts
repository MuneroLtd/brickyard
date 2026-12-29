// What the browser scrolls into view against the top edge (a control reached by keyboard in an engine that aligns it to
// the edge, a #fragment, scrollIntoView) lands at the top of the window with its whole focus ring showing, on the app page
// (?page=shell) and in the catalogue: no bar is stuck there.
import { expect, test } from '@playwright/test'

for (const scheme of ['light', 'dark'] as const) {
  test(['app page: a control scrolled to the top lands at the top, ring showing', scheme].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 560 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.goto('./?' + new URLSearchParams({ page: 'shell', test: '', brand: 'munero', theme: scheme }).toString())
    const target = page.getByRole('button', { name: 'Send for sign-off' })
    await expect(target).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await target.focus()
    // Against the top edge, as an edge-aligning engine does for focus and every engine does for a fragment.
    await target.evaluate((el) => el.scrollIntoView({ block: 'start' }))
    const g = await target.evaluate((el) => {
      const s = getComputedStyle(el)
      const ring = s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth) + Math.max(0, parseFloat(s.outlineOffset))
      return { top: el.getBoundingClientRect().top, ring, scrolled: scrollY }
    })
    expect(g.ring).toBeGreaterThan(0)
    expect(g.scrolled).toBeGreaterThan(0)
    expect(g.top - g.ring).toBeGreaterThanOrEqual(-0.5)
    expect(g.top).toBeLessThanOrEqual(g.ring + 1.5)
  })
}

for (const width of [390, 1440]) {
  test(['a jump in the catalogue lands its component at the top', width + 'px'].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('./?' + new URLSearchParams({ page: 'components', test: '', brand: 'munero', theme: 'light' }).toString())
    const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop))
    expect(padding).toBeLessThan(16)
    await page.evaluate(() => (window.location.hash = '#dialog'))
    await expect.poll(() => page.locator('#dialog-h').evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(60)
  })
}
