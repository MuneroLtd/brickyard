// ChapterList in real browsers, on the catalogue's ChapterList demo (apps/catalog/src/demos.tsx: an episode under its
// player, the current shot followed as it plays): chapters at most 320 px wide with 44 px targets, only the strip
// scrolls sideways, a focused chapter is never hidden at the strip's edge, followCurrent waits while the pointer is in
// the strip and jumps under reduced motion, and the names a browser computes keep the words apart ("0:41 to 0:53": jsdom
// trims every element's text, so the unit tests compare names without whitespace). Each hidden comma is a block box
// (absolutely positioned), so a browser reads a space before it ("Title card , current"); the names below allow it.
// Light and dark, at 320 and 1440 px.
import { expect, type Locator, type Page, test } from '@playwright/test'

const SCHEMES = ['light', 'dark'] as const
const WIDTHS = [320, 1440] as const

async function open(page: Page, scheme: (typeof SCHEMES)[number], width: number, reducedMotion: 'reduce' | 'no-preference') {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion })
  // No test mode: it would turn every scroll instant and hide what reduced motion changes.
  await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'ChapterList', brand: 'munero', theme: scheme }).toString())
  const strip = page.getByTestId('catalog.chapters')
  await strip.scrollIntoViewIfNeeded()
  await expect(strip.getByRole('option')).toHaveCount(8)
  return { strip, list: page.getByTestId('catalog.chapters.list'), scroller: page.getByTestId('catalog.chapters.list').locator('..') }
}

/** The element's box against its scroller's box: true when it lies wholly inside. */
async function inside(element: Locator, scroller: Locator): Promise<boolean> {
  const [e, s] = await Promise.all([element.boundingBox(), scroller.boundingBox()])
  if (!e || !s) return false
  return e.x >= s.x - 0.5 && e.x + e.width <= s.x + s.width + 0.5
}

/** A name as spoken: its parts joined by commas, with or without the space a browser puts before each. */
function spoken(...parts: string[]): RegExp {
  return new RegExp('^' + parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*,\\s+') + '$')
}

/** Two animation frames: whatever a press set off has rendered. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['chapters ≤ 320 px with 44 px targets; only the strip scrolls; focus never hidden at the edge', scheme, width].join(' · '), async ({ page }) => {
      const { strip, scroller } = await open(page, scheme, width, 'reduce')
      const boxes = await strip.getByRole('option').evaluateAll((options) => options.map((o) => o.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })))
      expect(boxes.length).toBe(8)
      for (const box of boxes) {
        expect(box.w).toBeLessThanOrEqual(320)
        // The strip takes its width from its context, so a chapter is never squeezed under a target's width.
        expect(box.w).toBeGreaterThanOrEqual(44)
        expect(box.h).toBeGreaterThanOrEqual(44)
      }
      // The strip holds more than it shows, so it scrolls; the page does not.
      const sizes = await scroller.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, page: document.documentElement.scrollWidth, viewport: window.innerWidth }))
      expect(sizes.scroll).toBeGreaterThan(sizes.client)
      expect(sizes.page).toBeLessThanOrEqual(sizes.viewport)
      // Keyboard to the far end and back: each focused chapter lies wholly inside the strip.
      await page.getByRole('button', { name: 'Play the next shot' }).focus()
      await page.keyboard.press('Tab')
      const focused = page.locator('[data-testid="catalog.chapters.chapter"]:focus')
      await expect(focused).toHaveCount(1)
      await page.keyboard.press('End')
      await expect(focused).toHaveAttribute('data-key', 'shot-8')
      await settle(page)
      expect(await inside(focused, scroller)).toBe(true)
      await page.keyboard.press('Home')
      await expect(focused).toHaveAttribute('data-key', 'shot-1')
      await settle(page)
      expect(await inside(focused, scroller)).toBe(true)
      expect(await page.evaluate(() => window.scrollX)).toBe(0)
    })
  }

  test(['followCurrent: jumps under reduced motion, waits while the pointer is in the strip, never scrolls the page', scheme].join(' · '), async ({ page }) => {
    const { strip, scroller } = await open(page, scheme, 320, 'reduce')
    const play = page.getByRole('button', { name: 'Play the next shot' })
    const current = strip.locator('[aria-current="true"]')
    await expect(current).toHaveAttribute('data-key', 'shot-2')
    // Followed from the first render: at 320 px the second chapter starts partly outside the strip.
    await expect.poll(() => inside(current, scroller)).toBe(true)
    await play.focus()
    const pageY = await page.evaluate(() => window.scrollY)
    // Reduced motion: the strip is already where it ends up two frames after the press.
    for (const key of ['shot-3', 'shot-4', 'shot-5']) {
      await page.keyboard.press('Enter')
      await expect(current).toHaveAttribute('data-key', key)
      await settle(page)
      const now = await scroller.evaluate((el) => el.scrollLeft)
      await page.waitForTimeout(400)
      expect(await scroller.evaluate((el) => el.scrollLeft)).toBe(now)
      expect(await inside(current, scroller)).toBe(true)
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(pageY)
    expect(await play.evaluate((el) => el === document.activeElement)).toBe(true)
    // The pointer in the strip holds it where the user is looking; leaving lets it catch up.
    const box = await scroller.boundingBox()
    if (!box) throw new Error('no strip box')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const held = await scroller.evaluate((el) => el.scrollLeft)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expect(current).toHaveAttribute('data-key', 'shot-7')
    await settle(page)
    expect(await scroller.evaluate((el) => el.scrollLeft)).toBe(held)
    expect(await inside(current, scroller)).toBe(false)
    await page.mouse.move(box.x + box.width / 2, box.y - 200)
    await expect.poll(() => inside(current, scroller)).toBe(true)
  })

  test(['names as a browser computes them, and a press seeks', scheme].join(' · '), async ({ page }) => {
    const { strip } = await open(page, scheme, 1440, 'no-preference')
    const listbox = strip.getByRole('listbox', { name: 'Chapters', exact: true })
    await expect(listbox).toHaveAttribute('aria-orientation', 'horizontal')
    await expect(listbox.getByRole('option', { name: spoken('Title card', 'current', '0:41 to 0:53') })).toHaveAttribute('aria-current', 'true')
    await expect(listbox.getByRole('option', { name: spoken('Cold open: the harbour at dawn', '0:00 to 0:41', 'markers: retake', 'note') })).toBeVisible()
    await expect(strip.locator('img:not([alt=""])')).toHaveCount(0)
    await listbox.getByRole('option', { name: /^Rooftop chase/ }).click()
    await expect(page.getByTestId('catalog.chapters-seek')).toHaveText('Seeking to the start of Rooftop chase.')
  })
}
