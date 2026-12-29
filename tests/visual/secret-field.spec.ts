// SecretField in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark,
// right to left and in forced colours; the button shows and hides the value by keyboard and keeps focus, with one ring
// on the page, on what has focus; the box and the button are 44 px and the box keeps room for the value; a paste works;
// the value is in no attribute.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['SecretField: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('SecretField')) {
        for (const rtl of [false, true]) {
          await openState(page, 'SecretField', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['SecretField: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('SecretField')) {
      await openState(page, 'SecretField', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { forced: true }), state).toEqual([])
    }
  })

  test(['SecretField: shown and hidden by keyboard, one ring at a time', scheme].join(' · '), async ({ page }) => {
    await openState(page, 'SecretField', 'new password, with a hint', { scheme, width: 390 })
    const box = page.getByLabel('New password')
    const group = box.locator('xpath=..')
    const button = page.getByRole('button')
    const ring = (el: Element) => getComputedStyle(el).outlineStyle
    await page.keyboard.press('Tab')
    await expect(box).toBeFocused()
    expect(await group.evaluate(ring)).toBe('solid')
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
    expect(await button.evaluate(ring)).toBe('solid')
    expect(await group.evaluate(ring), 'the box has no ring while the button has focus').toBe('none')

    await expect(button).toHaveText('Show password')
    await page.keyboard.press('Space')
    await expect(box).toHaveAttribute('type', 'text')
    await expect(button).toHaveText('Hide password')
    await expect(button).toBeFocused()
    await expect(box).toHaveValue('tin-lamp-harbour')
    expect(await page.content()).not.toContain('tin-lamp-harbour')
    await page.keyboard.press('Enter')
    await expect(box).toHaveAttribute('type', 'password')
    await expect(button).toBeFocused()
  })
}

test('SecretField: the box and the button are 44 px high, and the value keeps at least half the box', async ({ page }) => {
  for (const width of WIDTHS) {
    await openState(page, 'SecretField', 'current password', { scheme: 'light', width })
    const box = await page.getByLabel('Password', { exact: true }).boundingBox()
    const button = await page.getByRole('button').boundingBox()
    if (!box || !button) throw new Error('nothing drawn')
    // Firefox lays 44 px out at 43.99994.
    expect(box.height).toBeGreaterThanOrEqual(43.99)
    expect(button.height).toBeGreaterThanOrEqual(43.99)
    expect(button.width).toBeGreaterThanOrEqual(44)
    expect(box.width).toBeGreaterThanOrEqual(button.width)
  }
})

test('SecretField: a paste goes in, in a masked box and with no button', async ({ page }) => {
  await openState(page, 'SecretField', 'secret, never shown', { scheme: 'light', width: 390 })
  const box = page.getByLabel('API key')
  await box.focus()
  await box.evaluate((el) => {
    // What a browser does with a paste the page lets through: the event is not cancelled, then the text goes in.
    const data = new DataTransfer()
    data.setData('text/plain', 'by_live_7K2F')
    const allowed = el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    if (allowed) document.execCommand('insertText', false, 'by_live_7K2F')
  })
  await expect(box).toHaveValue('by_live_7K2F')
  await expect(page.getByRole('button')).toHaveCount(0)
  expect(await page.content()).not.toContain('by_live_7K2F')
})
