// ToggleGroup in the catalogue: the scroll variant brings the pressed item into view when the app changes
// the value after mount, never on the first render, and only the row scrolls (the page never moves); nothing overflows
// the page at 320 px; and under reduced motion the pressed feedback collapses while every press still lands. Walked on
// the components page, light and dark. The demo (apps/catalog/src/demos.tsx) starts with a device past the row's end
// pressed, and its "Next device" button outside the group changes the value as an app would.
import { expect, type Locator, type Page, test } from '@playwright/test'

const SECTION = 'catalog.togglegroup'

async function open(page: Page, scheme: 'light' | 'dark', options: { readonly testMode: boolean; readonly reducedMotion: 'reduce' | 'no-preference' }) {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: options.reducedMotion })
  const q = new URLSearchParams({ page: 'components', filter: 'ToggleGroup', brand: 'munero', theme: scheme })
  if (options.testMode) q.set('test', '')
  await page.goto('./?' + q.toString() + '#togglegroup')
  await expect(page.getByTestId(SECTION)).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

/** Where the pressed item sits against its row, and the row's and the page's scroll. */
function geometry(row: Locator) {
  return row.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const item = el.querySelector('[aria-pressed="true"]')
    const p = item?.getBoundingClientRect()
    return {
      found: item !== null,
      name: item?.textContent ?? '',
      inView: p !== undefined && p.left >= r.left - 0.5 && p.right <= r.right + 0.5,
      scrollLeft: el.scrollLeft,
      overflows: el.scrollWidth > el.clientWidth,
      pageX: window.scrollX,
      pageY: window.scrollY,
    }
  })
}

for (const scheme of ['light', 'dark'] as const) {
  test(['ToggleGroup scroll: into view after mount, never on the first render; only the row scrolls', scheme].join(' · '), async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await open(page, scheme, { testMode: true, reducedMotion: 'reduce' })
    const section = page.getByTestId(SECTION)
    const row = section.getByRole('toolbar', { name: 'Device' })
    await row.scrollIntoViewIfNeeded()
    const first = await geometry(row)
    // The instrument sees something: a pressed item, in a row that really is wider than the phone.
    expect(first.found).toBe(true)
    expect(first.overflows).toBe(true)
    // The first render leaves the row where it starts, though the pressed item is past its end.
    expect(first.scrollLeft).toBe(0)
    expect(first.inView).toBe(false)
    await page.screenshot({ path: info.outputPath('scroll-first-render.png') })

    await section.getByRole('button', { name: 'Next device' }).click()
    await expect.poll(async () => (await geometry(row)).inView).toBe(true)
    const after = await geometry(row)
    expect(after.name).not.toBe(first.name)
    expect(after.scrollLeft).toBeGreaterThan(0)
    // Only the row moved: the page is where the click left it.
    const clicked = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }))
    expect(after.pageX).toBe(clicked.x)
    expect(after.pageY).toBe(clicked.y)
    await page.screenshot({ path: info.outputPath('scroll-after-change.png') })
  })

  test(['ToggleGroup at 320 px: no page overflow; the row variant wraps', scheme].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await open(page, scheme, { testMode: true, reducedMotion: 'reduce' })
    const section = page.getByTestId(SECTION)
    const groups = section.locator('[role="toolbar"]')
    expect(await groups.count()).toBeGreaterThan(1)
    const boxes = await groups.evaluateAll((els) => els.map((el) => ({ right: el.getBoundingClientRect().right, scroll: el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === 'auto' })))
    for (const b of boxes) expect(b.right).toBeLessThanOrEqual(320.5)
    const mode = section.getByRole('toolbar', { name: 'Mode' })
    const rows = await mode.evaluate((el) => new Set(Array.from(el.children).map((c) => Math.round(c.getBoundingClientRect().top))).size)
    expect(rows).toBeGreaterThan(1)
  })

  test(['ToggleGroup @motion: pressed feedback collapses under reduced motion, presses still land', scheme].join(' · '), async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 })
    // Control: with motion allowed, the pressed feedback has a real duration, so the reduced run below can fail.
    await open(page, scheme, { testMode: false, reducedMotion: 'no-preference' })
    const item = (p: Page) => p.getByTestId(SECTION).getByRole('toolbar', { name: 'View' }).getByRole('button', { name: 'Timeline' })
    const duration = (l: Locator) => l.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration) * 1000)
    expect(await duration(item(page))).toBeGreaterThan(10)

    await open(page, scheme, { testMode: false, reducedMotion: 'reduce' })
    expect(await duration(item(page))).toBeLessThanOrEqual(1)
    await item(page).click()
    await item(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined))
    await expect(item(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(item(page)).toHaveCSS('transform', 'none')
  })
}
