// ScheduleField in a browser, on each of its catalogue states: the audit and axe at 320, 390 and 1440, light and dark,
// right to left and in forced colours; the whole schedule is made by keyboard; a time can be cleared and typed again.
import { expect, test } from '@playwright/test'
import { openState, problemsOf, SCHEMES, statesOf, WIDTHS } from './field-state'

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(['ScheduleField: every state passes the audit and axe', scheme, width + 'px'].join(' · '), async ({ page }, info) => {
      for (const state of statesOf('ScheduleField')) {
        for (const rtl of [false, true]) {
          await openState(page, 'ScheduleField', state, { scheme, width, rtl })
          expect(await problemsOf(page), state + (rtl ? ', right to left' : '')).toEqual([])
          await page.screenshot({ path: info.outputPath(state.replace(/\W+/g, '-') + (rtl ? '-rtl' : '') + '.png') })
        }
      }
    })
  }

  test(['ScheduleField: forced colours', scheme].join(' · '), async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours')
    for (const state of statesOf('ScheduleField')) {
      await openState(page, 'ScheduleField', state, { scheme, width: 390, forced: true })
      expect(await problemsOf(page, { forced: true }), state).toEqual([])
    }
  })
}

test('ScheduleField: a schedule made by keyboard, and said back', async ({ page }) => {
  await openState(page, 'ScheduleField', 'empty', { scheme: 'light', width: 390 })
  const group = page.getByRole('group', { name: 'Send the report' })
  await group.getByRole('button', { name: /Repeats/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: 'Every day' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await group.getByRole('checkbox', { name: 'Mon' }).focus()
  await page.keyboard.press('Space')
  await group.getByRole('spinbutton', { name: /^hour/ }).focus()
  await page.keyboard.type('0900')
  await expect(group.getByRole('status')).toHaveText('Every Monday at 09:00, London time (Europe/London)')
  await expect(group.getByRole('list', { name: 'Next runs' }).getByRole('listitem')).toHaveCount(5)

  const hour = group.getByRole('spinbutton', { name: /^hour/ })
  await hour.focus()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await expect(hour).toHaveAttribute('aria-valuetext', 'Empty')
  await page.keyboard.type('17')
  await expect(group.getByRole('status')).toContainText('Every Monday at 17:00')
})
