// ChangeSet in a browser, by keyboard alone: open a change, choose, go to the next, send. The change that opens next is in
// view with its button focused, though the one before it closes. Labels fail the first time: the result says what was
// applied, and Try again keeps focus with its change. At 320, 390 and 1440, light and dark, right to left, and in forced
// colours.
import { expect, test } from '@playwright/test'
import { expectSound, openSection, VIEWS, viewName } from './component-section'

for (const view of VIEWS) {
  test(['ChangeSet', viewName(view)].join(' · '), async ({ page }, info) => {
    await openSection(page, 'ChangeSet', view)
    const set = page.getByTestId('catalog.changes')
    const button = (name: string) => set.getByRole('button', { name, exact: true })
    const row = (id: string) => set.locator(`[data-key="${id}"]`)
    await expectSound(page, 'ChangeSet', view)

    await button('Raise the price of 12 products').focus()
    await page.keyboard.press('Enter')
    await expect(row('prices')).toHaveAttribute('data-opened', 'true')
    // The panel takes its place in the next frames.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    await expectSound(page, 'ChangeSet', view)
    await row('prices').getByRole('radio', { name: 'Not decided' }).focus()
    // Down is the next choice in either direction of text.
    const on = 'ArrowDown'
    await page.keyboard.press(on)
    await page.keyboard.press(on)
    await expect(row('prices')).toHaveAttribute('data-choice', 'approve')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(button('Print new shelf labels')).toBeFocused()
    await expect(button('Print new shelf labels')).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Tab')
    await page.keyboard.press(on)
    await page.keyboard.press(on)
    await expect(row('labels')).toHaveAttribute('data-choice', 'approve')
    await page.locator('#changeset').screenshot({ path: info.outputPath('change-set.png') })

    await button('Send decisions').focus()
    await page.keyboard.press('Enter')
    await expect(set).toHaveAttribute('data-state', 'pending')
    await expect(row('labels')).toHaveAttribute('data-status', 'failed')
    await expect(set.getByTestId('catalog.changes.result')).toHaveText('1 applied, 1 failed')
    await expectSound(page, 'ChangeSet', view)
    await row('labels').getByRole('button', { name: /^Try again/ }).focus()
    await page.keyboard.press('Enter')
    await expect(button('Print new shelf labels')).toBeFocused()
    await expect(row('labels')).toHaveAttribute('data-status', 'applied')
  })
}

test('ChangeSet: in forced colours its edges, icons and rings stay', async ({ page }) => {
  const view = { width: 390, scheme: 'light', forced: true } as const
  await openSection(page, 'ChangeSet', view)
  test.skip(!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)), 'this engine cannot emulate forced colours')
  const set = page.getByTestId('catalog.changes')
  // By keyboard, as after a mouse press the browser draws no ring on what a script focuses, and the audit looks for one.
  await set.getByRole('button', { name: 'Email 340 customers' }).press('Enter')
  await expectSound(page, 'ChangeSet', view)
  const line = set.getByTestId('catalog.changes.risk')
  await expect(line).toHaveText('High risk: An email cannot be called back.')
  await expect(line.locator('svg')).toBeVisible()
  expect(await line.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe('solid')
})
