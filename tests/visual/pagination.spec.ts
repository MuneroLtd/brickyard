// Pagination in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right
// to left and in forced colours; at 320 it folds to Previous, the count and Next; and, on the catalogue's working list,
// focus stays on Next through the last page and back.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['Pagination: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('Pagination')) {
        for (const rtl of [false, true]) {
          await openState(page, 'Pagination', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['Pagination: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const width of [390, 1440]) {
      for (const state of statesOf('Pagination')) {
        await openState(page, 'Pagination', state, { scheme, width, forced: true })
        expect(await problemsOf(page, { forced: true }), state).toEqual([])
      }
    }
  })
}

test('Pagination: at 320 it is Previous, the count and Next, on one line', async ({ page }) => {
  await openState(page, 'Pagination', 'links, in the middle', { scheme: 'light', width: 320 })
  await expect(page.getByRole('link')).toHaveCount(2)
  const middle = async (locator: ReturnType<typeof page.getByRole>) => {
    const box = await locator.boundingBox()
    return box!.y + box!.height / 2
  }
  const count = await middle(page.getByText('Page 6 of 12'))
  for (const name of ['Previous page', 'Next page']) expect(Math.abs((await middle(page.getByRole('link', { name }))) - count)).toBeLessThanOrEqual(1)
})

test('Pagination: Next keeps its place and its focus through the last page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=Pagination')
  const pages = page.getByTestId('catalog.pagination')
  const next = pages.getByTestId('catalog.pagination.next')
  // Its place on the page, not in the window: focus may scroll the page.
  const place = () => next.evaluate((el) => el.getBoundingClientRect().y + window.scrollY)
  await expect(next).toBeVisible()
  const before = await place()
  await next.focus()
  for (let n = 2; n <= 12; n += 1) {
    await page.keyboard.press('Enter')
    await expect(pages.getByTestId('catalog.pagination.status')).toHaveText(`Page ${String(n)} of 12`)
    await expect(next).toBeFocused()
  }
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1)
  await page.keyboard.press('Enter')
  await expect(pages.getByTestId('catalog.pagination.status')).toHaveText('Page 12 of 12')
})
