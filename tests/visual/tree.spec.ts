// Tree in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right to
// left and in forced colours; and, on the catalogue's working tree, that a branch loads with focus kept through it all.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['Tree: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('Tree')) {
        for (const rtl of [false, true]) {
          await openState(page, 'Tree', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['Tree: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const width of [390, 1440]) {
      for (const state of statesOf('Tree')) {
        await openState(page, 'Tree', state, { scheme, width, forced: true })
        expect(await problemsOf(page, { forced: true }), state).toEqual([])
      }
    }
  })
}

test('Tree: a branch that fails, then loads, keeps focus in the tree', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=Tree')
  const tree = page.getByRole('treegrid', { name: 'Project files' })
  const row = (name: string) => tree.getByRole('row', { name })
  await row('Invoices').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  const failed = page.getByTestId('catalog.tree-files.branch-error')
  await expect(failed).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(row('March.pdf')).toBeVisible()
  await expect(row('Invoices')).toBeFocused()
})
