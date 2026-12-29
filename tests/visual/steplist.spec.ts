// StepList on a phone and its list role in every engine. The catalogue's long-run fixture
// (apps/catalog/src/demos.tsx, `catalog.steplist-long`) puts an app's page header and a "Steps" heading above a
// twelve-step run whose step 9 is running and step 6 failed: the run the design was
// measured on. A phone's first screen is the fixture's top plus the screen's
// height: 320 × 568 and 390 × 700 (the design's phone screens; 700 is about what a 390 × 844 phone's browser leaves).
// In it the summary line names the current step, its number of the total and its state word, and the failed earlier
// step too, while the current step's own row is below it (so it is the summary that names it, not the list). StepList
// scrolls nothing and takes no focus. Every step shows its state in words, so the state never rests on colour.
//
// The list role: Safari drops the list role from a list drawn with no bullets (MDN list-style-type), so the `ol`
// carries role="list". Playwright 1.65 has no engine accessibility tree (page.accessibility is gone) and its role
// queries compute roles from the DOM, where an `ol` is a list either way; so the check in each engine, WebKit
// included, is that the explicit attribute is there on a list whose computed list-style-type is none, the condition
// Safari's heuristic keys on. The attribute check is the one that fails if the role is dropped.
import { expect, type Page, test } from '@playwright/test'

const SCREENS = [
  { width: 320, height: 568 },
  { width: 390, height: 700 },
] as const

async function open(page: Page, scheme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'components', brand: 'munero', theme: scheme, test: '', filter: 'StepList' }).toString() + '#steplist')
  // The components page is heavy: WebKit under a shared host's load takes longer than the default 5 s to draw it.
  await expect(page.getByTestId('catalog.steplist-long')).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

interface Geometry {
  readonly fixtureTop: number
  readonly summaryTop: number
  readonly summaryBottom: number
  readonly currentTop: number
  readonly stepCount: number
  readonly words: readonly string[]
  readonly wordBoxes: readonly number[]
}

for (const scheme of ['light', 'dark'] as const) {
  for (const screen of SCREENS) {
    test(['StepList on a phone', scheme, screen.width + 'px'].join(' · '), async ({ page }, info) => {
      await page.setViewportSize(screen)
      await open(page, scheme)
      const fixture = page.getByTestId('catalog.steplist-long')
      const list = page.getByTestId('catalog.steplist-long.steps')
      const summary = page.getByTestId('catalog.steplist-long.steps.summary')

      // The words: the current step, its number of the total and its own state word; the failed earlier step.
      await expect(summary).toHaveText('Step 9 of 12: Render the PDF, Running. Step 6 failed: Build the summary tables.')
      await expect(summary).toHaveAttribute('data-failed', '')

      const g = await fixture.evaluate((el): Geometry => {
        const root = el.querySelector<HTMLElement>('[data-testid="catalog.steplist-long.steps"]')!
        const steps = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="catalog.steplist-long.steps.step"]'))
        const words = steps.map((s) => s.querySelector<HTMLElement>('[data-testid="catalog.steplist-long.steps.step.state"]'))
        const s = root.querySelector<HTMLElement>('[data-testid="catalog.steplist-long.steps.summary"]')!.getBoundingClientRect()
        return {
          fixtureTop: el.getBoundingClientRect().top,
          summaryTop: s.top,
          summaryBottom: s.bottom,
          currentTop: root.querySelector<HTMLElement>('[aria-current="step"]')!.getBoundingClientRect().top,
          stepCount: steps.length,
          words: words.map((w) => w?.textContent ?? ''),
          wordBoxes: words.map((w) => (w ? w.getBoundingClientRect().height : 0)),
        }
      })
      // The instrument sees the fixture: twelve steps, the header above the summary.
      expect(g.stepCount).toBe(12)
      expect(g.summaryTop - g.fixtureTop, 'the page header and heading sit above the list').toBeGreaterThan(48)
      // The first screen (the fixture's top plus the screen's height) holds the whole summary line…
      expect(g.summaryBottom - g.fixtureTop, `summary inside the ${screen.width} × ${screen.height} first screen`).toBeLessThanOrEqual(screen.height)
      // …while the current step's own row is below it: the summary is what names it there.
      expect(g.currentTop - g.fixtureTop, 'the current row is below the first screen').toBeGreaterThan(screen.height)

      // The state never rests on colour: every step shows its word, on screen.
      expect(g.words).toEqual(['Done', 'Done', 'Done', 'Done', 'Done', 'Failed', 'Done', 'Done', 'Running', 'Not started', 'Not started', 'Not started'])
      for (const h of g.wordBoxes) expect(h, 'each state word is drawn').toBeGreaterThan(8)

      // StepList moves nothing: it takes no focus (where focus sits outside it is the catalogue's own hash routing),
      // nothing in it is focusable but the app's links, and the page stays where it was.
      const before = await page.evaluate(() => window.scrollY)
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      expect(await page.evaluate(() => window.scrollY)).toBe(before)
      expect(await list.evaluate((el) => el.contains(document.activeElement))).toBe(false)
      expect(await list.locator('[tabindex]:not(a[href])').count()).toBe(0)
      expect(await list.locator('a[href]').count(), 'the fixture\'s one link, in the failed step').toBe(1)

      // The list role in this engine (WebKit included): the explicit attribute on a bullet-less ol.
      const ol = list.locator('ol')
      await expect(ol).toHaveAttribute('role', 'list')
      await expect(ol).toHaveRole('list')
      await expect(ol).toHaveAccessibleName('Steps of the March board report')
      expect(await ol.evaluate((el) => getComputedStyle(el).listStyleType)).toBe('none')

      // Nothing scrolls the page sideways.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'no sideways scroll').toBeLessThanOrEqual(0)

      await fixture.screenshot({ path: info.outputPath('steplist-long.png') })
    })
  }

  test(['StepList states', scheme, '1440px'].join(' · '), async ({ page }, info) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, scheme)
    const stage = page.getByTestId('catalog.steplist.stage')
    await expect(stage).toBeVisible()
    // Every list with steps carries the role, and the one current step per list at most.
    const lists = stage.locator('ol')
    expect(await lists.count()).toBeGreaterThanOrEqual(5)
    for (const ol of await lists.all()) {
      await expect(ol).toHaveAttribute('role', 'list')
      expect(await ol.locator('[aria-current="step"]').count()).toBeLessThanOrEqual(1)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await stage.screenshot({ path: info.outputPath('steplist-stage.png') })
  })
}
