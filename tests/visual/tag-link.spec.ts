// The Tag link pill and the pulse, in a browser: jsdom lays nothing out and runs no animation, so the 44 px
// target, the focus ring drawn round the pill, the pressed scale and the pulse's running or stopped state are only true
// here. Walked on the catalogue's Tag demos (apps/catalog/src/demos.tsx, "pill: links"), light and dark, in every engine
// the suite runs. Signed off on the 7b canvas: a link keeps the pill its shipped size inside a 44 x 44 hit area (choice
// A), and only the neutral dot pulses, paused under reduced motion, in test mode and while the page is hidden.
import { expect, type Locator, type Page, test } from '@playwright/test'

const LIVE = 'catalog.tag-live'
const TONED = ['catalog.tag-warnings', 'catalog.tag-offline'] as const

async function open(page: Page, scheme: 'light' | 'dark', options: { readonly testMode: boolean; readonly reduce: boolean }) {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: options.reduce ? 'reduce' : 'no-preference' })
  const params = new URLSearchParams({ page: 'components', filter: 'Tag', brand: 'munero', theme: scheme })
  if (options.testMode) params.set('test', '')
  await page.goto('./?' + params.toString())
  await expect(page.getByTestId(LIVE)).toBeVisible()
  await page.getByTestId(LIVE).scrollIntoViewIfNeeded()
}

/** The pulse as the engine runs it: the computed animation and the Animation objects live on the dot. */
function pulseOf(dot: Locator) {
  return dot.evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      name: style.animationName,
      iterations: style.animationIterationCount,
      playState: style.animationPlayState,
      running: el.getAnimations().filter((a) => a.playState === 'running').length,
    }
  })
}

/** Stopped: nothing running on the dot, and no animation that could run (none at all, or zero iterations). */
function stopped(pulse: Awaited<ReturnType<typeof pulseOf>>): boolean {
  return pulse.running === 0 && (pulse.name === 'none' || pulse.iterations === '0')
}

for (const scheme of ['light', 'dark'] as const) {
  test(['a link pill: a 44 px target, the focus ring round the pill, pressed at once', scheme].join(' · '), async ({ page }, info) => {
    await open(page, scheme, { testMode: true, reduce: true })
    const link = page.getByTestId(LIVE + '.link')
    const pill = page.getByTestId(LIVE)
    await expect(link).toHaveAccessibleName('Live · 3 devices')
    await expect(page.getByRole('link', { name: 'Live · 3 devices' })).toHaveCount(1)

    // Choice A: the link is at least the theme's target size; the pill inside keeps its shipped height.
    const target = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-by-theme]') ?? document.documentElement).getPropertyValue('--size-target')))
    expect(target).toBeGreaterThanOrEqual(44)
    const linkBox = await link.boundingBox()
    const pillBox = await pill.boundingBox()
    if (!linkBox || !pillBox) throw new Error('the link pill is not laid out')
    expect(linkBox.width).toBeGreaterThanOrEqual(target - 0.5)
    expect(linkBox.height).toBeGreaterThanOrEqual(target - 0.5)
    expect(pillBox.height).toBeLessThan(target)

    // Focus from the keyboard: the ring is drawn on the pill, not on the larger hit area.
    await page.keyboard.press('Shift')
    await link.focus()
    await expect(link).toHaveAttribute('data-focus-visible', 'true')
    const ring = await pill.evaluate((el) => ({ style: getComputedStyle(el).outlineStyle, width: parseFloat(getComputedStyle(el).outlineWidth) }))
    expect(ring.style).toBe('solid')
    expect(ring.width).toBeGreaterThanOrEqual(2)
    const linkRing = await link.evaluate((el) => getComputedStyle(el).outlineStyle)
    expect(linkRing).toBe('none')
    await page.screenshot({ path: info.outputPath('focus.png'), clip: { x: Math.max(0, linkBox.x - 16), y: Math.max(0, linkBox.y - 16), width: linkBox.width + 32, height: linkBox.height + 32 } })

    // Pressed: data-pressed at once and the pill scaled to 0.97, waited for through the engine's own animations.
    await link.hover()
    await page.mouse.down()
    await expect(link).toHaveAttribute('data-pressed', 'true')
    const scale = await pill.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished))
      return new DOMMatrixReadOnly(getComputedStyle(el).transform).a
    })
    expect(scale).toBeCloseTo(0.97, 3)
    await page.mouse.up()
  })

  test(['the pulse: only the neutral dot, paused while the page is hidden', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme, { testMode: false, reduce: false })
    const dot = page.getByTestId(LIVE + '.dot')
    const live = await pulseOf(dot)
    expect(live.name).not.toBe('none')
    expect(live.iterations).toBe('infinite')
    expect(live.running).toBe(1)
    for (const id of TONED) {
      // The dot exists (so "no animation" is a reading of it, not of nothing) and never pulses.
      await expect(page.getByTestId(id + '.dot')).toHaveCount(1)
      expect((await pulseOf(page.getByTestId(id + '.dot'))).name).toBe('none')
    }

    // The page hidden: the engine's own visibility signal is not something a test can flip, so the document reports
    // hidden and the event fires, exactly as a browser does when the tab is put away.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect.poll(async () => (await pulseOf(dot)).playState).toBe('paused')
    expect((await pulseOf(dot)).running).toBe(0)
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'visibilityState')
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect.poll(async () => (await pulseOf(dot)).running).toBe(1)
  })

  test(['the pulse stops under reduced motion and in test mode', scheme].join(' · '), async ({ page }) => {
    await open(page, scheme, { testMode: false, reduce: true })
    const dot = page.getByTestId(LIVE + '.dot')
    // Reduced motion: the motion-pulse token runs zero iterations.
    expect(await pulseOf(dot)).toMatchObject({ iterations: '0', running: 0 })
    // Test mode: the pulse is stopped however test mode stops it (zero iterations or no animation at all).
    await open(page, scheme, { testMode: true, reduce: false })
    const tested = await pulseOf(dot)
    expect(stopped(tested), JSON.stringify(tested)).toBe(true)
  })
}
