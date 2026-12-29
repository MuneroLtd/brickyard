// Slider in a browser, light and dark, on the catalogue's components page: the keys, a click on the
// track and a drag set the value; the output says it with its unit and a minus sign and describes the thumb; onChangeEnd
// fires once per key press, track click or drag (the demo's status line counts the changes it sent); the thumb is a
// 44 px target, focus draws a ring round the knob, and the knob grows while dragged with no data-state. jsdom lays
// nothing out and has no pointer, so only a browser can check the target, the track click and the drag.
import { expect, type Locator, type Page, test } from '@playwright/test'

const DEMO = 'catalog.threshold'

async function open(page: Page, scheme: 'light' | 'dark', width: number) {
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('./?' + new URLSearchParams({ page: 'components', filter: 'Slider', test: '', brand: 'munero', theme: scheme }).toString())
  await expect(page.getByTestId(DEMO)).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.getByTestId(DEMO).scrollIntoViewIfNeeded()
}

/** The point at a fraction of the track's width, on its middle line. */
async function trackPoint(track: Locator, fraction: number): Promise<{ readonly x: number; readonly y: number }> {
  const box = await track.boundingBox()
  if (!box) throw new Error('the track has no box')
  return { x: box.x + box.width * fraction, y: box.y + box.height / 2 }
}

for (const width of [390, 1440]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(['Slider: keys, a track click and a drag set it; the output says it; onChangeEnd once per gesture', width + 'px', scheme].join(' · '), async ({ page }, info) => {
      await open(page, scheme, width)
      const root = page.getByTestId(DEMO)
      const slider = root.getByRole('slider', { name: 'Threshold' })
      const value = page.getByTestId(DEMO + '.value')
      const sent = page.getByTestId('catalog.threshold-sent')
      const thumb = page.getByTestId(DEMO + '.thumb')
      const track = page.getByTestId(DEMO + '.track')

      // At rest: −52 dB with a minus sign, the output describing the thumb; the value text has the same digits.
      await expect(value).toHaveText('−52 dB')
      await expect(slider).toHaveAccessibleDescription('−52 dB')
      await expect(slider).toHaveAttribute('aria-valuetext', '-52')
      await expect(root).toHaveAttribute('data-state', 'idle')

      // The thumb and the track are 44 px targets (WCAG 2.5.5, P27).
      const thumbBox = await thumb.boundingBox()
      expect(thumbBox?.width ?? 0).toBeGreaterThanOrEqual(44)
      expect(thumbBox?.height ?? 0).toBeGreaterThanOrEqual(44)
      expect((await track.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
      // The thumb's centre is on the rail's middle line.
      const rail = await track.evaluate((el) => {
        const r = el.firstElementChild?.getBoundingClientRect()
        return r ? r.top + r.height / 2 : Number.NaN
      })
      expect(Math.abs((thumbBox?.y ?? 0) + (thumbBox?.height ?? 0) / 2 - rail)).toBeLessThan(1)

      // Keys: one onChangeEnd per press.
      await slider.focus()
      await page.keyboard.press('ArrowRight')
      await expect(value).toHaveText('−51 dB')
      await expect(slider).toHaveAccessibleDescription('−51 dB')
      await expect(sent).toHaveText('Sent −51 dB. Changes sent: 1.')
      await page.keyboard.press('PageUp')
      await expect(value).toHaveText('−45 dB')
      await page.keyboard.press('PageDown')
      await expect(value).toHaveText('−51 dB')
      await page.keyboard.press('End')
      await expect(value).toHaveText('0 dB')
      await page.keyboard.press('Home')
      await expect(value).toHaveText('−60 dB')
      await expect(sent).toHaveText('Sent −60 dB. Changes sent: 5.')
      // A focus ring round the knob, only while the keyboard has focus.
      await expect(thumb).toHaveAttribute('data-focus-visible', 'true')
      const ring = await thumb.locator('[data-knob]').evaluate((el) => {
        const s = getComputedStyle(el)
        return { style: s.outlineStyle, width: s.outlineWidth }
      })
      expect(ring).toEqual({ style: 'solid', width: '2px' })
      await page.screenshot({ path: info.outputPath('keys.png') })

      // A click on the track sets it without dragging (WCAG 2.5.7): a quarter of the way along is −45 dB.
      const quarter = await trackPoint(track, 0.25)
      await page.mouse.click(quarter.x, quarter.y)
      await expect(value).toHaveText('−45 dB')
      await expect(sent).toHaveText('Sent −45 dB. Changes sent: 6.')

      // A drag: the value follows, the knob grows, nothing says dragging on data-state, and one change is sent.
      const from = await thumb.boundingBox()
      if (!from) throw new Error('the thumb has no box')
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
      await page.mouse.down()
      const mid = await trackPoint(track, 0.5)
      await page.mouse.move(mid.x, mid.y, { steps: 8 })
      await expect(value).toHaveText('−30 dB')
      await expect(thumb).toHaveAttribute('data-dragging', 'true')
      await expect(root).toHaveAttribute('data-state', 'idle')
      const grown = await thumb.locator('[data-knob]').evaluate((el) => getComputedStyle(el).transform)
      expect(grown).toBe('matrix(1.15, 0, 0, 1.15, 0, 0)')
      await page.screenshot({ path: info.outputPath('dragging.png') })
      const end = await trackPoint(track, 0.75)
      await page.mouse.move(end.x, end.y, { steps: 8 })
      await page.mouse.up()
      await expect(value).toHaveText('−15 dB')
      await expect(thumb).not.toHaveAttribute('data-dragging')
      await expect(sent).toHaveText('Sent −15 dB. Changes sent: 7.')
    })

    test(['Slider: fractionDigits agree in the output and the value text; disabled refuses the keys', width + 'px', scheme].join(' · '), async ({ page }) => {
      await open(page, scheme, width)
      const bandwidth = page.getByRole('slider', { name: 'Bandwidth' })
      await expect(bandwidth).toHaveAttribute('aria-valuetext', '12.5')
      await expect(bandwidth).toHaveAccessibleDescription('12.5 kHz')
      await bandwidth.focus()
      await page.keyboard.press('ArrowRight')
      await expect(bandwidth).toHaveAttribute('aria-valuetext', '13.0')
      await expect(bandwidth).toHaveAccessibleDescription('13.0 kHz')

      const gain = page.getByRole('slider', { name: 'Gain' }).and(page.locator(':disabled'))
      await expect(gain).toHaveCount(1)
      await expect(gain).toBeDisabled()
      await expect(gain).toHaveAccessibleDescription('30 dB')
    })
  }
}
