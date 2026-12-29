// JsonView in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right
// to left and in forced colours; and, on the catalogue's list of 10,000 entries, how long opening and moving take.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['JsonView: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('JsonView')) {
        for (const rtl of [false, true]) {
          await openState(page, 'JsonView', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['JsonView: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const width of [390, 1440]) {
      for (const state of statesOf('JsonView')) {
        await openState(page, 'JsonView', state, { scheme, width, forced: true })
        expect(await problemsOf(page, { forced: true }), state).toEqual([])
      }
    }
  })
}

test('JsonView: 10,000 entries open and move by keyboard with no long wait', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=JsonView')
  const data = page.getByTestId('catalog.json-large')
  const readings = data.getByRole('row', { name: 'readings:' })
  await readings.focus()
  // The work each key causes, script and layout. Not the frame after it: WebKit with no window may draw none for
  // seconds. The lookups between the keys are the test's own time. How few rows are drawn is in the unit tests.
  await page.evaluate(() => {
    const w = window as unknown as { waits: number[] }
    w.waits = []
    addEventListener('keydown', () => {
      const from = performance.now()
      setTimeout(() => setTimeout(() => {
        document.body.getBoundingClientRect()
        w.waits.push(performance.now() - from)
      }))
    }, true)
  })
  await page.keyboard.press('ArrowRight')
  await expect(data.getByTestId('catalog.json-large.range')).toHaveCount(20)
  await page.keyboard.press('End')
  await expect(data.getByRole('row', { name: /9,500 to 9,999/ })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(data.getByRole('row', { name: /9,500 to 9,549/ })).toHaveCount(1)
  await page.keyboard.press('End')
  await expect(data.getByRole('row', { name: /9,950 to 9,999/ })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(data.getByRole('row', { name: /9950: / })).toHaveCount(1)
  await page.keyboard.press('End')
  await expect(data.getByRole('row', { name: /9999: / })).toBeFocused()
  const waits = () => page.evaluate(() => (window as unknown as { waits: number[] }).waits)
  await expect.poll(async () => (await waits()).length).toBe(6)
  expect((await waits()).reduce((sum, wait) => sum + wait, 0)).toBeLessThan(3000)
})

test('JsonView: no two signs are joined into one', async ({ page }) => {
  await page.goto('./?filter=JsonView')
  await expect(page.getByTestId('catalog.json-event').getByRole('row').first()).toHaveCSS('font-variant-ligatures', 'no-contextual')
})
