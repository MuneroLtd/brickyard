// ActionReview in a browser: nothing in it takes focus by itself, Tab reaches Reject before Approve, a failed choice
// keeps focus on its button, and once decided the buttons go, focus is on the review with its ring and the status says
// so. Whether it can be undone is told by words and an icon. At 320, 390 and 1440, light and dark, right to left, and in
// forced colours.
import { expect, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

for (const view of VIEWS) {
  test(['ActionReview', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'ActionReview', view)
    const review = page.getByTestId('catalog.review')
    expect(await review.evaluate((el) => el.contains(document.activeElement)), 'no focus of its own').toBe(false)
    await expectSound(page, 'ActionReview', view)
    await page.locator('#actionreview').screenshot({ path: info.outputPath('action-review.png') })

    const reject = review.getByRole('button', { name: 'Reject' })
    const approve = review.getByRole('button', { name: 'Approve' })
    await reject.focus()
    await page.keyboard.press('Tab')
    await expect(approve).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(reject).toBeFocused()

    // Reject fails the first time: focus stays on it, and the reason is said.
    await page.keyboard.press('Enter')
    await expect(review).toHaveAttribute('data-state', 'pending')
    await expect(review).toHaveAttribute('data-state', 'error')
    await expect(review.getByRole('alert')).toHaveText('The server did not answer. Your choice was not saved.')
    await expect(reject).toBeFocused()
    await expect(reject).toBeInViewport({ ratio: 1 })

    // Approved: the buttons go and focus is on the review.
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(review).toHaveAttribute('data-status', 'approved')
    await expect(review.getByRole('button')).toHaveCount(0)
    await expect(review.getByRole('status')).toHaveText('Approved')
    await expect(review).toBeFocused()
    expect(await review.evaluate((el) => getComputedStyle(el).outlineStyle), 'the ring').toBe('solid')
    await expectSound(page, 'ActionReview', view)
  })
}

test('ActionReview: in forced colours its edges, icons and rings stay', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'ActionReview', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await expectSound(page, 'ActionReview', view)
  const line = page.getByTestId('catalog.review.reversibility')
  await expect(line.locator('svg')).toBeVisible()
  expect(await line.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe('solid')
})
