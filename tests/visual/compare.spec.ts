// Compare in the catalogue (components page), at 320, 390 and 1440 px, light and dark: the page never scrolls sideways,
// both frames of every pair are the same size, no label is covered by a picture or anything else, and under
// layout auto the pair is stacked on a phone and side by side when its own box is wide.
import { expect, test } from '@playwright/test'

for (const width of [320, 390, 1440]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['compare: equal frames, labels uncovered, no sideways scroll', width + 'px', scheme].join(' · '), async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'Compare', test: '', brand: 'munero', theme: scheme }).toString())
      const section = page.locator('section#compare')
      await expect(section.locator('figure[data-layout]').first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      // Each pair is measured in view, so the label check reads what is really painted there (a frame's size comes from
      // its ratio, not from its picture having loaded).
      const roots = section.locator('figure[data-layout]')
      const pairs = []
      for (let i = 0; i < (await roots.count()); i += 1) {
        const one = roots.nth(i)
        await one.scrollIntoViewIfNeeded()
        pairs.push(
          await one.evaluate((root) => {
          const r = (el: Element) => el.getBoundingClientRect()
          const frames = Array.from(root.querySelectorAll(':scope > div > figure'))
          const media = frames.map((f) => f.querySelector(':scope > div') as Element)
          const labels = frames.map((f) => f.querySelector(':scope > figcaption') as Element)
          // A label is covered when the topmost element at any of its corners (inset by 1 px) or its centre is not inside it.
          const covered = labels
            .map((l) => {
              // centred in the viewport, below the catalogue's sticky bar, so every point is on screen
              l.scrollIntoView({ block: 'center' })
              const b = r(l)
              const pts = [
                [b.left + 1, b.top + 1],
                [b.right - 1, b.top + 1],
                [b.left + 1, b.bottom - 1],
                [b.right - 1, b.bottom - 1],
                [(b.left + b.right) / 2, (b.top + b.bottom) / 2],
              ] as const
              const inView = pts.filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight)
              const hit = inView.length === pts.length && inView.every(([x, y]) => l.contains(document.elementFromPoint(x, y)))
              const overlapsMedia = media.some((m) => {
                const a = r(m)
                return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
              })
              return { text: l.textContent ?? '', visibleHit: hit, overlapsMedia }
            })
            .filter((c) => !c.visibleHit || c.overlapsMedia)
          return {
            layout: root.getAttribute('data-layout'),
            rootWidth: r(root).width,
            frames: frames.length,
            labels: labels.filter(Boolean).length,
            sizes: media.map((m) => ({ w: r(m).width, h: r(m).height, top: r(m).top, left: r(m).left, bottom: r(m).bottom })),
            covered,
          }
          }),
        )
      }
      // The check must see pairs: the catalogue shows at least four.
      expect(pairs.length).toBeGreaterThanOrEqual(4)
      for (const p of pairs) {
        expect(p.frames).toBe(2)
        expect(p.labels).toBe(2)
        const [a, b] = p.sizes
        expect(Math.abs((a?.w ?? 0) - (b?.w ?? -1))).toBeLessThanOrEqual(0.5)
        expect(Math.abs((a?.h ?? 0) - (b?.h ?? -1))).toBeLessThanOrEqual(0.5)
        expect(a?.w ?? 0).toBeGreaterThan(0)
        if (p.layout === 'side') expect(Math.abs((a?.top ?? 0) - (b?.top ?? -1))).toBeLessThanOrEqual(0.5)
        else expect(b?.top ?? 0).toBeGreaterThanOrEqual(a?.bottom ?? Infinity)
        expect(p.covered).toEqual([])
      }
      // In a browser each frame is a figure named by its label (its figcaption), holding the picture named by its alt.
      const reference = section.getByRole('figure', { name: 'Reference', exact: true })
      await expect(reference).toHaveCount(1)
      await expect(reference.getByRole('img', { name: /^Pencil sketch of the ridge: hills/ })).toHaveCount(1)
      await expect(section.getByRole('figure', { name: 'Render', exact: true }).first().getByRole('img', { name: /^Render of the ridge: green hills/ })).toHaveCount(1)
      // The first pair is the auto demo: stacked on a phone, side by side on a desktop.
      expect(pairs[0]?.layout).toBe(width < 600 ? 'stacked' : 'side')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }
}
