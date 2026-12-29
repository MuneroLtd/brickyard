// LoadMore in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right
// to left and in forced colours; its words start on the same line as the rows above it; the end words are as high as
// the button they replace; and, on the catalogue's working list, scrolling loads nothing, focus stays on the button
// through a load and a failure, and goes to the end words with the last page.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['LoadMore: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('LoadMore')) {
        for (const rtl of [false, true]) {
          await openState(page, 'LoadMore', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['LoadMore: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('LoadMore')) {
      await openState(page, 'LoadMore', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { forced: true }), state).toEqual([])
    }
  })
}

test('LoadMore: the button starts where the words of the rows above it start', async ({ page }) => {
  for (const rtl of [false, true]) {
    await openState(page, 'LoadMore', 'under a list', { scheme: 'light', width: 390, rtl })
    const words = await page.getByText('Upload failed').evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const { left, right } = range.getBoundingClientRect()
      return { left, right }
    })
    const button = await page.getByRole('button', { name: 'Load older' }).evaluate((el) => {
      const { left, right } = el.getBoundingClientRect()
      return { left, right }
    })
    expect(Math.abs(rtl ? words.right - button.right : words.left - button.left)).toBeLessThanOrEqual(1)
  }
})

test('LoadMore: the end words take as much room as the button they replace', async ({ page }) => {
  const height = async (state: string) => {
    await openState(page, 'LoadMore', state, { scheme: 'light', width: 390 })
    return page.locator('[data-state]').first().evaluate((el) => el.getBoundingClientRect().height)
  }
  expect(Math.abs((await height('more to load')) - (await height('nothing more')))).toBeLessThanOrEqual(1)
})

test('LoadMore: a list read to its end by keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./?filter=LoadMore')
  const foot = page.getByTestId('catalog.load-more')
  const button = foot.getByTestId('catalog.load-more.button')
  await foot.scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, 2000)
  await expect(foot).toHaveAttribute('data-state', 'idle')

  await button.focus()
  await page.keyboard.press('Enter')
  await expect(foot).toHaveAttribute('data-state', 'pending')
  await expect(button).toBeFocused()
  await expect(foot.getByTestId('catalog.load-more.status')).toHaveText('2 more loaded.')
  await expect(button).toBeFocused()

  await page.keyboard.press('Space')
  await expect(foot).toHaveAttribute('data-state', 'error')
  await expect(button).toBeFocused()

  await page.keyboard.press('Enter')
  const end = foot.getByTestId('catalog.load-more.end')
  await expect(end).toBeFocused()
  await expect(end).toHaveText('No older errors.')
})
