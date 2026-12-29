// AccessGrant in a browser: Grant with nothing chosen goes to the first open question; a high risk is told in words, also
// in forced colours; a revoke that fails says that access is still there. At 320, 390 and 1440, light and dark, and right
// to left.
import { expect, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

for (const view of VIEWS) {
  test(['AccessGrant', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'AccessGrant', view)
    const access = page.getByTestId('catalog.access')
    await expectSound(page, 'AccessGrant', view)

    await page.getByTestId('catalog.access.grant').focus()
    await page.keyboard.press('Enter')
    const read = access.getByRole('checkbox', { name: 'Read orders' })
    await expect(read).toBeFocused()
    await expect(access).toContainText('Tick at least one permission.')
    await expectSound(page, 'AccessGrant', view)

    await read.focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await expect(page.getByTestId('catalog.access.high-risk-count')).toContainText('Includes 1 high-risk permission.')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await expect(access.getByRole('radio', { name: 'For 1 hour' })).toBeChecked()
    await expectSound(page, 'AccessGrant', view)
    await page.locator('#accessgrant').screenshot({ path: info.outputPath('access-grant.png') })
    await page.getByTestId('catalog.access.grant').focus()
    await page.keyboard.press('Enter')
    await expect(access).toHaveAttribute('data-status', 'granted')
    await expect(access).toBeFocused()

    // The first revoke is not taken.
    const revoke = page.getByTestId('catalog.access.revoke')
    await revoke.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('catalog.access.error')).toContainText('Not revoked. It still has access.')
    await expect(revoke).toBeFocused()
    await expectSound(page, 'AccessGrant', view)
    await revoke.focus()
    await page.keyboard.press('Enter')
    await expect(access).toHaveAttribute('data-status', 'revoked')
    await expect(access).toBeFocused()
  })
}

test('AccessGrant: in forced colours a high risk is told in words, with its icon', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'AccessGrant', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  await expectSound(page, 'AccessGrant', view)
  await expect(page.getByTestId('catalog.access').getByRole('checkbox', { name: 'Refund orders, High risk' })).toBeVisible()
  await expect(page.getByTestId('catalog.access')).toContainText('Money leaves the account.')
})
