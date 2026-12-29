// FilterBar in a browser: each catalogue state passes the audit and axe at 320, 390 and 1440, light and dark, right to
// left and in forced colours, and so does its panel; the whole of it works by keyboard, with focus where it should be.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

const SET = 'filters set'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['FilterBar: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('FilterBar')) {
        for (const rtl of [false, true]) {
          await openState(page, 'FilterBar', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })

    test(['FilterBar: its panel passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      await openState(page, 'FilterBar', SET, { scheme, width })
      await page.getByRole('button', { name: 'Filters, 3 set' }).press('Enter')
      await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible()
      expect(await problemsOf(page, { overlay: '[role=dialog]' })).toEqual([])
      await page.screenshot({ path: info.outputPath('panel.png') })
    })
  }

  test(['FilterBar: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('FilterBar')) {
      await openState(page, 'FilterBar', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { forced: true }), state).toEqual([])
    }
  })
}

for (const motion of [false, true]) {
  test('FilterBar: set and taken off by keyboard alone' + (motion ? ', with motion' : ''), async ({ page }) => {
    await openState(page, 'FilterBar', SET, { scheme: 'light', width: 390, motion })
    const group = page.getByRole('group', { name: 'Filter orders' })
    const opener = group.getByRole('button', { name: /^Filters/ })
    const count = group.getByRole('status')
    const panel = page.getByRole('dialog', { name: 'Filters' })
    await expect(count).toHaveText('2 results')

    // Escape changes nothing.
    await opener.press('Enter')
    await panel.getByRole('checkbox', { name: 'Late' }).press('Space')
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(opener).toBeFocused()
    await expect(group.getByRole('row')).toHaveCount(3)

    // Enter in a text box applies, though the panel has two kinds of field and its button is outside the form.
    await opener.press('Enter')
    const customer = panel.getByRole('textbox', { name: 'Customer' })
    await customer.fill('North')
    await customer.press('Enter')
    await expect(panel).toHaveCount(0)
    await expect(opener).toBeFocused()
    await expect(count).toHaveText('1 result')

    // Chips go one by one, and the last hands focus to the button without pressing it.
    await group.getByRole('row', { name: 'Status: Open' }).press('Delete')
    await expect(group.getByRole('row', { name: 'Status: Late' })).toBeFocused()
    await expect(count).toHaveText('No results')
    await page.keyboard.press('Delete')
    await expect(group.getByRole('row', { name: 'Customer: North' })).toBeFocused()
    await group.getByRole('button', { name: 'Remove filter Customer: North' }).press('Enter')
    await expect(opener).toBeFocused()
    await expect(group.getByRole('row')).toHaveCount(0)
    await expect(panel).toHaveCount(0)
    await expect(count).toHaveText('5 results')
  })
}

test('FilterBar: Clear all hands focus to the button and leaves the panel shut', async ({ page }) => {
  await openState(page, 'FilterBar', SET, { scheme: 'light', width: 390 })
  await page.getByRole('button', { name: 'Clear all' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
