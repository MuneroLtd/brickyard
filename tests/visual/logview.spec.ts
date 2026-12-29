// LogView in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark, right to
// left and in forced colours; that a stream is followed, paused by a scroll and followed again; and that 100,000 lines
// scroll with few of them drawn and no long task.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['LogView: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('LogView')) {
        for (const rtl of [false, true]) {
          await openState(page, 'LogView', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['LogView: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const width of [390, 1440]) {
      for (const state of statesOf('LogView')) {
        await openState(page, 'LogView', state, { scheme, width, forced: true })
        expect(await problemsOf(page, { forced: true }), state).toEqual([])
      }
    }
  })
}

test('LogView: follows a stream, pauses when it is scrolled up, and follows again at the end', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./?filter=LogView')
  const log = page.getByRole('region', { name: 'Import log' })
  const status = page.getByTestId('catalog.log.status')
  const fromEnd = () => log.evaluate((el) => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop))
  const write = page.getByRole('button', { name: 'Write 50 lines' })
  await write.click()
  await expect(status).toHaveText('Following new lines')
  expect(await fromEnd()).toBeLessThanOrEqual(1)

  await log.focus()
  await page.keyboard.press('PageUp')
  await expect(status).toHaveText('Paused')
  const place = () => log.evaluate((el) => el.scrollTop)
  await expect(async () => {
    const before = await place()
    await page.waitForTimeout(100)
    expect(await place()).toBe(before)
  }).toPass()
  const read = await place()
  await write.click()
  await expect(page.getByTestId('catalog.log.new')).toHaveText('New lines: 50')
  expect(await place()).toBe(read)

  await log.focus()
  await page.keyboard.press('End')
  await expect(status).toHaveText('Following new lines')
  await expect.poll(fromEnd).toBeLessThanOrEqual(1)
})

test('LogView: 100,000 lines scroll with few drawn and no task over 200 ms', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium reports long tasks')
  await openState(page, 'LogView', '100,000 lines', { scheme: 'light', width: 1440 })
  const result = await page.getByRole('region', { name: 'Import log' }).evaluate(async (el) => {
    const frame = () => new Promise((next) => requestAnimationFrame(next))
    const long: number[] = []
    const observer = new PerformanceObserver((list) => long.push(...list.getEntries().map((e) => e.duration)))
    observer.observe({ type: 'longtask' })
    let most = 0
    for (let i = 0; i < 200; i += 1) {
      el.scrollTop += i % 10 === 0 ? 100_000 : 137
      await frame()
      most = Math.max(most, el.querySelectorAll('li').length)
    }
    await frame()
    return { longest: Math.max(0, ...long), most }
  })
  expect(result.longest).toBeLessThan(200)
  expect(result.most).toBeLessThan(100)
})

test('LogView: no two signs are joined into one', async ({ page }) => {
  await page.goto('./?filter=LogView')
  await expect(page.getByTestId('catalog.log.lines').getByRole('listitem').first()).toHaveCSS('font-variant-ligatures', 'no-contextual')
})
