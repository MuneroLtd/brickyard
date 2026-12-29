// ActivityTrail in a browser: a failed undo keeps focus on its button and says that the change is still in place; one that
// is done takes the button away and leaves focus on the entry, with its ring. At 320, 390 and 1440, light and dark, right
// to left, and in forced colours.
import { expect, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

for (const view of VIEWS) {
  test(['ActivityTrail', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'ActivityTrail', view)
    const trail = page.getByTestId('catalog.activity')
    const entry = (id: string) => trail.locator(`[data-key="${id}"]`)
    await expectSound(page, 'ActivityTrail', view)

    const labels = entry('labels').getByRole('button')
    await labels.focus()
    await page.keyboard.press('Enter')
    await expect(entry('labels')).toHaveAttribute('data-undo', 'pending')
    await expect(entry('labels')).toHaveAttribute('data-undo', 'failed')
    await expect(entry('labels')).toContainText('Not undone. The printer did not answer. The change is still in place.')
    await expect(labels).toBeFocused()
    await expectSound(page, 'ActivityTrail', view)
    await page.locator('#activitytrail').screenshot({ path: info.outputPath('activity-trail.png') })

    await labels.focus()
    await page.keyboard.press('Enter')
    await expect(entry('labels')).toHaveAttribute('data-undo', 'undone')
    await expect(entry('labels').getByRole('button')).toHaveCount(0)
    await expect(entry('labels')).toBeFocused()
    expect(await entry('labels').evaluate((el) => getComputedStyle(el).outlineStyle), 'the ring').toBe('solid')
    await expectSound(page, 'ActivityTrail', view)
  })
}

test('ActivityTrail: in forced colours the kind of actor and the rings stay', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'ActivityTrail', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await expectSound(page, 'ActivityTrail', view)
  await expect(page.getByTestId('catalog.activity').locator('[data-key="raised"]')).toContainText('Agent')
})
