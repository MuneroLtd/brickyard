import { expect, test } from '@playwright/test'

test('AppBar: focus stays on an action as the status changes rows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('./?filter=AppBar&brand=munero&theme=light')
  const bar = page.locator('[data-status-row]')
  await expect(bar).toHaveAttribute('data-status-row', 'true')
  const account = bar.getByRole('button', { name: 'Sam' })
  await account.focus()
  await expect(account).toBeFocused()
  await page.setViewportSize({ width: 1440, height: 800 })
  await expect(page.locator('[data-status-row]')).toHaveCount(0)
  await expect(page.locator(':focus')).toHaveText('Sam')
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(bar).toHaveAttribute('data-status-row', 'true')
  await expect(account).toBeFocused()
})
