// RunView in a browser: Stop is asked for once and goes on saying Stopping until the server says Stopped, then focus is on
// the run with its ring, not on Try again. At 320, 390 and 1440, light and dark, right to left, and in forced colours.
import { expect, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

for (const view of VIEWS) {
  test(['RunView', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'RunView', view)
    const run = page.getByTestId('catalog.run')
    await expectSound(page, 'RunView', view)

    // The first stop is not taken: it says so, and focus stays.
    const stop = page.getByTestId('catalog.run.stop')
    await stop.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('catalog.run.error')).toContainText('Not stopped. It is still running.')
    await expect(stop).toBeFocused()
    await expectSound(page, 'RunView', view)

    await stop.focus()
    await page.keyboard.press('Enter')
    await expect(run).toHaveAttribute('data-status', 'stopping')
    await expect(run).toBeFocused()
    await expect(run).toHaveAttribute('data-status', 'stopped')
    await expect(run).toBeFocused()
    expect(await run.evaluate((el) => getComputedStyle(el).outlineStyle), 'the ring').toBe('solid')
    await expectSound(page, 'RunView', view)
    await page.locator('#runview').screenshot({ path: info.outputPath('run-view.png') })
  })
}

test('RunView: in forced colours the status and the rings stay', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'RunView', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await expectSound(page, 'RunView', view)
  await expect(page.getByTestId('catalog.run.status')).toHaveText('Running')
})
