// Breadcrumbs in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right
// to left and in forced colours; long names wrap and nothing is cut off; and on a narrow container the trail folds to the
// page above, whose link can be reached and followed, with a button that brings back every level.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['Breadcrumbs: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('Breadcrumbs')) {
        for (const rtl of [false, true]) {
          await openState(page, 'Breadcrumbs', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['Breadcrumbs: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('Breadcrumbs')) {
      await openState(page, 'Breadcrumbs', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { forced: true }), state).toEqual([])
    }
  })
}

test('Breadcrumbs: at 320 the page above stays, and the button brings back every level', async ({ page }) => {
  for (const state of ['three levels', 'long names']) {
    await openState(page, 'Breadcrumbs', state, { scheme: 'light', width: 320 })
    const links = page.getByRole('link')
    const steps = page.getByRole('listitem')
    await expect(links).toHaveCount(1)
    // The page above, and this page, which is only hidden from view.
    await expect(steps).toHaveCount(2)
    await expect(page.locator('[aria-current="page"]')).toHaveCount(1)
    await page.keyboard.press('Tab')
    await expect(links).toBeFocused()
    await page.keyboard.press('Tab')
    const more = page.getByRole('button', { name: 'All levels' })
    await expect(more).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(links).toHaveCount(3)
    await expect(more).toBeFocused()
    expect(await problemsOf(page), state + ', every level').toEqual([])
    await page.keyboard.press('Space')
    await expect(links).toHaveCount(1)
  }
})

test('Breadcrumbs: the chevrons point along the line of reading', async ({ page }) => {
  const turned = () => page.locator('ol svg[data-name="chevron-right"]').first().evaluate((el) => getComputedStyle(el).transform)
  await openState(page, 'Breadcrumbs', 'three levels', { scheme: 'light', width: 1440 })
  expect(await turned()).toBe('none')
  await openState(page, 'Breadcrumbs', 'three levels', { scheme: 'light', width: 1440, rtl: true })
  expect(await turned()).toBe('matrix(-1, 0, 0, 1, 0, 0)')
})
