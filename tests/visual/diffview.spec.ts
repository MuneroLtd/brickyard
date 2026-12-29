// DiffView in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right
// to left and in forced colours; and, on the catalogue's 10,000 lines, how long drawing more takes.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['DiffView: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('DiffView')) {
        for (const rtl of [false, true]) {
          await openState(page, 'DiffView', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['DiffView: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const width of [390, 1440]) {
      for (const state of statesOf('DiffView')) {
        await openState(page, 'DiffView', state, { scheme, width, forced: true })
        expect(await problemsOf(page, { forced: true }), state).toEqual([])
      }
    }
  })
}

test('DiffView: 10,000 lines draw more by keyboard with no long wait', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=DiffView')
  const more = page.getByTestId('catalog.diff-large.more')
  await more.focus()
  const start = Date.now()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('catalog.diff-large.line')).toHaveCount(1000)
  expect(Date.now() - start).toBeLessThan(2000)
})

test('DiffView: side by side only where there is room, and no line scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=DiffView')
  await expect(page.getByTestId('catalog.diff-split')).toHaveAttribute('data-layout', 'split')
  await page.setViewportSize({ width: 320, height: 900 })
  await expect(page.getByTestId('catalog.diff-split')).toHaveAttribute('data-layout', 'unified')
  expect(await page.getByTestId('catalog.diff-split').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('DiffView: two versions in conflict, settled by keyboard with nothing chosen for the person', async ({ page }) => {
  await openState(page, 'DiffView', 'two versions in conflict', { scheme: 'light', width: 320 })
  const save = page.getByRole('button', { name: 'Save the note' })
  await save.press('Enter')
  await page.getByRole('link', { name: 'Choose a text for the note.' }).press('Enter')
  await expect(page.getByRole('radio', { name: 'Priya’s version' })).toBeFocused()
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.getByRole('radio', { name: 'A new text, from both' }).press('Space')
  await page.getByRole('button', { name: 'Start from Sam’s version' }).press('Enter')
  await expect(page.getByRole('textbox', { name: 'New text' })).toBeFocused()
  expect(await problemsOf(page)).toEqual([])
  await save.press('Enter')
  await expect(page.getByText('Saved. Sent with revisions 7 and 8.')).toBeVisible()
})
