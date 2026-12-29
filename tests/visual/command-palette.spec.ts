// CommandPalette in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark,
// right to left and in forced colours; and, on the catalogue's working palette, opening by key and by button, the box
// that stays where it is while the list changes, Escape, and focus back on the button.
import { expect, type Page, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

const PANEL = '[role=dialog]'

/** What the page has, or the open palette when there is one: the rest of the page is behind it. */
async function problems(page: Page, forced = false) {
  return (await page.locator(PANEL).count()) ? problemsOf(page, { overlay: PANEL, forced }) : problemsOf(page, { forced })
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['CommandPalette: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('CommandPalette')) {
        for (const rtl of [false, true]) {
          await openState(page, 'CommandPalette', state, { scheme, width, rtl })
          await expect(page.locator(PANEL)).toHaveCount(state.startsWith('open') ? 1 : 0)
          expect(await problems(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['CommandPalette: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('CommandPalette')) {
      await openState(page, 'CommandPalette', state, { scheme, width: 390, forced: true })
      expect(await problems(page, true), state).toEqual([])
    }
  })
}

test('CommandPalette: opens by key and by button, keeps its box still, and gives focus back', async ({ page }) => {
  await page.goto('./?filter=CommandPalette')
  const opener = page.getByTestId('catalog.actions.opener')
  const box = page.getByTestId('catalog.actions.input')
  await opener.focus()
  await page.keyboard.press('k')
  await expect(box).toBeFocused()
  await expect(box).toHaveValue('')
  const before = await box.boundingBox()
  await page.keyboard.type('theme')
  await expect(page.getByRole('option')).toHaveCount(1)
  expect(await box.boundingBox()).toEqual(before)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(opener).toBeFocused()

  await opener.press('Enter')
  await expect(box).toBeFocused()
  await page.keyboard.type('theme')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(opener).toBeFocused()
  await expect(page.getByTestId('catalog.actions.ran')).toHaveText('Last action: Change theme')
})
