// DataTable in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right
// to left and in forced colours; and, on the catalogue's working table, that the table does not move when a selection
// brings its actions, and that a sort keeps focus on its header.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['DataTable: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('DataTable')) {
        for (const rtl of [false, true]) {
          await openState(page, 'DataTable', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['DataTable: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const width of [390, 1440]) {
      for (const state of statesOf('DataTable')) {
        await openState(page, 'DataTable', state, { scheme, width, forced: true })
        expect(await problemsOf(page, { forced: true }), state).toEqual([])
      }
    }
  })
}

test('DataTable: the table stays where it is when a selection brings its actions', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=DataTable')
  const orders = page.getByTestId('catalog.orders.table')
  // In the middle of the window first: a press on a row below it scrolls the page, which is not the table moving.
  await orders.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const before = await orders.boundingBox()
  await orders.getByRole('checkbox', { name: 'Order 1042' }).click()
  await expect(page.getByTestId('catalog.orders.selection-actions')).toBeVisible()
  expect(Math.abs((await orders.boundingBox())!.y - before!.y)).toBeLessThanOrEqual(1)
})

test('DataTable: a sort by keyboard keeps focus on its header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=DataTable')
  const orders = page.getByTestId('catalog.orders.table')
  const total = orders.getByRole('button', { name: 'Total (£)' })
  await total.focus()
  await page.keyboard.press('Enter')
  await expect(orders.getByRole('columnheader', { name: 'Total (£)' })).toHaveAttribute('aria-sort', 'ascending')
  await expect(total).toBeFocused()
})

test('DataTable: the ring of a checkbox is inside the region that scrolls', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('./?filter=DataTable')
    const orders = page.getByTestId('catalog.orders.table')
    const region = await page.getByTestId('catalog.orders').boundingBox()
    const row = orders.getByRole('checkbox', { name: 'Order 1042' })
    const mark = orders.locator('label').filter({ has: page.getByRole('checkbox', { name: 'Order 1042' }) }).locator('[aria-hidden]').first()
    await row.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(row).toBeFocused()
    await expect(mark).toHaveCSS('outline-style', 'solid')
    const ring = await mark.boundingBox()
    // 4 px: the ring and the gap before it.
    expect(ring!.x - 4).toBeGreaterThanOrEqual(region!.x)
    expect(ring!.x + ring!.width + 4).toBeLessThanOrEqual(region!.x + region!.width)
  }
})
