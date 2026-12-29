// PageHeader entity: the kind is inside the h1, so the heading reads kind then identity ("Project Atlas"; WCAG 1.3.1,
// 2.4.6), and it looks as it did when the kind was a span above the h1. The catalogue's entity header, at
// 320, 390 and 1440 px, light and dark: the heading is found by its full name, the kind keeps its own small mono caps
// (none of the h1's display face leaks into it), and the kind sits directly above the name, start-aligned, one
// --space-0-5 gap between them, as the identity column drew them before. Pixel parity with the 0.7.0 header was
// checked when this changed; this spec pins the geometry that parity rests on.
import { expect, test } from '@playwright/test'

for (const width of [320, 390, 1440]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['pageheader entity kind inside the h1, same look', width + 'px', scheme].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'PageHeader', test: '', brand: 'munero', theme: scheme }).toString())
      const stage = page.getByTestId('catalog.pageheader.stage')
      await expect(stage).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const cell = stage.locator('figure').filter({ hasText: 'entity, with kind and tags' })
      await expect(cell).toHaveCount(1)
      const h1 = cell.getByRole('heading', { level: 1, name: 'Project Atlas spring release' })
      await expect(h1).toBeVisible()
      const m = await h1.evaluate((el) => {
        const kind = el.firstElementChild as HTMLElement
        const name = el.lastElementChild as HTMLElement
        const k = kind.getBoundingClientRect()
        const n = name.getBoundingClientRect()
        const ks = getComputedStyle(kind)
        const ns = getComputedStyle(name)
        // The gap token, resolved on this page's theme.
        const probe = document.createElement('div')
        probe.style.width = 'var(--space-0-5)'
        el.appendChild(probe)
        const gap = probe.getBoundingClientRect().width
        probe.remove()
        return {
          children: el.children.length,
          kindText: kind.textContent,
          kindTop: k.top, kindBottom: k.bottom, kindLeft: k.left,
          nameTop: n.top, nameLeft: n.left,
          h1Top: el.getBoundingClientRect().top,
          gap,
          kindFamily: ks.fontFamily, nameFamily: ns.fontFamily,
          kindSize: parseFloat(ks.fontSize), nameSize: parseFloat(ns.fontSize),
          kindStretch: ks.fontStretch, kindTransform: ks.textTransform,
        }
      })
      expect(m.children).toBe(2)
      expect(m.kindText).toBe('Project')
      // The kind is the heading's first line, the name directly under it, one gap apart, both at the start edge.
      expect(Math.abs(m.kindTop - m.h1Top)).toBeLessThanOrEqual(0.5)
      expect(m.gap).toBeGreaterThan(0)
      expect(Math.abs(m.nameTop - m.kindBottom - m.gap)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(m.nameLeft - m.kindLeft)).toBeLessThanOrEqual(0.5)
      // The kind keeps its own type: small mono caps, not the h1's display face.
      expect(m.kindFamily).not.toBe(m.nameFamily)
      expect(m.kindSize).toBeLessThan(m.nameSize)
      expect(m.kindStretch).toBe('100%')
      expect(m.kindTransform).toBe('uppercase')
    })
  }
}
